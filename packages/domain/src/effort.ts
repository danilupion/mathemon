import type { Skill } from './skills.js';

import { SKILLS } from './catalogue/index.js';
import { currentLevel, type PlayedRound, wentWell } from './level.js';

/** How hard a level is for a child: never for everyone. What's easy brings nothing they don't have. */
export type Effort = 'easy' | 'own' | 'hard';

/** The rounds that go well it takes to show there's nothing left to learn in a level. One slip, meant or not, is no matter. */
const MASTERED = 3;

/** How many school years behind theirs a level has to be not to count as their own. */
const LONG_AGO = 2;

/** The last year there's anything for. Whoever is beyond it is taken as if in it, or all of it would be behind them. */
const LAST_TAUGHT = Math.max(
  ...[...SKILLS.values()].flatMap(({ levels }) => levels.map(({ year }) => year)),
);

export interface EffortOptions {
  readonly skill: Skill;
  readonly level: number;
  readonly schoolYear: number;
  /** The child's in this skill, oldest first. */
  readonly rounds: readonly PlayedRound[];
  /** It's been long since the last one: going back to it is worth as much as something new, once. */
  readonly isReview?: boolean;
}

/**
 * Easy is what's below the level the child is at or from long before their school year, but only once they've shown it
 * is: whoever still needs it goes just as far with it. That comes first, so failing on purpose to be taken down a level
 * doesn't make it worth more. Hard is what's above their level, or beyond their school year.
 */
export const effortOf = ({
  skill,
  level,
  schoolYear,
  rounds,
  isReview = false,
}: EffortOptions): Effort => {
  const own = currentLevel(skill, schoolYear, rounds);
  const year = skill.levels[level - 1]?.year ?? schoolYear;
  const isBehind = level < own || year <= Math.min(schoolYear, LAST_TAUGHT) - LONG_AGO;
  const good = rounds.filter((round) => round.level >= level && wentWell(round)).length;
  if (isBehind && good >= MASTERED && !isReview) {
    return 'easy';
  }
  return level > own || year > schoolYear ? 'hard' : 'own';
};

/** The levels of a skill, counted from 1, that have nothing new to give a child. */
export const masteredLevels = (options: Omit<EffortOptions, 'level'>): number[] =>
  options.skill.levels
    .map((_, index) => index + 1)
    .filter((level) => effortOf({ ...options, level }) === 'easy');
