import type { AskedQuestion } from './exercise.js';
import type { Response, Verdict } from './grading.js';
import type { Skill } from './skills.js';

import { seededRng } from './random.js';

/** How many questions a practice round asks. */
export const ROUND_SIZE = 10;

/**
 * When a round is corrected. `end`: all of it once it's over, and until then nobody is told anything. `each`: every
 * question as it's answered. The family chooses for each child, and a round keeps the one it started with.
 */
export const CORRECTIONS = ['end', 'each'] as const;
export type Correction = (typeof CORRECTIONS)[number];

/** The most tries a family can give a child at each question. It's one unless they say so. */
export const MAX_TRIES = 3;

/** The tries of a new round. One when it's corrected at the end: nobody is told that there's something to try again. */
export const triesOfRound = ({
  correction,
  tries,
}: {
  correction: Correction;
  tries: number;
}): number => (correction === 'end' ? 1 : tries);

/** How many of its round's tries a question gives. A choice has one: its second would be picking what's left. */
export const triesFor = ({ kind }: Response, tries: number): number =>
  kind === 'choice' ? 1 : tries;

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

/** A question of a level, and another one if it was already asked, while the level has others. */
export const askOne = ({
  skill,
  level,
  seed,
  isAsked,
}: Omit<RoundOptions, 'size'> & {
  isAsked: (question: AskedQuestion) => boolean;
}): AskedQuestion => {
  const exercises = skill.levels[level - 1]?.exercises;
  if (exercises === undefined) {
    throw new RangeError(`${skill.id} has no level ${level}`);
  }
  const exercise = seededRng(seed).pick(exercises);
  let question = exercise.ask(`${seed}/0`);
  for (let redraw = 1; isAsked(question) && redraw <= REDRAWS; redraw += 1) {
    question = exercise.ask(`${seed}/${redraw}`);
  }
  return question;
};

/**
 * The questions of a practice round, none asked twice while the level has others to ask (a times table has only ten).
 */
export const createRound = ({ skill, level, size, seed }: RoundOptions): AskedQuestion[] => {
  const asked = new Set<string>();
  return Array.from({ length: size }, (_, index) => {
    const question = askOne({
      skill,
      level,
      seed: `${seed}/${index}`,
      isAsked: ({ key }) => asked.has(key),
    });
    asked.add(question.key);
    return question;
  });
};

/** What the browser may see of a question while it is being answered: never its solution, nor a way to work it out. */
export const forChild = ({
  prompt,
  response,
}: AskedQuestion): Pick<AskedQuestion, 'prompt' | 'response'> => ({ prompt, response });
