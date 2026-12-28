import { z } from 'zod';

import { type Block, operation, text } from '../../content.js';
import { defineExercise } from '../../exercise.js';
import { distinctMistakes } from '../../grading.js';
import { formatNumber, rational } from '../../numbers.js';
import { fromColumns, MAX_COLUMNS, placeName } from './columns.js';

/** As taught in Spain: the ten taken for one column is added to the number below in the next ("me llevo 1"). */
const explain = (top: readonly number[], bottom: readonly number[]): Block[] => {
  let carried = 0;
  return top.map((digit, index) => {
    const below = bottom[index] ?? 0;
    const taken = below + carried;
    const before = carried > 0 ? `${below} más 1 que me llevaba son ${taken}. ` : '';
    carried = digit < taken ? 1 : 0;
    const step =
      carried > 0
        ? `A ${digit} no le puedo quitar ${taken}: hago ${digit + 10} − ${taken} = ${digit + 10 - taken} y me llevo 1.`
        : `${digit} − ${taken} = ${digit - taken}.`;
    return text(`${placeName(index)}: ${before}${step}`);
  });
};

/** Two numbers of the same length to subtract, never below zero, with at least one borrow or with none. */
export const subtraction = defineExercise({
  id: 'arithmetic.subtraction',
  version: 1,
  params: z
    .object({ digits: z.int().min(1).max(MAX_COLUMNS), borrowing: z.boolean() })
    .refine(({ digits, borrowing }) => digits > 1 || !borrowing, 'One digit has nowhere to borrow'),
  generate: ({ digits, borrowing }, rng) => {
    const borrowAt = borrowing ? rng.int(0, digits - 2) : undefined;
    const top: number[] = [];
    const bottom: number[] = [];
    for (let index = 0; index < digits; index += 1) {
      const first = index === digits - 1;
      if (index === borrowAt) {
        const digit = rng.int(0, 8);
        top.push(digit);
        bottom.push(rng.int(digit + 1, 9));
      } else if (borrowing && first) {
        // Larger on its own, so whatever the other columns borrow, the result stays above zero.
        const digit = rng.int(2, 9);
        top.push(digit);
        bottom.push(rng.int(1, digit - 1));
      } else if (borrowing) {
        top.push(rng.int(0, 9));
        bottom.push(rng.int(0, 9));
      } else {
        const digit = rng.int(first ? 1 : 0, 9);
        top.push(digit);
        bottom.push(rng.int(first ? 1 : 0, digit));
      }
    }
    const operands = [fromColumns(top), fromColumns(bottom)] as const;
    const value = rational(operands[0] - operands[1]);
    const columns = top.map((digit, index) => digit - (bottom[index] ?? 0));
    return {
      key: `${operands[0]}-${operands[1]}`,
      prompt: [operation('subtract', operands, digits === 1 ? 'inline' : 'column')],
      response: { kind: 'number', decimals: false },
      solution: {
        kind: 'number',
        value,
        mistakes: distinctMistakes(value, [
          {
            id: 'swapped-digits',
            hint: 'En cada columna se quita el número de abajo al de arriba, aunque el de arriba sea menor.',
            value: rational(fromColumns(columns.map(Math.abs))),
          },
          {
            id: 'forgot-borrow',
            hint: 'Parece que has olvidado la que te llevabas.',
            value: rational(fromColumns(columns.map((digit) => (digit + 10) % 10))),
          },
        ]),
        explanation: [
          ...(digits === 1 ? [] : explain(top, bottom)),
          text(
            `${formatNumber(rational(operands[0]))} − ${formatNumber(rational(operands[1]))} = ${formatNumber(value)}.`,
          ),
        ],
      },
    };
  },
});
