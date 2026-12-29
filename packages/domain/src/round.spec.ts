import { describe, expect, it } from 'vitest';

import { SKILLS } from './catalogue/index.js';
import { createRound, forChild, questionState, triesFor, triesOfRound } from './round.js';
import { type Skill, startingLevel, yearName } from './skills.js';

const skill = (id: string): Skill => {
  const found = SKILLS.get(id);
  if (found === undefined) {
    throw new Error(`No skill ${id}`);
  }
  return found;
};

describe('createRound', () => {
  it('asks each question once', () => {
    const round = createRound({ skill: skill('addition'), level: 4, size: 20, seed: 'r' });
    expect(new Set(round.map(({ key }) => key)).size).toBe(20);
  });

  it('asks a whole times table, once each', () => {
    for (let seed = 0; seed < 50; seed += 1) {
      const round = createRound({
        skill: skill('times-tables'),
        level: 1,
        size: 10,
        seed: `${seed}`,
      });
      expect(new Set(round.map(({ key }) => key)).size).toBe(10);
    }
  });

  it('repeats questions only when the level has no more', () => {
    const round = createRound({ skill: skill('times-tables'), level: 1, size: 15, seed: 'r' });
    expect(round).toHaveLength(15);
    expect(new Set(round.map(({ key }) => key)).size).toBe(10);
  });

  it('is the same for the same seed', () => {
    const options = { skill: skill('division'), level: 2, size: 10 };
    expect(createRound({ ...options, seed: 'a' })).toEqual(createRound({ ...options, seed: 'a' }));
    expect(createRound({ ...options, seed: 'a' })).not.toEqual(
      createRound({ ...options, seed: 'b' }),
    );
  });

  it('refuses a level the skill does not have', () => {
    expect(() => createRound({ skill: skill('division'), level: 99, size: 1, seed: 'r' })).toThrow(
      'division has no level 99',
    );
  });
});

describe('questionState', () => {
  it('closes when solved or out of tries', () => {
    expect(questionState([], 2)).toEqual({ solved: false, closed: false });
    expect(questionState(['incorrect'], 2)).toEqual({ solved: false, closed: false });
    expect(questionState(['incorrect', 'almost'], 2)).toEqual({ solved: false, closed: true });
    expect(questionState(['correct'], 2)).toEqual({ solved: true, closed: true });
    expect(questionState(['incorrect', 'correct'], 2)).toEqual({ solved: true, closed: true });
  });
});

describe('triesFor', () => {
  it('gives one try when the second would be picking what is left', () => {
    expect(triesFor({ kind: 'number', decimals: false }, 2)).toBe(2);
    expect(triesFor({ kind: 'choice', options: [] }, 2)).toBe(1);
    expect(questionState(['incorrect'], 1)).toEqual({ solved: false, closed: true });
  });

  it('gives one when nobody says how it went until the end', () => {
    expect(triesOfRound({ correction: 'end', tries: 3 })).toBe(1);
    expect(triesOfRound({ correction: 'each', tries: 3 })).toBe(3);
  });
});

describe('forChild', () => {
  it('leaves out the solution and what would lead to it', () => {
    const [question] = createRound({ skill: skill('addition'), level: 1, size: 1, seed: 'r' });
    expect(question && Object.keys(forChild(question))).toEqual(['prompt', 'response']);
  });
});

describe('startingLevel', () => {
  it('is the first level of the school year', () => {
    expect(startingLevel(skill('addition'), 1)).toBe(1);
    expect(startingLevel(skill('addition'), 2)).toBe(4);
  });

  it('is the last level before it when the year has none', () => {
    expect(startingLevel(skill('addition'), 6)).toBe(7);
  });

  it('is nowhere when the skill belongs to later years', () => {
    expect(startingLevel(skill('division'), 2)).toBeUndefined();
  });
});

describe('yearName', () => {
  it('goes from primary into secondary', () => {
    expect([1, 6, 7, 10].map(yearName)).toEqual([
      '1.º de Primaria',
      '6.º de Primaria',
      '1.º de ESO',
      '4.º de ESO',
    ]);
  });
});
