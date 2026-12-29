import { z } from 'zod';

import { type Block, line, sum } from '../../content.js';
import { defineExercise } from '../../exercise.js';
import { distinctMistakes, distinctSets } from '../../grading.js';
import { lcm, rational } from '../../numbers.js';
import { range } from '../written.js';
import { properFractions, withDenominator, write } from './values.js';

/** The missing number in two equivalent fractions, above or below. */
export const completeEquivalent = defineExercise({
  id: 'fractions.complete-equivalent',
  version: 1,
  params: z.object({ denominators: z.int().min(4).max(12), factor: z.int().min(3).max(12) }),
  generate: ({ denominators, factor }, rng) => {
    const small = rng.pick(properFractions(range(2, denominators)));
    const by = rng.int(2, factor);
    const large = { n: small.n * by, d: small.d * by };
    const isBelow = rng.int(0, 1) === 0;
    const isGrowing = rng.int(0, 2) > 0;
    const [from, to] = isGrowing ? [small, large] : [large, small];
    const value = rational(isBelow ? to.d : to.n);
    const verb = isGrowing ? `por ${by}` : `entre ${by}`;
    const [known, start] = isBelow ? [to.n - from.n, from.d] : [to.d - from.d, from.n];
    const added = start + known;
    return {
      key: `${write(from)}=${write(to)} ${isBelow ? 'd' : 'n'}`,
      prompt: [sum(`${write(from)} = ${isBelow ? `${to.n}/□` : `□/${to.d}`}`)],
      response: { kind: 'number', decimals: false },
      solution: {
        kind: 'number',
        value,
        mistakes:
          added > 0
            ? distinctMistakes(value, [
                {
                  id: 'added-instead',
                  hint: 'No vale sumar o restar lo mismo: hay que multiplicar o dividir los dos por el mismo número.',
                  value: rational(added),
                },
              ])
            : [],
        explanation: [
          line(
            isBelow
              ? `El numerador pasa de ${from.n} a ${to.n}: está ${isGrowing ? 'multiplicado' : 'dividido'} ${verb}.`
              : `El denominador pasa de ${from.d} a ${to.d}: está ${isGrowing ? 'multiplicado' : 'dividido'} ${verb}.`,
          ),
          line(
            `Se hace lo mismo con el otro: ${isBelow ? from.d : from.n} ${isGrowing ? '×' : ':'} ${by} = ${isBelow ? to.d : to.n}.`,
          ),
        ],
      },
    };
  },
});

/** A fraction down to its lowest terms. */
export const simplify = defineExercise({
  id: 'fractions.simplify',
  version: 1,
  params: z.object({ denominators: z.int().min(4).max(12), factor: z.int().min(3).max(12) }),
  generate: ({ denominators, factor }, rng) => {
    const value = rng.pick(properFractions(range(2, denominators)));
    const by = rng.int(2, factor);
    const from = { n: value.n * by, d: value.d * by };
    return {
      key: write(from),
      prompt: [line('Simplifica todo lo que se pueda:'), sum(`${write(from)} = □`)],
      response: { kind: 'fraction', mixed: false },
      solution: {
        kind: 'fraction',
        value,
        form: 'simplest',
        mistakes: [],
        explanation: [
          line(`El m.c.d. de ${from.n} y ${from.d} es ${by}. Se dividen los dos entre ${by}.`),
          line(`${write(from)} = ${write(value)}`),
        ],
      },
    };
  },
});

/** Two fractions to a common denominator, with the steps of an explanation. */
export const explainCommon = (
  a: { n: number; d: number },
  b: { n: number; d: number },
): Block[] => {
  const common = lcm(a.d, b.d);
  return [
    line(`Denominador común: el m.c.m. de ${a.d} y ${b.d}, que es ${common}.`),
    ...[a, b]
      .filter(({ d }) => d !== common)
      .map((value) => line(`${write(value)} = ${write(withDenominator(value, common))}`)),
  ];
};

/** Two fractions written with their least common denominator. */
export const commonDenominator = defineExercise({
  id: 'fractions.common-denominator',
  version: 1,
  params: z.object({ denominators: z.int().min(6).max(15) }),
  generate: ({ denominators }, rng) => {
    const pool = properFractions(range(2, denominators));
    const a = rng.pick(pool);
    const b = rng.pick(pool.filter(({ d }) => d !== a.d && lcm(a.d, d) <= 60));
    const common = lcm(a.d, b.d);
    const values = [
      rational(common),
      rational(withDenominator(a, common).n),
      rational(withDenominator(b, common).n),
    ];
    const product = a.d * b.d;
    return {
      key: `${write(a)} ${write(b)}`,
      prompt: [
        line('Escríbelas con el mismo denominador, el más pequeño posible:'),
        sum(`${write(a)} y ${write(b)}`),
      ],
      response: {
        kind: 'numbers',
        fields: ['Denominador', `Numerador de la 1.ª`, `Numerador de la 2.ª`],
        decimals: false,
      },
      solution: {
        kind: 'numbers',
        rule: { type: 'exactly', values },
        mistakes: distinctSets(values, [
          ...(product === common
            ? []
            : [
                {
                  id: 'product-of-denominators',
                  hint: 'Valen lo mismo, pero hay un denominador más pequeño: el m.c.m.',
                  values: [rational(product), rational(a.n * b.d), rational(b.n * a.d)],
                },
              ]),
          {
            id: 'kept-numerators',
            hint: 'Al cambiar el denominador cambia también el numerador: se multiplica por lo mismo.',
            values: [rational(common), rational(a.n), rational(b.n)],
          },
        ]),
        explanation: explainCommon(a, b),
      },
    };
  },
});
