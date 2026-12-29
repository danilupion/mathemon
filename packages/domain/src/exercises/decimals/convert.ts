import { z } from 'zod';

import { line, sum } from '../../content.js';
import { defineExercise } from '../../exercise.js';
import { distinctMistakes } from '../../grading.js';
import { formatNumber, gcd, rational, times } from '../../numbers.js';
import { properFractions, withDenominator, write } from '../fractions/values.js';
import { fraction, once, range } from '../written.js';

const POWERS = [10, 100, 1000] as const;
const PLACES: Readonly<Record<number, string>> = {
  10: 'una cifra decimal',
  100: 'dos cifras decimales',
  1000: 'tres cifras decimales',
};

const zeros = (power: number): string =>
  power === 10 ? 'un cero' : `${String(power).length - 1} ceros`;

/** The smallest of 10, 100 and 1000 that a denominator divides, if any does. */
const powerFor = (d: number): number | undefined => POWERS.find((power) => power % d === 0);

/** 37/100 as a decimal, and sometimes 137/100. */
export const decimalFractionToDecimal = defineExercise({
  id: 'decimals.from-decimal-fraction',
  version: 1,
  params: z.object({ powers: z.array(z.literal(POWERS)).min(1) }),
  generate: ({ powers }, rng) => {
    const d = rng.pick(powers);
    // A single digit over 100 or 1000 is where the zeros get lost, so it comes up often.
    const n = rng.int(0, 2) === 0 ? rng.int(1, 9) : rng.int(1, d === 10 ? 99 : d * 1.5);
    const value = rational(n, d);
    return {
      key: `${n}/${d}`,
      prompt: [sum(`${n}/${d} = □`)],
      response: { kind: 'number', decimals: true },
      solution: {
        kind: 'number',
        value,
        mistakes: distinctMistakes(value, [
          ...POWERS.filter((power) => power !== d).map((power) => ({
            id: 'wrong-place',
            hint: `Se divide entre ${d}, que tiene ${zeros(d)}: el resultado lleva ${PLACES[d] ?? ''}.`,
            value: rational(n, power),
          })),
          {
            id: 'joined-with-a-comma',
            hint: 'La raya de la fracción es una división, no una coma.',
            value: rational(n * 10 ** String(d).length + d, 10 ** String(d).length),
          },
        ]),
        explanation: [
          line(`${d} tiene ${zeros(d)}: el resultado lleva ${PLACES[d] ?? ''}.`),
          line(`${n}/${d} = ${formatNumber(value)}`),
        ],
      },
    };
  },
});

/** 0,45 as a fraction in lowest terms. */
export const decimalToFraction = defineExercise({
  id: 'decimals.to-fraction',
  version: 1,
  params: z.object({ powers: z.array(z.literal(POWERS)).min(1) }),
  generate: ({ powers }, rng) => {
    const d = rng.pick(powers);
    // Those that can be simplified, which is the work. In thousandths only the ones that become something short.
    const n = rng.pick(
      range(1, d * 1.5).filter(
        (candidate) =>
          candidate % 10 !== 0 && gcd(candidate, d) > 1 && (d < 1000 || gcd(candidate, d) >= 25),
      ),
    );
    const value = rational(n, d);
    const by = gcd(n, d);
    const decimal = formatNumber(value);
    return {
      key: decimal,
      prompt: [line('Escríbelo como fracción y simplifícala:'), sum(`${decimal} = □`)],
      response: { kind: 'fraction', mixed: false },
      solution: {
        kind: 'fraction',
        value,
        form: 'simplest',
        mistakes: distinctMistakes(
          value,
          POWERS.filter((power) => power !== d).map((power) => ({
            id: 'wrong-place',
            hint: `Tiene ${PLACES[d] ?? ''}: el denominador es ${d}.`,
            value: rational(n, power),
          })),
          'fraction',
        ),
        explanation: [
          line(`Tiene ${PLACES[d] ?? ''}: ${n}/${d}`),
          line(`Se dividen los dos entre ${by}: ${n}/${d} = ${fraction(value)}`),
        ],
      },
    };
  },
});

const pickDecimal = once((largest: number) =>
  properFractions(
    range(2, largest).filter((d) => powerFor(d) !== undefined && !POWERS.includes(d as 10)),
  ),
);

/** 3/4 with a denominator of 10, 100 or 1000, and from there as a decimal. */
export const toDecimalFraction = defineExercise({
  id: 'decimals.to-decimal-fraction',
  version: 1,
  params: z.object({ denominators: z.int().min(8).max(50) }),
  generate: ({ denominators }, rng) => {
    const value = pickDecimal(denominators, rng);
    const power = powerFor(value.d) ?? 1000;
    const by = power / value.d;
    const { n } = withDenominator(value, power);
    return {
      key: write(value),
      prompt: [
        line(`Busca el numerador y después escribe el número con decimales:`),
        sum(`${write(value)} = □/${power}`),
      ],
      response: { kind: 'numbers', fields: ['Numerador', 'Con decimales'], decimals: true },
      solution: {
        kind: 'numbers',
        rule: { type: 'exactly', values: [rational(n), value] },
        mistakes: [
          {
            id: 'kept-numerators',
            hint: `Para llegar a ${power} el denominador se multiplica por ${by}. El numerador también.`,
            values: [rational(value.n), rational(value.n, power)],
          },
        ],
        explanation: [
          line(`${value.d} × ${by} = ${power}, y ${value.n} × ${by} = ${n}.`),
          line(`${write(value)} = ${n}/${power} = ${formatNumber(value)}`),
        ],
      },
    };
  },
});

/** The decimal that dividing gives, exact or rounded. */
export const divideToDecimal = defineExercise({
  id: 'decimals.divide',
  version: 1,
  params: z.object({ ends: z.boolean() }),
  generate: ({ ends }, rng) => {
    const pool = ends
      ? properFractions([4, 5, 8, 16, 20, 25, 40]).concat(
          [5, 7, 9, 11, 13].flatMap((n) => [4, 8].map((d) => ({ n, d })).filter((f) => n > f.d)),
        )
      : properFractions([3, 6, 7, 9, 11, 12]).filter(({ d }) => powerFor(d) === undefined);
    const asked = rng.pick(pool);
    const exact = rational(asked.n, asked.d);
    // Rounded to hundredths, half up; none of these falls exactly on the half.
    const hundredths = times(exact, rational(100));
    const down = Math.floor(hundredths.n / hundredths.d);
    const isUp = 2 * (hundredths.n - down * hundredths.d) >= hundredths.d;
    const value = ends ? exact : rational(isUp ? down + 1 : down, 100);
    const long = Math.floor((asked.n * 10_000) / asked.d);
    return {
      key: `${asked.n}/${asked.d}`,
      prompt: [
        line(
          ends
            ? 'Divide para escribirlo con decimales:'
            : 'Divide y redondea a las centésimas (dos cifras decimales):',
        ),
        sum(`${asked.n}/${asked.d} ${ends ? '=' : '≈'} □`),
      ],
      response: { kind: 'number', decimals: true },
      solution: {
        kind: 'number',
        value,
        mistakes: distinctMistakes(value, [
          ...(ends
            ? []
            : [
                {
                  id: isUp ? 'cut-instead-of-rounding' : 'rounded-up',
                  hint: isUp
                    ? 'La cifra siguiente es 5 o más: hay que redondear hacia arriba.'
                    : 'La cifra siguiente es menor que 5: se queda como está.',
                  value: rational(isUp ? down : down + 1, 100),
                },
                {
                  id: 'too-many-decimals',
                  hint: 'Vas bien. Déjalo en dos cifras decimales.',
                  value: rational(Math.floor(long / 10), 1000),
                },
              ]),
          {
            id: 'joined-with-a-comma',
            hint: 'La raya de la fracción es una división, no una coma.',
            value: rational(
              asked.n * 10 ** String(asked.d).length + asked.d,
              10 ** String(asked.d).length,
            ),
          },
          ...(powerFor(asked.n) === undefined || asked.n === 1
            ? []
            : [
                {
                  id: 'divided-backwards',
                  hint: `Se divide el de arriba entre el de abajo: ${asked.n} : ${asked.d}.`,
                  value: rational(asked.d, asked.n),
                },
              ]),
        ]),
        explanation: ends
          ? [line(`La raya es una división: ${asked.n} : ${asked.d} = ${formatNumber(value)}.`)]
          : [
              line(
                `${asked.n} : ${asked.d} = ${formatNumber(rational(Math.floor(long / 10_000)))},${String(long % 10_000).padStart(4, '0')}… No se acaba nunca.`,
              ),
              line(
                `La tercera cifra decimal es ${Math.floor((long % 100) / 10)}, ${isUp ? 'así que se redondea hacia arriba' : 'así que la segunda se queda como está'}: ${formatNumber(value)}.`,
              ),
            ],
      },
    };
  },
});
