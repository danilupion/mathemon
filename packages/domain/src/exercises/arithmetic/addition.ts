import { z } from 'zod';

import { type Block, operation, text } from '../../content.js';
import { defineExercise } from '../../exercise.js';
import { distinctMistakes } from '../../grading.js';
import { formatNumber, rational } from '../../numbers.js';
import { fromColumns, MAX_COLUMNS, placeName } from './columns.js';

const explain = (a: readonly number[], b: readonly number[]): Block[] => {
  let carried = 0;
  return a.map((digit, index) => {
    const terms = [digit, b[index] ?? 0, ...(carried > 0 ? [carried] : [])];
    const sum = terms.reduce((total, term) => total + term, 0);
    const last = index === a.length - 1;
    carried = sum >= 10 ? 1 : 0;
    const written =
      carried > 0 && !last ? ` Escribo ${sum - 10} y me llevo 1.` : ` Escribo ${sum}.`;
    return text(`${placeName(index)}: ${terms.join(' + ')} = ${sum}.${written}`);
  });
};

/** Two numbers of the same length to add, with at least one carry or with none. */
export const addition = defineExercise({
  id: 'arithmetic.addition',
  version: 1,
  params: z.object({ digits: z.int().min(1).max(MAX_COLUMNS), carrying: z.boolean() }),
  generate: ({ digits, carrying }, rng) => {
    const carryAt = carrying ? rng.int(0, digits - 1) : undefined;
    const a: number[] = [];
    const b: number[] = [];
    for (let index = 0; index < digits; index += 1) {
      // Neither number starts with a zero.
      const least = index === digits - 1 ? 1 : 0;
      if (index === carryAt) {
        const digit = rng.int(1, 9);
        a.push(digit);
        b.push(rng.int(10 - digit, 9));
      } else if (carrying) {
        a.push(rng.int(least, 9));
        b.push(rng.int(least, 9));
      } else {
        const digit = rng.int(least, 9 - least);
        a.push(digit);
        b.push(rng.int(least, 9 - digit));
      }
    }
    const operands = [fromColumns(a), fromColumns(b)] as const;
    const value = rational(operands[0] + operands[1]);
    // Every column added on its own: only the last one keeps its ten.
    const withoutCarries = fromColumns(
      a.map((digit, index) => {
        const sum = digit + (b[index] ?? 0);
        return index === digits - 1 ? sum : sum % 10;
      }),
    );
    return {
      key: `${operands[0]}+${operands[1]}`,
      prompt: [operation('add', operands, digits === 1 ? 'inline' : 'column')],
      response: { kind: 'number', decimals: false },
      solution: {
        kind: 'number',
        value,
        mistakes: distinctMistakes(value, [
          {
            id: 'forgot-carry',
            hint: 'Parece que no has sumado lo que te llevabas.',
            value: rational(withoutCarries),
          },
        ]),
        explanation: [
          ...(digits === 1 ? [] : explain(a, b)),
          text(
            `${formatNumber(rational(operands[0]))} + ${formatNumber(rational(operands[1]))} = ${formatNumber(value)}.`,
          ),
        ],
      },
    };
  },
});
