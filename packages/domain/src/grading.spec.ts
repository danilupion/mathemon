import { describe, expect, it } from 'vitest';

import { text } from './content.js';
import { answerSchema, distinctMistakes, grade, type Solution } from './grading.js';
import { rational } from './numbers.js';

const solution: Solution = {
  kind: 'number',
  value: rational(7, 2),
  mistakes: [{ id: 'lost-comma', hint: '¿Y la coma?', value: rational(35) }],
  explanation: [text('7 : 2 = 3,5.')],
};

describe('grade', () => {
  it.each(['3,5', '3.5', '3,50', ' 3,5 '])('takes %j as 3,5', (typed) => {
    expect(grade(solution, { kind: 'number', text: typed })).toEqual({ verdict: 'correct' });
  });

  it('names a mistake it expected, and only says so of the rest', () => {
    expect(grade(solution, { kind: 'number', text: '35' })).toEqual({
      verdict: 'incorrect',
      mistake: { id: 'lost-comma', hint: '¿Y la coma?' },
    });
    expect(grade(solution, { kind: 'number', text: '4' })).toEqual({ verdict: 'incorrect' });
  });
});

describe('answerSchema', () => {
  it('refuses what is not a number, so it is never kept as a wrong answer', () => {
    expect(answerSchema.safeParse({ kind: 'number', text: '' }).success).toBe(false);
    expect(answerSchema.safeParse({ kind: 'number', text: 'no sé' }).success).toBe(false);
    expect(answerSchema.safeParse({ kind: 'number', text: '12' }).success).toBe(true);
  });
});

describe('distinctMistakes', () => {
  it('drops the right answer and repeated values', () => {
    const mistake = (id: string, value: number) => ({ id, hint: id, value: rational(value) });
    expect(
      distinctMistakes(rational(5), [mistake('a', 5), mistake('b', 6), mistake('c', 6)]).map(
        ({ id }) => id,
      ),
    ).toEqual(['b']);
  });
});
