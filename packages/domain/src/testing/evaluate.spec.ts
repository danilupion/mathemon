import { describe, expect, it } from 'vitest';

import { rational } from '../numbers.js';
import { evaluate, statements } from './evaluate.js';

describe('evaluate', () => {
  it.each([
    ['3/4 + 1/6 × 2', rational(13, 12)],
    ['(3/4 + 1/6) × 2', rational(11, 6)],
    ['2 3/4', rational(11, 4)],
    ['12 : 3 : 2', rational(2)],
    ['10,80 × 0,5', rational(54, 10)],
    ['2³ × 3²', rational(72)],
    ['18\u00A0781 − 1', rational(18_780)],
  ])('works out %s', (text, value) => {
    expect(evaluate(text)).toEqual(value);
  });

  it('knows what is not an expression', () => {
    expect(['3 +', '(3', 'hola', '3 4'].map(evaluate)).toEqual(Array(4).fill(undefined));
  });
});

it('finds what a text states', () => {
  expect(
    statements('Una parte: 24 : 4 = 6. Son 3/4 = 0,75 y 1 : 3 = 0,33… 2 > 1').map(
      ({ text }) => text,
    ),
  ).toEqual(['24 : 4 = 6', '3/4 = 0,75', '2 > 1']);
});
