import { type Skill, startingLevel } from './skills.js';

/** A round a child finished, as far as their level goes. */
export interface PlayedRound {
  readonly level: number;
  readonly questions: number;
  /** Right without another try. */
  readonly firstTry: number;
}

/** The part of a round to get right at first for it to go well, and the one at which it goes badly. */
const WELL = 0.9;
const BADLY = 0.5;

/** Whether nearly everything was right at first. */
export const wentWell = ({ questions, firstTry }: PlayedRound): boolean =>
  firstTry / questions >= WELL;

/** How many rounds in a row it takes to move. */
const IN_A_ROW = 2;

/**
 * The level of a skill a child is at, counted from 1: where their school year starts, moved by every round since. Two
 * in a row that go well lead to the next level, and two that go badly, to the one before. A round says nothing when it
 * was easier than their level and went well, or harder and went badly.
 *
 * It's worked out from the rounds each time and kept nowhere, so it can't disagree with the history.
 */
export const currentLevel = (
  skill: Skill,
  schoolYear: number,
  /** This skill's, oldest first. */
  rounds: readonly PlayedRound[],
): number => {
  let level = startingLevel(skill, schoolYear) ?? 1;
  let well: number[] = [];
  let badly: number[] = [];
  for (const round of rounds) {
    const { level: played, questions, firstTry } = round;
    if (wentWell(round)) {
      if (played >= level) {
        well.push(played);
        badly = [];
      }
    } else if (firstTry / questions <= BADLY) {
      if (played <= level) {
        badly.push(played);
        well = [];
      }
    } else {
      well = [];
      badly = [];
    }
    if (well.length === IN_A_ROW) {
      level = Math.min(skill.levels.length, Math.min(...well) + 1);
      well = [];
    }
    if (badly.length === IN_A_ROW) {
      level = Math.max(1, Math.max(...badly) - 1);
      badly = [];
    }
  }
  return level;
};

const DAY_MS = 24 * 60 * 60 * 1000;

/** How long until something learnt is worth going back to. */
const REVIEW_AFTER = 21 * DAY_MS;

/** Whether a skill that was practised has been left long enough to go back to it. */
export const isDueForReview = (last: Date, now: Date): boolean =>
  now.getTime() - last.getTime() >= REVIEW_AFTER;
