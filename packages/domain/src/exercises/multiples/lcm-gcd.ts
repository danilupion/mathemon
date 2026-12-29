import { z } from 'zod';

import type { Rng } from '../../random.js';

import { line, sum } from '../../content.js';
import { defineExercise } from '../../exercise.js';
import { distinctMistakes, distinctSets, type NumberMistake } from '../../grading.js';
import { gcd, lcm, rational } from '../../numbers.js';
import { list, once, range, whole } from '../written.js';
import { explainFactors, gcdOf, lcmOf } from './factors.js';

const setParams = z.object({
  count: z.int().min(2).max(3),
  /** The largest number asked about. */
  max: z.int().min(12).max(100),
});

/**
 * Sets with something in common, none dividing another, and an LCM that can be worked out by hand, apart by their GCD:
 * most sets have a GCD of 2, which would be the answer nearly always.
 */
const pickGroup = once(({ count, max }: z.infer<typeof setParams>) => {
  const limit = max * 6;
  const apart = (a: number, b: number): boolean => gcd(a, b) > 1 && lcm(a, b) > Math.max(a, b);
  const pairs = range(4, max).flatMap((a) =>
    range(a + 1, max)
      .filter((b) => apart(a, b))
      .map((b) => [a, b]),
  );
  const sets =
    count === 2
      ? pairs
      : pairs.flatMap(([a = 0, b = 0]) =>
          range(b + 1, max)
            .filter((c) => apart(a, c) && apart(b, c))
            .map((c) => [a, b, c]),
        );
  const groups = new Map<number, number[][]>();
  for (const set of sets.filter((candidate) => lcmOf(candidate) <= limit)) {
    const common = gcdOf(set);
    if (common > 1) {
      groups.set(common, [...(groups.get(common) ?? []), set]);
    }
  }
  return [...groups.values()];
});

const pickSet = (params: z.infer<typeof setParams>, rng: Rng): number[] =>
  rng.pick(pickGroup(params, rng));

const HINTS = {
  swappedForGcd: 'Eso es el m.c.d., el mayor que los divide. El m.c.m. es múltiplo de todos.',
  swappedForLcm: 'Eso es el m.c.m., un múltiplo de todos. El m.c.d. es el mayor que los divide.',
  larger: 'Es un múltiplo de todos, pero hay otro más pequeño.',
  smaller: 'Los divide a todos, pero hay otro mayor.',
} as const;

const lcmMistakes = (numbers: readonly number[]): NumberMistake[] => {
  const value = lcmOf(numbers);
  return [
    { id: 'swapped-lcm-gcd', hint: HINTS.swappedForGcd, value: rational(gcdOf(numbers)) },
    ...[numbers.reduce((a, b) => a * b), 2 * value, 3 * value, 4 * value].map((larger) => ({
      id: 'larger-multiple',
      hint: HINTS.larger,
      value: rational(larger),
    })),
  ];
};

const gcdMistakes = (numbers: readonly number[]): NumberMistake[] => {
  const value = gcdOf(numbers);
  return [
    { id: 'swapped-lcm-gcd', hint: HINTS.swappedForLcm, value: rational(lcmOf(numbers)) },
    ...range(1, value - 1)
      .filter((divisor) => value % divisor === 0)
      .map((smaller) => ({
        id: 'smaller-divisor',
        hint: HINTS.smaller,
        value: rational(smaller),
      })),
  ];
};

/** The LCM or the GCD of two or three numbers. */
export const lcmOrGcd = defineExercise({
  id: 'multiples.lcm-or-gcd',
  version: 1,
  params: setParams.extend({ ask: z.enum(['lcm', 'gcd']) }),
  generate: ({ ask, ...params }, rng) => {
    const numbers = pickSet(params, rng);
    const value = rational(ask === 'lcm' ? lcmOf(numbers) : gcdOf(numbers));
    return {
      key: `${ask} ${numbers.join(' ')}`,
      prompt: [sum(`${ask === 'lcm' ? 'm.c.m.' : 'm.c.d.'} (${numbers.join(', ')}) = □`)],
      response: { kind: 'number', decimals: false },
      solution: {
        kind: 'number',
        value,
        mistakes: distinctMistakes(
          value,
          ask === 'lcm' ? lcmMistakes(numbers) : gcdMistakes(numbers),
        ),
        explanation: explainFactors(numbers, ask),
      },
    };
  },
});

/** Both, of the same numbers. */
export const lcmAndGcd = defineExercise({
  id: 'multiples.lcm-and-gcd',
  version: 1,
  params: setParams,
  generate: (params, rng) => {
    const numbers = pickSet(params, rng);
    const values = [rational(lcmOf(numbers)), rational(gcdOf(numbers))];
    return {
      key: numbers.join(' '),
      prompt: [line(`Calcula el m.c.m. y el m.c.d. de ${list(numbers)}.`)],
      response: { kind: 'numbers', fields: ['m.c.m.', 'm.c.d.'], decimals: false },
      solution: {
        kind: 'numbers',
        rule: { type: 'exactly', values },
        mistakes: distinctSets(values, [
          {
            id: 'swapped-lcm-gcd',
            hint: 'Están al revés: el m.c.m. es un múltiplo, así que es el mayor de los dos.',
            values: values.toReversed(),
          },
        ]),
        explanation: explainFactors(numbers, 'both'),
      },
    };
  },
});

/** One of two numbers, or their LCM or GCD, from the other three: a × b = m.c.m. × m.c.d. */
export const productRule = defineExercise({
  id: 'multiples.product-rule',
  version: 1,
  params: z.object({ max: z.int().min(12).max(60) }),
  generate: ({ max }, rng) => {
    const [a = 0, b = 0] = pickSet({ count: 2, max }, rng);
    const both = { lcm: lcm(a, b), gcd: gcd(a, b) };
    const product = whole(a * b);
    const ask = rng.pick(['number', 'number', 'lcm', 'gcd'] as const);
    const [text, value, other] =
      ask === 'number'
        ? ([
            `El m.c.m. de dos números es ${both.lcm} y su m.c.d. es ${both.gcd}. Uno de los números es ${a}. ¿Cuál es el otro?`,
            b,
            a,
          ] as const)
        : ask === 'lcm'
          ? ([
              `Dos números multiplicados dan ${product} y su m.c.d. es ${both.gcd}. ¿Cuál es su m.c.m.?`,
              both.lcm,
              both.gcd,
            ] as const)
          : ([
              `Dos números multiplicados dan ${product} y su m.c.m. es ${both.lcm}. ¿Cuál es su m.c.d.?`,
              both.gcd,
              both.lcm,
            ] as const);
    const forgotten = both.lcm / a;
    return {
      key: `${ask} ${a} ${b}`,
      prompt: [line(text)],
      response: { kind: 'number', decimals: false },
      solution: {
        kind: 'number',
        value: rational(value),
        mistakes:
          ask === 'number'
            ? distinctMistakes(rational(value), [
                {
                  id: 'forgot-gcd',
                  hint: 'Antes de dividir, multiplica el m.c.m. por el m.c.d.',
                  value: rational(forgotten),
                },
              ])
            : [],
        explanation: [
          line('Dos números multiplicados dan lo mismo que su m.c.m. por su m.c.d.'),
          ...(ask === 'number' ? [line(`${both.lcm} × ${both.gcd} = ${product}.`)] : []),
          line(`${product} : ${other} = ${value}.`),
        ],
      },
    };
  },
});

const LCMS = [12, 18, 20, 24, 28, 30, 36, 40, 42, 45, 48, 60] as const;
const GCDS = [3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 20, 25] as const;

/** Any two numbers with a given LCM or GCD. */
export const findPair = defineExercise({
  id: 'multiples.find-pair',
  version: 1,
  params: z.object({ ask: z.enum(['lcm', 'gcd']) }),
  generate: ({ ask }, rng) => {
    const value = rng.pick(ask === 'lcm' ? LCMS : GCDS);
    // Of the pairs that work, the closest together: 4 and 9, rather than 1 and 36.
    const divisors = range(2, value - 1).filter((divisor) => value % divisor === 0);
    const [example = [2 * value, 3 * value]] =
      ask === 'gcd'
        ? []
        : divisors
            .flatMap((a) => divisors.filter((b) => b > a).map((b): [number, number] => [a, b]))
            .filter(([a, b]) => lcm(a, b) === value)
            .toSorted(([a, b], [c, d]) => b - a - (d - c));
    const name = ask === 'lcm' ? 'm.c.m.' : 'm.c.d.';
    return {
      key: `${ask} ${value}`,
      prompt: [
        line(`Escribe dos números distintos cuyo ${name} sea ${value}. No vale usar el ${value}.`),
      ],
      response: {
        kind: 'numbers',
        fields: ['Un número', 'El otro'],
        decimals: false,
      },
      solution: {
        kind: 'numbers',
        rule: {
          type: ask === 'lcm' ? 'pair-with-lcm' : 'pair-with-gcd',
          value,
          example: [...example] as [number, number],
        },
        mistakes: [],
        explanation:
          ask === 'lcm'
            ? [
                line(
                  `Los dos tienen que ser divisores de ${value}: ${list(divisors)}, por ejemplo.`,
                ),
                line(
                  `Prueba con dos de ellos hasta que su primer múltiplo común sea ${value}, como ${list(example)}.`,
                ),
              ]
            : [
                line(`Los dos tienen que ser múltiplos de ${value}: ${2 * value}, ${3 * value}…`),
                line(
                  `Multiplica ${value} por dos números sin divisores en común, como 2 y 3, y no habrá otro mayor: ${list(example)}.`,
                ),
              ],
      },
    };
  },
});
