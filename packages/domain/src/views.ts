import type { Block } from './content.js';
import type { Answer, Response, SolutionShown, Verdict } from './grading.js';
import type { Correction } from './round.js';
import type { SkillChoice } from './skills.js';

/** What the API answers and the app reads. */

export interface ChildView {
  readonly id: string;
  readonly nickname: string;
  readonly schoolYear: number;
  /** The number of the Pokémon that keeps them company: the one they chose or else the last they caught. */
  readonly companion: number | null;
  readonly correction: Correction;
  /** At each question, when it's corrected as they go. */
  readonly tries: number;
}

/** Where a child is in a skill. */
export interface SkillStateView {
  readonly skill: string;
  readonly level: number;
  /** It was practised, and so long ago that it's worth going back to. */
  readonly due: boolean;
  readonly choice: SkillChoice | null;
}

/** How a skill has been going, for the family. */
export interface SkillProgressView {
  readonly skill: string;
  readonly level: number;
  /** Finished, ever. */
  readonly rounds: number;
  readonly lastAt: string;
  /** Out of a hundred, right at first in the latest rounds; and in as many before them, if there were. */
  readonly recent: number;
  readonly before: number | null;
}

/** A question that was got wrong, with its right answer. */
export interface MistakeExample {
  readonly prompt: readonly Block[];
  readonly response: Response;
  readonly answer: Answer;
  readonly solution: SolutionShown;
}

/** A mistake that keeps coming back. */
export interface RepeatedMistake {
  readonly skill: string;
  readonly mistake: string;
  readonly times: number;
  /** The latest ones. */
  readonly examples: readonly MistakeExample[];
}

/** The family's page about a child. */
export interface ProgressView {
  readonly skills: readonly SkillProgressView[];
  readonly mistakes: readonly RepeatedMistake[];
}

export interface AttemptView {
  readonly answer: Answer;
  readonly verdict: Verdict;
  /** What went wrong, when it's a mistake the exercise knows. */
  readonly hint?: string;
}

/** A solution without the mistakes it knows, which are nobody's business until someone makes them. */
export type SolutionView = SolutionShown;

export interface QuestionView {
  readonly id: string;
  readonly position: number;
  readonly prompt: readonly Block[];
  readonly response: Response;
  readonly attempts: readonly AttemptView[];
  /** Null while it can't be told: it's answered, and its round is corrected at the end. */
  readonly solved: boolean | null;
  /** It takes no more answers. */
  readonly closed: boolean;
  /** Only once it's closed and can be told. */
  readonly solution?: SolutionView;
}

/** The Pokémon a round led to. */
export interface EncounterView {
  readonly species: number;
  readonly name: string;
  readonly caught: boolean;
  /** The region that catching it has just opened, and the three to choose from there. */
  readonly opened?: { readonly name: string; readonly starters: readonly number[] };
  /** The level of the skill that the round has just raised the child to. */
  readonly levelUp?: number;
}

export interface RoundView {
  readonly id: string;
  readonly childId: string;
  readonly skill: string;
  readonly level: number;
  readonly correction: Correction;
  /** The most that a question of it gives. */
  readonly tries: number;
  readonly startedAt: string;
  readonly finishedAt: string | null;
  readonly questions: readonly QuestionView[];
  readonly encounter: EncounterView | null;
}

/** What answering a question gives back; `encounter` when it was the round's last. */
export interface AnsweredView {
  readonly question: QuestionView;
  readonly encounter: EncounterView | null;
  /** The whole round, corrected, when it's corrected at the end and this was it. */
  readonly corrected?: readonly QuestionView[];
}

export interface RoundSummary {
  readonly id: string;
  readonly skill: string;
  readonly level: number;
  readonly startedAt: string;
  readonly finishedAt: string | null;
  readonly questions: number;
  /** None until it's finished. */
  readonly solved: number;
  /** Solved without needing another try, which is what catches the Pokémon. */
  readonly firstTry: number;
  readonly encounter: EncounterView | null;
}

/** One page of the history, newest first; `next` is what to ask for the following one with. */
export interface HistoryPage {
  readonly rounds: readonly RoundSummary[];
  readonly next: string | null;
}

export interface PokedexEntry {
  readonly species: number;
  readonly met: number;
  readonly caught: number;
}

export interface PokedexView {
  readonly pokemon: readonly PokedexEntry[];
  /** The region the child has reached and has yet to choose a starter in. */
  readonly starterIn: string | null;
}

/** Who is signed in. */
export interface SessionView {
  email: string;
  /** Signed in moments ago, which deleting the account asks for. */
  recent: boolean;
}
