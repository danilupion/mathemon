import { describe, expect, it } from 'vitest';

import type { AskedQuestion, ConfiguredExercise } from '../../exercise.js';

import { plainText } from '../../content.js';
import { grade } from '../../grading.js';
import { addition } from './addition.js';
import { division } from './division.js';
import { multiplication, timesTable } from './multiplication.js';
import { subtraction } from './subtraction.js';

/** The question an exercise asks with some seed, found by its key. */
const find = (exercise: ConfiguredExercise, key: string): AskedQuestion => {
  for (let seed = 0; seed < 200_000; seed += 1) {
    const question = exercise.ask(String(seed));
    if (question.key === key) {
      return question;
    }
  }
  throw new Error(`${exercise.exercise} never asks ${key}`);
};

const mistakeOf = (question: AskedQuestion, answer: number): string | undefined =>
  grade(question.solution, { kind: 'number', text: String(answer) }).mistake?.id;

const steps = (question: AskedQuestion): string[] =>
  question.solution.explanation.map((block) => plainText([block]));

const operandsOf = (question: AskedQuestion): [string, string] => {
  const [a = '', b = ''] = question.key.split(/[-+x:]/);
  return [a, b];
};

const many = (exercise: ConfiguredExercise): AskedQuestion[] =>
  Array.from({ length: 500 }, (_, seed) => exercise.ask(String(seed)));

/** Whether some column, taken on its own, meets the condition. */
const someColumn = (
  question: AskedQuestion,
  condition: (top: number, bottom: number) => boolean,
): boolean => {
  const [a, b] = operandsOf(question);
  return Array.from(a, Number).some((digit, index) => condition(digit, Number(b[index])));
};

describe('addition', () => {
  it('carries when asked to, and never otherwise', () => {
    for (const digits of [1, 2, 3, 5]) {
      const carries = (top: number, bottom: number): boolean => top + bottom > 9;
      expect(
        many(addition({ digits, carrying: true })).every((question) =>
          someColumn(question, carries),
        ),
      ).toBe(true);
      expect(
        many(addition({ digits, carrying: false })).some((question) =>
          someColumn(question, carries),
        ),
      ).toBe(false);
    }
  });

  it('explains each column and knows a forgotten carry', () => {
    const question = find(addition({ digits: 2, carrying: true }), '47+38');
    expect(plainText(question.prompt)).toBe('47 + 38');
    expect(steps(question)).toEqual([
      'Unidades: 7 + 8 = 15. Escribo 5 y me llevo 1.',
      'Decenas: 4 + 3 + 1 = 8. Escribo 8.',
      '47 + 38 = 85.',
    ]);
    expect(mistakeOf(question, 75)).toBe('forgot-carry');
    expect(mistakeOf(question, 86)).toBeUndefined();
  });
});

describe('subtraction', () => {
  it('borrows when asked to, never otherwise, and stays above zero', () => {
    const borrows = (top: number, bottom: number): boolean => top < bottom;
    for (const digits of [2, 3, 5]) {
      const borrowing = many(subtraction({ digits, borrowing: true }));
      expect(borrowing.every((question) => someColumn(question, borrows))).toBe(true);
      expect(
        borrowing.every(({ solution }) => solution.kind === 'number' && solution.value.n > 0),
      ).toBe(true);
      expect(
        many(subtraction({ digits, borrowing: false })).some((question) =>
          someColumn(question, borrows),
        ),
      ).toBe(false);
    }
  });

  it('explains it as taught in Spain and knows the two usual mistakes', () => {
    const question = find(subtraction({ digits: 2, borrowing: true }), '52-38');
    expect(steps(question)).toEqual([
      'Unidades: A 2 no le puedo quitar 8: hago 12 − 8 = 4 y me llevo 1.',
      'Decenas: 3 más 1 que me llevaba son 4. 5 − 4 = 1.',
      '52 − 38 = 14.',
    ]);
    expect(mistakeOf(question, 26)).toBe('swapped-digits');
    expect(mistakeOf(question, 24)).toBe('forgot-borrow');
  });

  it('has nowhere to borrow with one digit', () => {
    expect(() => subtraction({ digits: 1, borrowing: true })).toThrow('nowhere to borrow');
  });
});

describe('multiplication', () => {
  it('explains the partial products and knows a missing shift', () => {
    const question = find(multiplication({ digits: 2, by: 2 }), '34x12');
    expect(steps(question)).toEqual(['34 × 2 = 68.', '34 × 10 = 340.', 'Sumo: 68 + 340 = 408.']);
    expect(mistakeOf(question, 102)).toBe('forgot-shift');
  });

  it('knows a forgotten carry', () => {
    expect(mistakeOf(find(multiplication({ digits: 2, by: 1 }), '47x6'), 242)).toBe('forgot-carry');
  });

  it('builds a times table on the row before', () => {
    const question = find(timesTable({ tables: [7] }), '7x8');
    expect(steps(question)).toEqual(['7 × 8 = 7 × 7 + 7 = 49 + 7 = 56.']);
    expect(mistakeOf(question, 49)).toBe('one-row-off');
    expect(mistakeOf(question, 63)).toBe('one-row-off');
  });
});

describe('division', () => {
  it('explains the long division and knows a missing zero', () => {
    const question = find(division({ divisor: 1, quotient: 3 }), '618:6');
    expect(steps(question)).toEqual([
      '6 entre 6 cabe a 1 y sobran 0.',
      'Bajo el 1: 1 entre 6 cabe a 0 y sobra 1.',
      'Bajo el 8: 18 entre 6 cabe a 3 y sobran 0.',
      '6 × 103 = 618, así que 618 : 6 = 103.',
    ]);
    expect(mistakeOf(question, 13)).toBe('missing-zero');
  });
});
