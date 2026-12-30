import { describe, expect, it } from 'vitest';

import type { PlayedRound } from './level.js';
import type { Skill } from './skills.js';

import { SKILLS } from './catalogue/index.js';
import { effortOf, masteredLevels } from './effort.js';

const skillOf = (id: string): Skill => {
  const skill = SKILLS.get(id);
  if (!skill) {
    throw new Error(id);
  }
  return skill;
};

/** So many rounds at a level, with everything right but for some. */
const played = (count: number, level: number, wrong = 0): PlayedRound[] =>
  Array.from({ length: count }, () => ({ level, questions: 10, firstTry: 10 - wrong }));

const effort = (
  id: string,
  schoolYear: number,
  level: number,
  rounds: readonly PlayedRound[] = [],
) => effortOf({ skill: skillOf(id), level, schoolYear, rounds });

const TABLES = skillOf('times-tables').levels.length;

describe('how hard a level is', () => {
  it('is for each child, from the one they are at', () => {
    // Sums start at the fourth level in the second year, and at the sixth in the third.
    expect(effort('addition', 2, 4)).toBe('own');
    expect(effort('addition', 2, 5)).toBe('hard');
    expect(effort('addition', 3, 6)).toBe('own');
    expect(effort('addition', 1, 4)).toBe('hard');
  });

  it('is hard beyond their school year, even at their own', () => {
    const last = skillOf('addition').levels.length;
    const rounds = Array.from({ length: last }, (_, index) => played(2, index + 1)).flat();
    expect(effort('addition', 2, last, rounds)).toBe('hard');
  });

  it('is easy below theirs only after three rounds that go well', () => {
    expect(effort('addition', 2, 1)).toBe('own');
    expect(effort('addition', 2, 1, played(2, 1))).toBe('own');
    expect(effort('addition', 2, 1, played(3, 1, 2))).toBe('own');
    expect(effort('addition', 2, 1, played(3, 1))).toBe('easy');
  });

  it('is easy at the end of a skill from years before, once it is mastered', () => {
    expect(effort('times-tables', 6, TABLES)).toBe('own');
    expect(effort('times-tables', 6, TABLES, played(2, TABLES))).toBe('own');
    expect(effort('times-tables', 6, TABLES, played(3, TABLES))).toBe('easy');
    expect(effort('addition', 6, 7, played(3, 7))).toBe('easy');
    expect(effort('subtraction', 6, 6, played(3, 6))).toBe('easy');
  });

  it('is never easy at the end of a skill for whoever is in its year, or in the next one', () => {
    for (const year of [2, 3]) {
      expect(effort('times-tables', year, TABLES, played(50, TABLES))).toBe('own');
    }
    expect(effort('times-tables', 4, TABLES, played(50, TABLES))).toBe('easy');
  });

  it('stays as it was for whoever has yet to master something from years before', () => {
    expect(effort('times-tables', 6, TABLES, played(50, TABLES, 2))).toBe('own');
  });

  it('is not kept from being easy by a slip in each round, meant or not', () => {
    expect(effort('times-tables', 6, TABLES, played(3, TABLES, 1))).toBe('easy');
  });

  it('is theirs again when it is time to go back to it', () => {
    const at = { skill: skillOf('times-tables'), level: TABLES, schoolYear: 6 };
    const rounds = played(3, TABLES);
    expect(effortOf({ ...at, rounds, isReview: true })).toBe('own');
  });

  it('does not go up again by failing on purpose', () => {
    const rounds = [...played(3, TABLES), ...played(2, TABLES, 10)];
    expect(effort('times-tables', 6, TABLES, rounds)).toBe('easy');
  });

  it('leaves something to earn to whoever is beyond the last year there is', () => {
    for (const year of [6, 7, 10]) {
      const worth = [...SKILLS.values()].filter(({ id, levels }) => {
        const last = levels.length;
        return effort(id, year, last, played(50, last)) !== 'easy';
      });
      expect(worth.length, `${year}`).toBeGreaterThan(14);
    }
  });
});

describe('the levels that are mastered', () => {
  const mastered = (id: string, schoolYear: number, rounds: readonly PlayedRound[]) =>
    masteredLevels({ skill: skillOf(id), schoolYear, rounds });

  it('are none to begin with', () => {
    expect(mastered('times-tables', 6, [])).toEqual([]);
  });

  it('go down from the one that was played', () => {
    expect(mastered('times-tables', 6, played(3, 4))).toEqual([1, 2, 3, 4]);
    expect(mastered('times-tables', 6, played(3, TABLES))).toHaveLength(TABLES);
  });

  it('never have the one where the child is, in their own years', () => {
    // Two good rounds lead from the fourth to the fifth.
    expect(mastered('addition', 2, played(3, 4))).toEqual([1, 2, 3, 4]);
    expect(mastered('addition', 2, played(1, 4))).toEqual([]);
  });
});
