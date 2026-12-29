import { describe, expect, it } from 'vitest';

import type { PlayedRound } from './level.js';

import { SKILLS } from './catalogue/index.js';
import { currentLevel, isDueForReview } from './level.js';

const addition = SKILLS.get('addition');
if (!addition) {
  throw new Error('No additions');
}

/** Rounds of ten, each as its level and how many were right at first. */
const after = (...rounds: readonly (readonly [level: number, firstTry: number])[]): number =>
  currentLevel(
    addition,
    2,
    rounds.map(([level, firstTry]): PlayedRound => ({ level, questions: 10, firstTry })),
  );

describe('the level a child is at', () => {
  it('starts where their school year does', () => {
    expect(after()).toBe(4);
    expect(currentLevel(addition, 1, [])).toBe(1);
  });

  it('goes up after two good rounds in a row', () => {
    expect(after([4, 10])).toBe(4);
    expect(after([4, 10], [4, 9])).toBe(5);
    expect(after([4, 10], [4, 7], [4, 10])).toBe(4);
    expect(after([4, 10], [4, 9], [5, 10])).toBe(5);
  });

  it('goes down after two bad ones, and further if they go on', () => {
    expect(after([4, 5])).toBe(4);
    expect(after([4, 5], [4, 2])).toBe(3);
    expect(after([4, 5], [4, 6], [4, 5])).toBe(4);
    expect(after([4, 5], [4, 2], [3, 0], [3, 1])).toBe(2);
  });

  it('follows whoever tries harder ones and can, and forgives whoever cannot', () => {
    expect(after([6, 10], [6, 10])).toBe(7);
    expect(after([6, 10], [5, 10])).toBe(6);
    expect(after([6, 0], [6, 1])).toBe(4);
  });

  it('is not moved by easier ones that go well', () => {
    expect(after([1, 10], [1, 10], [2, 10])).toBe(4);
    // They don't come between two that count, either.
    expect(after([4, 10], [1, 10], [4, 10])).toBe(5);
  });

  it('stays between the first and the last', () => {
    const last = addition.levels.length;
    expect(after([last, 10], [last, 10])).toBe(last);
    expect(after([1, 0], [1, 0], [1, 0], [1, 0])).toBe(1);
  });

  it('starts again from the new school year', () => {
    const rounds = [4, 4].map((level): PlayedRound => ({ level, questions: 10, firstTry: 3 }));
    expect(currentLevel(addition, 2, rounds)).toBe(3);
    // What went badly at a level that's now easier still counts, as it's below where they start.
    expect(currentLevel(addition, 3, [])).toBeGreaterThan(4);
  });
});

it('reviews a skill three weeks after the last time', () => {
  const now = new Date('2026-03-01T10:00:00Z');
  expect(isDueForReview(new Date('2026-02-08T11:00:00Z'), now)).toBe(false);
  expect(isDueForReview(new Date('2026-02-08T10:00:00Z'), now)).toBe(true);
});
