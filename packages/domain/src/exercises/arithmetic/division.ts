import { z } from 'zod';

import { type Block, operation, text } from '../../content.js';
import { defineExercise } from '../../exercise.js';
import { distinctMistakes } from '../../grading.js';
import { formatNumber, rational } from '../../numbers.js';
import { digitsOf } from './columns.js';
import { factor } from './multiplication.js';

const show = (value: number): string => formatNumber(rational(value));

/** Long division, one digit brought down at a time. */
export const explainDivision = (dividend: number, divisor: number): Block[] => {
  const steps: Block[] = [];
  let left = 0;
  for (const digit of digitsOf(dividend)) {
    const part = left * 10 + digit;
    const started = steps.length > 0;
    if (started || part >= divisor) {
      const times = Math.floor(part / divisor);
      left = part % divisor;
      const down = started ? `Bajo el ${digit}: ` : '';
      steps.push(
        text(
          `${down}${part} entre ${divisor} cabe a ${times} y ${left === 1 ? 'sobra' : 'sobran'} ${left}.`,
        ),
      );
    } else {
      left = part;
    }
  }
  return steps;
};

/** An exact division, by the number of digits of the divisor and of the result. */
export const division = defineExercise({
  id: 'arithmetic.division',
  version: 2,
  params: z.object({ divisor: z.int().min(1).max(2), quotient: z.int().min(1).max(4) }),
  generate: ({ divisor: divisorDigits, quotient: quotientDigits }, rng) => {
    const divisor = factor(divisorDigits, rng);
    const quotient = factor(quotientDigits, rng);
    const dividend = divisor * quotient;
    const value = rational(quotient);
    const table = divisorDigits === 1 && quotientDigits === 1;
    return {
      key: `${dividend}:${divisor}`,
      prompt: [operation('divide', [dividend, divisor], table ? 'inline' : 'column')],
      response: { kind: 'number', decimals: false },
      solution: {
        kind: 'number',
        value,
        mistakes: distinctMistakes(value, [
          {
            id: 'missing-zero',
            hint: 'Falta un cero en el resultado: cuando no cabe, se escribe 0 y se baja la cifra siguiente.',
            value: rational(Number(String(quotient).replaceAll('0', ''))),
          },
        ]),
        explanation: [
          ...(table ? [] : explainDivision(dividend, divisor)),
          text(
            `${show(divisor)} × ${show(quotient)} = ${show(dividend)}, así que ${show(dividend)} : ${show(divisor)} = ${show(quotient)}.`,
          ),
        ],
      },
    };
  },
});
