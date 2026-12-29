import { z } from 'zod';

import type { Rng } from '../../random.js';

import { type Block, line } from '../../content.js';
import { defineExercise } from '../../exercise.js';
import { distinctMistakes, type NumberMistake } from '../../grading.js';
import {
  formatMoney,
  formatNumber,
  minus,
  over,
  plus,
  type Rational,
  rational,
  times,
} from '../../numbers.js';
import { measure } from '../written.js';

interface Problem {
  readonly text: string;
  readonly value: Rational;
  readonly unit: string;
  readonly mistakes: readonly NumberMistake[];
  readonly explanation: readonly Block[];
}

const show = formatNumber;

/** Parts of a kilo, a litre or a metre that come up when shopping or measuring. */
const PARTS = [
  [1, 2],
  [1, 4],
  [3, 4],
  [1, 5],
  [2, 5],
  [3, 5],
] as const;

const FOODS = [
  ['El kilo de manzanas', 'kilo'],
  ['El kilo de queso', 'kilo'],
  ['El kilo de cerezas', 'kilo'],
  ['El litro de aceite', 'litro'],
  ['El metro de tela', 'metro'],
] as const;

/** Written the way it's asked for in a shop. */
const price = (rng: Rng): Problem => {
  const [what, unit] = rng.pick(FOODS);
  const [n, d] = rng.pick(PARTS);
  const part = rational(n, d);
  // Cents that a quarter or a fifth divide exactly, so nothing has to be rounded.
  const cost = rational(rng.int(6, 60) * 20, 100);
  const value = times(cost, part);
  return {
    text: `${what} cuesta ${formatMoney(cost)} €. ¿Cuánto ${n === 1 ? 'cuesta' : 'cuestan'} ${measure(part, unit)}?`,
    value,
    unit: '€',
    mistakes: [
      {
        id: 'only-one-part',
        hint: `Eso es lo que cuesta 1/${d}. Hacen falta ${n}.`,
        value: times(cost, rational(1, d)),
      },
      {
        id: 'divided-instead',
        hint: `Tiene que costar menos que el ${unit} entero.`,
        value: over(cost, part),
      },
    ],
    explanation: [
      line(`${n}/${d} = ${show(part)}`),
      line(`${formatMoney(cost)} × ${show(part)} = ${formatMoney(value)} €.`),
    ],
  };
};

const CUTS = [
  ['Una cuerda mide', 'metros', 'corta', 'metro', '¿Cuántos metros quedan?'],
  ['Una garrafa tiene', 'litros', 'gasta', 'litro', '¿Cuántos litros quedan?'],
  ['Un saco pesa', 'kilos', 'saca', 'kilo', '¿Cuántos kilos quedan?'],
] as const;

const cut = (rng: Rng): Problem => {
  const [start, unit, verb, one, question] = rng.pick(CUTS);
  const [n, d] = rng.pick(PARTS);
  const part = rational(n, d);
  const total = rational(rng.int(11, 59), 10);
  const value = minus(total, part);
  return {
    text: `${start} ${show(total)} ${unit}. Se ${verb}${n === 1 ? '' : 'n'} ${measure(part, one)}. ${question}`,
    value,
    unit,
    mistakes: [
      {
        id: 'added-instead',
        hint: 'Se quita una parte: tiene que quedar menos que al principio.',
        value: plus(total, part),
      },
      {
        id: 'joined-with-a-comma',
        hint: `${n}/${d} no es ${n},${d}: la raya es una división.`,
        value: minus(total, rational(n * 10 + d, 10)),
      },
    ],
    explanation: [
      line(`${n}/${d} = ${show(part)}`),
      line(`${show(total)} − ${show(part)} = ${show(value)} ${unit}.`),
    ],
  };
};

const TRIPS = [
  ['De casa al colegio hay', 'y del colegio a la biblioteca'],
  ['Hasta la fuente hay', 'y de la fuente al refugio'],
  ['Un barco navega', 'y después otros'],
] as const;

const trip = (rng: Rng): Problem => {
  const [first, second] = rng.pick(TRIPS);
  const [n, d] = rng.pick(PARTS);
  const part = rational(n, d);
  const other = rational(rng.int(3, 45), 10);
  const value = plus(other, part);
  return {
    text: `${first} ${measure(part, 'kilómetro')} ${second} ${show(other)} kilómetros. ¿Cuántos kilómetros son en total?`,
    value,
    unit: 'km',
    mistakes: [
      {
        id: 'joined-with-a-comma',
        hint: `${n}/${d} no es ${n},${d}: la raya es una división.`,
        value: plus(other, rational(n * 10 + d, 10)),
      },
    ],
    explanation: [
      line(`${n}/${d} = ${show(part)}`),
      line(`${show(part)} + ${show(other)} = ${show(value)} km.`),
    ],
  };
};

const PACKS = [
  ['botellas de agua', 'litro', 'litros'],
  ['bolsas de naranjas', 'kilo', 'kilos'],
  ['trozos de cinta', 'metro', 'metros'],
] as const;

const several = (rng: Rng): Problem => {
  const [what, one, unit] = rng.pick(PACKS);
  const [n, d] = rng.pick(PARTS);
  const count = rng.int(3, 12);
  const part = rational(n, d);
  const value = times(part, rational(count));
  return {
    text: `Hay ${count} ${what}, de ${measure(part, one)} cada ${what.startsWith('trozos') ? 'uno' : 'una'}. ¿Cuántos ${unit} son en total?`,
    value,
    unit,
    mistakes: [
      {
        id: 'joined-with-a-comma',
        hint: `${n}/${d} no es ${n},${d}: la raya es una división.`,
        value: times(rational(n * 10 + d, 10), rational(count)),
      },
      {
        id: 'divided-instead',
        hint: 'Son varias iguales: se multiplica.',
        value: over(rational(count), part),
      },
    ],
    explanation: [
      line(`${n}/${d} = ${show(part)}`),
      line(`${show(part)} × ${count} = ${show(value)}.`),
    ],
  };
};

const KINDS = { price, cut, trip, several } as const;

/** Problems with prices, lengths, weights, capacities and distances, where a fraction meets a decimal. */
export const decimalProblem = defineExercise({
  id: 'decimals.problem',
  version: 1,
  params: z.object({ about: z.array(z.enum(['price', 'cut', 'trip', 'several'])).min(1) }),
  generate: ({ about }, rng) => {
    const { text, value, unit, mistakes, explanation } = KINDS[rng.pick(about)](rng);
    return {
      key: text,
      prompt: [line(text)],
      response: { kind: 'number', decimals: true, unit },
      solution: {
        kind: 'number',
        value,
        mistakes: distinctMistakes(
          value,
          mistakes.filter((mistake) => mistake.value.n > 0),
        ),
        explanation: [...explanation],
      },
    };
  },
});
