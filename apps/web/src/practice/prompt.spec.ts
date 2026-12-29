import { type Block, line, sum } from '@mathemon/domain/content';
import { expect, it } from 'vitest';

import { columnOf, takesAnswer } from './prompt';

it('writes the answer in the gap of a sum, wherever it is', () => {
  expect(takesAnswer(sum('3/4 = □/20'))).toBe(true);
  expect(takesAnswer(sum('3/4 + 1/4 = □'))).toBe(true);
  expect(takesAnswer(sum('3/4'))).toBe(false);
  expect(takesAnswer(line('¿Cuánto es 3/4 de 20?'))).toBe(false);
});

it('works in columns only when the operation is alone', () => {
  const column: Block = {
    type: 'operation',
    operator: 'add',
    operands: [
      { n: 47, d: 1 },
      { n: 38, d: 1 },
    ],
    layout: 'column',
  };
  expect(columnOf([column])).toBe(column);
  expect(columnOf([{ ...column, layout: 'inline' }])).toBeUndefined();
  expect(columnOf([line('Calcula:'), column])).toBeUndefined();
});
