import { z } from 'zod';

import type { Rng } from '../../random.js';

import { type Block, operation, text } from '../../content.js';
import { defineExercise } from '../../exercise.js';
import { distinctMistakes } from '../../grading.js';
import { formatNumber, rational } from '../../numbers.js';
import { fromColumns, toColumns } from './columns.js';

const show = (value: number): string => formatNumber(rational(value));

/** A number of `digits` digits; a single one is never 0 or 1, which leave nothing to work out. */
export const factor = (digits: number, rng: Rng): number =>
  digits === 1 ? rng.int(2, 9) : rng.int(10 ** (digits - 1), 10 ** digits - 1);

const explain = (a: number, b: number): Block[] => {
  const rows = toColumns(b)
    .map((digit, index) => digit * 10 ** index)
    .filter((part) => part > 0);
  const steps = rows.map((part) => text(`${show(a)} × ${show(part)} = ${show(a * part)}.`));
  return rows.length > 1
    ? [...steps, text(`Sumo: ${rows.map((part) => show(a * part)).join(' + ')} = ${show(a * b)}.`)]
    : steps;
};

/** Two whole numbers to multiply, the longer one on top. */
export const multiplication = defineExercise({
  id: 'arithmetic.multiplication',
  version: 1,
  params: z
    .object({ digits: z.int().min(1).max(4), by: z.int().min(1).max(3) })
    .refine(({ digits, by }) => by <= digits, 'The longer number goes on top'),
  generate: ({ digits, by }, rng) => {
    const a = factor(digits, rng);
    const b = factor(by, rng);
    const value = rational(a * b);
    const multiplier = toColumns(b);
    const candidates =
      by === 1
        ? [
            {
              id: 'forgot-carry',
              hint: 'Parece que no has sumado lo que te llevabas.',
              value: rational(
                fromColumns(
                  toColumns(a).map((digit, index) =>
                    index === digits - 1 ? digit * b : (digit * b) % 10,
                  ),
                ),
              ),
            },
          ]
        : [
            {
              id: 'forgot-shift',
              hint: 'Al multiplicar por las decenas hay que dejar un hueco a la derecha.',
              value: rational(multiplier.reduce((total, digit) => total + a * digit, 0)),
            },
          ];
    return {
      key: `${a}x${b}`,
      prompt: [operation('multiply', [a, b], digits === 1 ? 'inline' : 'column')],
      response: { kind: 'number', decimals: false },
      solution: {
        kind: 'number',
        value,
        mistakes: distinctMistakes(value, candidates),
        explanation: explain(a, b),
      },
    };
  },
});

/** The times tables from 1 to 10, one or several at a time. */
export const timesTable = defineExercise({
  id: 'arithmetic.times-table',
  version: 1,
  params: z.object({ tables: z.array(z.int().min(1).max(10)).min(1) }),
  generate: ({ tables }, rng) => {
    const table = rng.pick(tables);
    const times = rng.int(1, 10);
    const value = rational(table * times);
    const product = `${table} × ${times} = `;
    return {
      key: `${table}x${times}`,
      prompt: [operation('multiply', [table, times], 'inline')],
      response: { kind: 'number', decimals: false },
      solution: {
        kind: 'number',
        value,
        mistakes: distinctMistakes(value, [
          {
            id: 'one-row-off',
            hint: 'Casi: es la multiplicación de al lado en la tabla.',
            value: rational(table * (times - 1)),
          },
          {
            id: 'one-row-off',
            hint: 'Casi: es la multiplicación de al lado en la tabla.',
            value: rational(table * (times + 1)),
          },
        ]),
        explanation: [
          text(
            times === 1
              ? `${product}${table}.`
              : `${product}${table} × ${times - 1} + ${table} = ${table * (times - 1)} + ${table} = ${table * times}.`,
          ),
        ],
      },
    };
  },
});
