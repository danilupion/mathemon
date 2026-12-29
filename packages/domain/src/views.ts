import type { Block } from './content.js';
import type { Answer, Response, SolutionShown, Verdict } from './grading.js';

/** What the API answers and the app reads. */

export interface ChildView {
  readonly id: string;
  readonly nickname: string;
  readonly schoolYear: number;
  /** The number of the last Pokémon they caught, who keeps them company. */
  readonly companion: number | null;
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
  readonly solved: boolean;
  readonly closed: boolean;
  /** Only once it's closed. */
  readonly solution?: SolutionView;
}

/** The Pokémon a round led to. */
export interface EncounterView {
  readonly species: number;
  readonly name: string;
  readonly caught: boolean;
}

export interface RoundView {
  readonly id: string;
  readonly childId: string;
  readonly skill: string;
  readonly level: number;
  readonly startedAt: string;
  readonly finishedAt: string | null;
  readonly questions: readonly QuestionView[];
  readonly encounter: EncounterView | null;
}

/** What answering a question gives back; `encounter` when it was the round's last. */
export interface AnsweredView {
  readonly question: QuestionView;
  readonly encounter: EncounterView | null;
}

export interface RoundSummary {
  readonly id: string;
  readonly skill: string;
  readonly level: number;
  readonly startedAt: string;
  readonly finishedAt: string | null;
  readonly questions: number;
  readonly solved: number;
  /** Solved without needing the second try. */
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

/** Who is signed in. */
export interface SessionView {
  email: string;
  /** Signed in moments ago, which deleting the account asks for. */
  recent: boolean;
}
