import { z } from 'zod';

import { line, operation } from '../../content.js';
import { defineExercise } from '../../exercise.js';
import { distinctSets } from '../../grading.js';
import { formatNumber, rational } from '../../numbers.js';
import { explainDivision } from './division.js';
import { factor } from './multiplication.js';

const show = (value: number): string => formatNumber(rational(value));

/** A division that isn't exact: the quotient and the remainder. */
export const divisionWithRemainder = defineExercise({
  id: 'arithmetic.division-with-remainder',
  version: 1,
  params: z.object({ divisor: z.int().min(1).max(2), quotient: z.int().min(1).max(4) }),
  generate: ({ divisor: divisorDigits, quotient: quotientDigits }, rng) => {
    const divisor = factor(divisorDigits, rng);
    const quotient = factor(quotientDigits, rng);
    const remainder = rng.int(1, divisor - 1);
    const dividend = divisor * quotient + remainder;
    const values = [rational(quotient), rational(remainder)];
    return {
      key: `${dividend}:${divisor}`,
      prompt: [operation('divide', [dividend, divisor], 'column')],
      response: { kind: 'numbers', fields: ['Cociente', 'Resto'], decimals: false },
      solution: {
        kind: 'numbers',
        rule: { type: 'exactly', values },
        mistakes: distinctSets(values, [
          {
            id: 'fits-once-more',
            hint: 'El resto tiene que ser menor que el divisor: todavía cabe una vez más.',
            values: [rational(quotient - 1), rational(remainder + divisor)],
          },
          {
            id: 'swapped-quotient-remainder',
            hint: 'Están al revés: el cociente es cuántas veces cabe, y el resto, lo que sobra.',
            values: values.toReversed(),
          },
        ]),
        explanation: [
          ...explainDivision(dividend, divisor),
          line(
            `Se comprueba: ${show(divisor)} × ${show(quotient)} + ${show(remainder)} = ${show(dividend)}.`,
          ),
        ],
      },
    };
  },
});
