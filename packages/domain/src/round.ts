import type { AskedQuestion } from './exercise.js';
import type { Response, Verdict } from './grading.js';
import type { Skill } from './skills.js';

import { seededRng } from './random.js';

/** How many questions a practice round asks. */
export const ROUND_SIZE = 10;

/** The most tries a question gives: after a wrong one the child reads the hint and tries once more. */
export const MAX_TRIES = 2;

/** How many tries a question gives. A choice has one: its second would be picking what's left. */
export const triesFor = ({ kind }: Response): number => (kind === 'choice' ? 1 : MAX_TRIES);

export interface QuestionState {
  readonly solved: boolean;
  /** Solved, or out of tries: its solution can be seen, and it takes no more answers. */
  readonly closed: boolean;
}

export const questionState = (verdicts: readonly Verdict[], tries: number): QuestionState => {
  const solved = verdicts.includes('correct');
  return { solved, closed: solved || verdicts.length >= tries };
};

export interface RoundOptions {
  readonly skill: Skill;
  /** Counted from 1. */
  readonly level: number;
  readonly size: number;
  /** The round's; each question gets one of its own from it. */
  readonly seed: string;
}

/** How many times a question already in the round is drawn again before it is accepted as a repeat. */
const REDRAWS = 100;

/**
 * The questions of a practice round, none asked twice while the level has others to ask (a times table has only ten).
 */
export const createRound = ({ skill, level, size, seed }: RoundOptions): AskedQuestion[] => {
  const exercises = skill.levels[level - 1]?.exercises;
  if (exercises === undefined) {
    throw new RangeError(`${skill.id} has no level ${level}`);
  }
  const asked = new Set<string>();
  return Array.from({ length: size }, (_, index) => {
    const exercise = seededRng(`${seed}/${index}`).pick(exercises);
    let question = exercise.ask(`${seed}/${index}/0`);
    for (let redraw = 1; asked.has(question.key) && redraw <= REDRAWS; redraw += 1) {
      question = exercise.ask(`${seed}/${index}/${redraw}`);
    }
    asked.add(question.key);
    return question;
  });
};

/** What the browser may see of a question while it is being answered: never its solution, nor a way to work it out. */
export const forChild = ({
  prompt,
  response,
}: AskedQuestion): Pick<AskedQuestion, 'prompt' | 'response'> => ({ prompt, response });
