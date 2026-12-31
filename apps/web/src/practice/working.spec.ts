import { rational } from '@mathemon/domain/numbers';
import { describe, expect, it } from 'vitest';

import { linesToWork } from './working';

const lines = (operator: 'add' | 'subtract' | 'multiply' | 'divide', a: number, b: number) =>
  linesToWork({ operator, operands: [rational(a), rational(b)] });

describe('the room to work out an operation on paper', () => {
  it('is a line for a sum, and one for each digit when multiplying', () => {
    expect(lines('add', 47, 38)).toBe(1);
    expect(lines('subtract', 4732, 1865)).toBe(1);
    expect(lines('multiply', 347, 6)).toBe(1);
    expect(lines('multiply', 347, 26)).toBe(3);
    expect(lines('multiply', 2347, 126)).toBe(4);
  });

  it('is a line for each digit of the answer when dividing', () => {
    expect(lines('divide', 84, 4)).toBe(2);
    expect(lines('divide', 9625, 7)).toBe(4);
    expect(lines('divide', 12345, 27)).toBe(4);
  });
});
