import { z } from 'zod';

import { line, sum } from '../../content.js';
import { defineExercise } from '../../exercise.js';
import { distinctMistakes } from '../../grading.js';
import { gcd, minus, over, plus, type Rational, rational, times } from '../../numbers.js';
import { sample } from '../../random.js';
import { fraction, measure, once, range, whole } from '../written.js';
import { explainCommon } from './equivalent.js';
import { properFractions, write } from './values.js';

/** `3/4 de 60`. */
export const fractionOfAmount = defineExercise({
  id: 'fractions.of-amount',
  version: 1,
  params: z.object({ denominators: z.int().min(5).max(12), part: z.int().min(5).max(60) }),
  generate: ({ denominators, part: most }, rng) => {
    const { n, d } = rng.pick(properFractions(range(2, denominators)));
    const part = rng.int(2, most);
    const amount = part * d;
    const value = rational(part * n);
    return {
      key: `${n}/${d} ${amount}`,
      prompt: [sum(`${n}/${d} de ${whole(amount)} = □`)],
      response: { kind: 'number', decimals: false },
      solution: {
        kind: 'number',
        value,
        mistakes: distinctMistakes(value, [
          {
            id: 'only-one-part',
            hint: `Eso es una de las partes. Hacen falta ${n}.`,
            value: rational(part),
          },
          {
            id: 'the-rest',
            hint: 'Eso es lo que queda después de quitarlas.',
            value: rational(amount - part * n),
          },
        ]),
        explanation: [
          line(`Una parte: ${whole(amount)} : ${d} = ${whole(part)}.`),
          line(
            `${n === 1 ? 'Es la que se pide' : `${n} partes`}: ${whole(part)} × ${n} = ${whole(part * n)}.`,
          ),
        ],
      },
    };
  },
});

const WHOLES = [
  { tell: (f: string, p: string) => `Los ${f} de un número son ${p}. ¿Qué número es?` },
  {
    tell: (f: string, p: string) =>
      `Una clase ha leído los ${f} de un libro, que son ${p} páginas. ¿Cuántas páginas tiene el libro?`,
    unit: 'páginas',
  },
  {
    tell: (f: string, p: string) =>
      `Un depósito tiene ${p} litros y está lleno hasta los ${f}. ¿Cuántos litros caben en total?`,
    unit: 'litros',
  },
  {
    tell: (f: string, p: string) =>
      `Se han recorrido ${p} kilómetros, que son los ${f} del camino. ¿Cuántos kilómetros tiene el camino?`,
    unit: 'kilómetros',
  },
] as const;

/** The total, from a part and the fraction it is. */
export const totalFromPart = defineExercise({
  id: 'fractions.total-from-part',
  version: 1,
  params: z.object({ denominators: z.int().min(5).max(12), part: z.int().min(5).max(60) }),
  generate: ({ denominators, part: most }, rng) => {
    // Above a half or not, but never one part alone, which is just multiplying.
    const { n, d } = rng.pick(properFractions(range(3, denominators)).filter((f) => f.n > 1));
    const part = rng.int(2, most);
    const known = part * n;
    const value = rational(part * d);
    const story = rng.pick(WHOLES);
    const again = rational(known * n, d);
    return {
      key: `${n}/${d} ${known}`,
      prompt: [line(story.tell(`${n}/${d}`, whole(known)))],
      response: {
        kind: 'number',
        decimals: false,
        ...('unit' in story ? { unit: story.unit } : {}),
      },
      solution: {
        kind: 'number',
        value,
        mistakes: distinctMistakes(value, [
          {
            id: 'took-the-part-for-the-total',
            hint: `${whole(known)} es la parte, no el total. El total tiene que ser mayor.`,
            value: again,
          },
          {
            id: 'only-one-part',
            hint: `Eso es una de las partes. El total tiene ${d}.`,
            value: rational(part),
          },
        ]),
        explanation: [
          line(
            `${n} partes son ${whole(known)}. Una parte: ${whole(known)} : ${n} = ${whole(part)}.`,
          ),
          line(`El total son ${d} partes: ${whole(part)} × ${d} = ${whole(part * d)}.`),
        ],
      },
    };
  },
});

const SPENT = [
  (a: string, b: string) =>
    `En un huerto, ${a} son tomates y ${b} son lechugas. El resto está vacío. ¿Qué fracción del huerto está vacía?`,
  (a: string, b: string) =>
    `De un depósito lleno se gasta ${a} por la mañana y ${b} por la tarde. ¿Qué fracción del depósito queda?`,
  (a: string, b: string) =>
    `De una paga se gasta ${a} en un libro y ${b} en una entrada de cine. ¿Qué fracción de la paga queda?`,
  (a: string, b: string) =>
    `De un camino se recorre ${a} el primer día y ${b} el segundo. ¿Qué fracción del camino falta?`,
] as const;

const ONE = rational(1);

const pickSpent = once(() => {
  const pool = properFractions([2, 3, 4, 5, 6, 8, 10]);
  return pool.flatMap((a) =>
    pool
      .filter((b) => b.d !== a.d)
      .map((b) => ({ a, b, left: minus(ONE, plus(a, b)) }))
      .filter(({ left }) => left.n > 0 && left.d <= 40),
  );
});

/** What's left of a whole after two parts of it. */
export const whatIsLeft = defineExercise({
  id: 'fractions.what-is-left',
  version: 1,
  params: z.object({}),
  generate: (_, rng) => {
    const { a, b, left } = pickSpent(undefined, rng);
    const both = plus(a, b);
    return {
      key: `${write(a)} ${write(b)}`,
      prompt: [line(rng.pick(SPENT)(write(a), write(b)))],
      response: { kind: 'fraction', mixed: false },
      solution: {
        kind: 'fraction',
        value: left,
        form: 'simplest',
        mistakes: distinctMistakes(
          left,
          [
            {
              id: 'the-part-not-the-rest',
              hint: 'Eso es lo que se ha usado. Falta lo que queda.',
              value: both,
            },
          ],
          'fraction',
        ),
        explanation: [
          ...explainCommon(a, b),
          line(`Entre las dos: ${write(a)} + ${write(b)} = ${write(both)}`),
          line(`El total es 1: 1 − ${write(both)} = ${write(left)}`),
        ],
      },
    };
  },
});

const FILLS = [
  { small: 'vasos', each: 'litro', all: 'litros de zumo' },
  { small: 'botellas', each: 'litro', all: 'litros de agua' },
  { small: 'bolsas', each: 'kilo', all: 'kilos de arroz' },
  { small: 'tarros', each: 'kilo', all: 'kilos de mermelada' },
] as const;

const FILL_SIZES = properFractions([2, 3, 4, 5, 8, 10]).filter(({ n, d }) => d > 2 || n === 1);

const pickFill = once(() =>
  FILL_SIZES.flatMap((size) =>
    range(4, 40)
      .map((count) => ({ size, count, total: times(size, rational(count)) }))
      // An amount someone would measure: whole, or with a half or quarters.
      .filter(
        ({ total }) =>
          [1, 2, 4].includes(total.d) && total.n / total.d >= 2 && total.n / total.d <= 15,
      ),
  ),
);

const mixedText = ({ n, d }: Rational): string =>
  d === 1 ? String(n) : `${Math.floor(n / d)}_${n % d}/${d}`;

/** How many glasses, bottles or bags an amount fills. */
export const fillGlasses = defineExercise({
  id: 'fractions.fill',
  version: 1,
  params: z.object({}),
  generate: (_, rng) => {
    const { size, count, total } = pickFill(undefined, rng);
    const { small, each, all } = rng.pick(FILLS);
    const value = rational(count);
    const isFeminine = small === 'botellas' || small === 'bolsas';
    return {
      key: `${write(size)} ${fraction(total)}`,
      prompt: [
        line(
          `Con ${mixedText(total)} ${all} se llenan ${small} de ${measure(size, each)}. ¿${isFeminine ? 'Cuántas' : 'Cuántos'} ${small} se llenan?`,
        ),
      ],
      response: { kind: 'number', decimals: false, unit: small },
      solution: {
        kind: 'number',
        value,
        mistakes: distinctMistakes(value, [
          {
            id: 'ignored-numerator',
            hint: `En cada uno caben ${write(size)}, no 1/${size.d}.`,
            value: times(total, rational(size.d)),
          },
          {
            id: 'multiplied-instead',
            hint: 'Hay que ver cuántas veces cabe: se divide.',
            value: times(total, size),
          },
        ]),
        explanation: [
          line(`Hay que ver cuántas veces cabe ${write(size)} en ${mixedText(total)}: se divide.`),
          ...(total.d === 1
            ? []
            : [line(`${mixedText(total)} como una sola fracción es ${fraction(total)}.`)]),
          line(
            `${fraction(total)} : ${write(size)} = ${total.n * size.d}/${total.d * size.n} = ${count}`,
          ),
        ],
      },
    };
  },
});

const LEFTOVERS = [
  (a: string, b: string) =>
    `Quedan ${a} de una tarta y nos comemos ${b} de lo que queda. ¿Qué fracción de la tarta entera nos comemos?`,
  (a: string, b: string) =>
    `Los ${a} de un parque son césped, y en ${b} del césped hay flores. ¿Qué fracción del parque tiene flores?`,
  (a: string, b: string) =>
    `Los ${a} de los libros de una biblioteca son cuentos, y ${b} de los cuentos son de miedo. ¿Qué fracción de los libros son cuentos de miedo?`,
] as const;

/** A fraction of a fraction. */
export const fractionOfFraction = defineExercise({
  id: 'fractions.of-fraction',
  version: 1,
  params: z.object({}),
  generate: (_, rng) => {
    const [a, b] = sample(
      rng,
      properFractions([3, 4, 5, 6, 8]).filter(({ n }) => n > 1),
      2,
    ) as [Rational, Rational];
    const value = times(a, b);
    const [n, d] = [a.n * b.n, a.d * b.d];
    const below = minus(a, b);
    return {
      key: `${write(a)} ${write(b)}`,
      prompt: [line(rng.pick(LEFTOVERS)(write(a), write(b)))],
      response: { kind: 'fraction', mixed: false },
      solution: {
        kind: 'fraction',
        value,
        form: 'simplest',
        mistakes: distinctMistakes(
          value,
          below.n > 0
            ? [
                {
                  id: 'subtracted-instead',
                  hint: 'Es una parte de otra parte: «de» quiere decir multiplicar.',
                  value: below,
                },
              ]
            : [],
          'fraction',
        ),
        explanation: [
          line(`Es ${write(b)} de ${write(a)}: «de» quiere decir multiplicar.`),
          line(
            `${write(a)} × ${write(b)} = ${n}/${d}${gcd(n, d) === 1 ? '' : ` = ${write(value)}`}`,
          ),
        ],
      },
    };
  },
});

const INGREDIENTS = [
  ['harina', 'kilo'],
  ['azúcar', 'kilo'],
  ['leche', 'litro'],
  ['nata', 'litro'],
  ['chocolate', 'kilo'],
] as const;

const pickRecipe = once(() =>
  properFractions([2, 3, 4, 5, 8]).flatMap((amount) =>
    [2, 4, 6].flatMap((people) =>
      range(3, 12)
        .filter((others) => others !== people)
        .map((others) => ({
          amount,
          people,
          others,
          value: times(amount, rational(others, people)),
        }))
        .filter(({ value }) => value.d > 1 && value.d <= 16 && value.n <= 30),
    ),
  ),
);

/** A recipe for other people than those it says. */
export const recipe = defineExercise({
  id: 'fractions.recipe',
  version: 1,
  params: z.object({}),
  generate: (_, rng) => {
    const { amount, people, others, value } = pickRecipe(undefined, rng);
    const [what, unit] = rng.pick(INGREDIENTS);
    const each = over(amount, rational(people));
    return {
      key: `${write(amount)} ${people} ${others}`,
      prompt: [
        line(
          `Una receta para ${people} personas lleva ${measure(amount, unit)} de ${what}. ¿Qué fracción de ${unit} hace falta para ${others} personas?`,
        ),
      ],
      response: { kind: 'fraction', mixed: false },
      solution: {
        kind: 'fraction',
        value,
        form: 'simplest',
        mistakes: distinctMistakes(
          value,
          [
            {
              id: 'only-one-part',
              hint: `Eso es para una persona. Hace falta para ${others}.`,
              value: each,
            },
            {
              id: 'forgot-to-divide',
              hint: `${write(amount)} es para ${people} personas, no para una.`,
              value: times(amount, rational(others)),
            },
          ],
          'fraction',
        ),
        explanation: [
          line(`Para una persona: ${write(amount)} : ${people} = ${write(each)}`),
          line(`Para ${others}: ${write(each)} × ${others} = ${write(value)}`),
        ],
      },
    };
  },
});
