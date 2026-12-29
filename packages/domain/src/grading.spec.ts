import { describe, expect, it } from 'vitest';

import { parts, partsText, text } from './content.js';
import {
  type Answer,
  answerParts,
  answerSchema,
  distinctMistakes,
  fits,
  grade,
  hintFor,
  type Response,
  type Solution,
  solutionParts,
} from './grading.js';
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

const explanation = [text('Así.')];

describe('a fraction', () => {
  const solved = (form: 'any' | 'simplest' | 'mixed', value = rational(3, 4)): Solution => ({
    kind: 'fraction',
    value,
    form,
    mistakes: [{ id: 'flipped', hint: 'Al revés.', value: rational(4, 3) }],
    explanation,
  });
  const of = (n?: string, d?: string, whole?: string): Answer =>
    answerSchema.parse({ kind: 'fraction', n, d, whole });

  it('is worth the same however it is written, unless its form was asked for', () => {
    expect(grade(solved('any'), of('6', '8')).verdict).toBe('correct');
    expect(grade(solved('simplest'), of('3', '4')).verdict).toBe('correct');
    const almost = grade(solved('simplest'), of('6', '8'));
    expect([almost.verdict, almost.mistake?.id]).toEqual(['almost', 'not-simplified']);
    expect(hintFor(solved('simplest'), 'not-simplified')).toBe(almost.mistake?.hint);
    expect(grade(solved('simplest'), of('4', '3')).mistake?.id).toBe('flipped');
  });

  it('is mixed when that was asked for', () => {
    const mixed = solved('mixed', rational(11, 4));
    expect(grade(mixed, of('3', '4', '2')).verdict).toBe('correct');
    expect(grade(mixed, of('11', '4')).mistake?.id).toBe('not-mixed');
    expect(grade(mixed, of('7', '4', '1')).verdict).toBe('almost');
  });

  it('is never over zero, and needs its two parts', () => {
    const response: Response = { kind: 'fraction', mixed: false };
    expect(answerSchema.safeParse({ kind: 'fraction', n: '1', d: '0' }).success).toBe(false);
    expect(answerSchema.safeParse({ kind: 'fraction', n: '1,5', d: '2' }).success).toBe(false);
    expect(fits(response, of('3', '4'))).toBe(true);
    // A whole number needs no denominator.
    expect(fits(response, of('3'))).toBe(true);
    expect(fits(response, of(undefined, '4'))).toBe(false);
    expect(fits(response, of('3', '4', '2'))).toBe(false);
    expect(fits({ kind: 'fraction', mixed: true }, of(undefined, undefined, '2'))).toBe(true);
  });
});

describe('several numbers', () => {
  const solved: Solution = {
    kind: 'numbers',
    rule: { type: 'exactly', values: [rational(36), rational(6)] },
    mistakes: [{ id: 'swapped', hint: 'Al revés.', values: [rational(6), rational(36)] }],
    explanation,
  };
  const of = (...texts: string[]): Answer => ({ kind: 'numbers', texts });

  it('are right together, and say so when only some are', () => {
    expect(grade(solved, of('36', '6')).verdict).toBe('correct');
    expect(grade(solved, of('6', '36')).mistake?.id).toBe('swapped');
    expect(grade(solved, of('36', '3')).mistake?.id).toBe('partly-right');
    expect(grade(solved, of('35', '3'))).toEqual({ verdict: 'incorrect' });
  });

  it('say why the one given is not a pair', () => {
    const pair: Solution = {
      ...solved,
      rule: { type: 'pair-with-lcm', value: 36, example: [4, 9] },
      mistakes: [],
    };
    expect(grade(pair, of('9', '4')).verdict).toBe('correct');
    expect(grade(pair, of('36', '1')).mistake?.id).toBe('not-a-pair');
    expect(grade(pair, of('4,5', '8')).verdict).toBe('incorrect');
  });
});

describe('an answer and its question', () => {
  const place: Response = {
    kind: 'place',
    relation: 'order',
    slots: [parts('1.º'), parts('2.º')],
    items: [parts('3/4'), parts('0,5')],
  };

  it('have to go together', () => {
    const choice: Response = { kind: 'choice', options: [parts('<'), parts('>')] };
    expect(fits(choice, { kind: 'choice', option: 1 })).toBe(true);
    expect(fits(choice, { kind: 'choice', option: 2 })).toBe(false);
    expect(fits(choice, { kind: 'number', text: '1' })).toBe(false);
    expect(fits(place, { kind: 'place', items: [1, 0] })).toBe(true);
    expect(fits(place, { kind: 'place', items: [1, 1] })).toBe(false);
    expect(fits(place, { kind: 'place', items: [1] })).toBe(false);
    expect(fits(place, { kind: 'place', items: [1, 2] })).toBe(false);
    expect(
      fits(
        { kind: 'numbers', fields: ['a', 'b'], decimals: false },
        { kind: 'numbers', texts: ['1'] },
      ),
    ).toBe(false);
    expect(() => grade(solution, { kind: 'choice', option: 0 })).toThrow('number');
  });

  it('are shown as they were written', () => {
    const shown = (response: Response, answer: Answer) => partsText(answerParts(response, answer));
    expect(
      shown({ kind: 'number', decimals: false, unit: 'cm' }, { kind: 'number', text: '12' }),
    ).toBe('12 cm');
    expect(
      shown({ kind: 'fraction', mixed: true }, { kind: 'fraction', whole: '2', n: '3', d: '4' }),
    ).toBe('2 3/4');
    expect(shown(place, { kind: 'place', items: [1, 0] })).toBe('0,5 · 3/4');
    expect(shown({ ...place, relation: 'pairs' }, { kind: 'place', items: [1, 0] })).toBe(
      '1.º → 0,5 · 2.º → 3/4',
    );
    expect(
      partsText(
        solutionParts(
          { kind: 'number', decimals: true, unit: '€' },
          { kind: 'number', value: rational(54, 10), explanation },
        ),
      ),
    ).toBe('5,40 €');
  });
});
