import type { Balls } from './balls.js';
import type { Move, Outcome } from './battle.js';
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
  /** Whether their battles are against the clock. */
  readonly battleClock: boolean;
}

/** Where a child is in a skill. */
export interface SkillStateView {
  readonly skill: string;
  readonly level: number;
  /** It was practised, and so long ago that it's worth going back to. */
  readonly due: boolean;
  /** The levels that have nothing new to give them, but for one round when it's `due`. */
  readonly mastered: readonly number[];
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

/** A region that has just opened, and the three to choose from there. */
export interface OpenedView {
  readonly name: string;
  readonly starters: readonly number[];
}

/** The Pokémon a round led to. */
export interface EncounterView {
  readonly species: number;
  readonly name: string;
  readonly caught: boolean;
  /** By catching it just now. */
  readonly opened?: OpenedView;
  /** The level of the skill that the round has just raised the child to. */
  readonly levelUp?: number;
  /** After the round, its level has nothing new to give the child: no Pokémon they don't have, no Poké Balls. */
  readonly mastered?: true;
  /** The Poké Balls the child has after the round, whether it has given them a part of one, and what that takes. */
  readonly balls?: Balls & { readonly earned: boolean; readonly needed: number };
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
  /** Null when it was a round of practice. */
  readonly battle: { readonly won: boolean } | null;
}

/** One of the two in a battle, and the hits it can still take. */
export interface FighterView {
  readonly species: number;
  readonly name: string;
  readonly lives: number;
  /** What its attack is called. */
  readonly attack: string;
}

/** A turn that's over, with its question's solution. */
export interface TurnView {
  readonly move: Move;
  readonly outcome: Outcome;
  readonly question: QuestionView;
}

export interface BattleEndView {
  readonly won: boolean;
  /** `waiting` when it was beaten and there's a ball to throw: the child says whether to. */
  readonly rival: 'waiting' | 'caught' | 'gone';
  /** They don't have it yet. */
  readonly isNew: boolean;
  readonly turns: readonly TurnView[];
  /** By catching it just now. */
  readonly opened?: OpenedView;
}

export interface BattleView {
  readonly id: string;
  readonly childId: string;
  readonly skill: string;
  readonly level: number;
  readonly child: FighterView & { readonly strong: string };
  readonly rival: FighterView;
  /** What the child can do now: nothing while there's a question to answer, or once it's over. */
  readonly moves: readonly Move[];
  /** The one to answer now, with the time there was for it and what's left; without a clock, null. */
  readonly question:
    | (QuestionView & {
        readonly move: Move;
        readonly clock: { readonly totalMs: number; readonly leftMs: number } | null;
      })
    | null;
  /** How the last turn went. */
  readonly last: TurnView | null;
  readonly end: BattleEndView | null;
  readonly balls: Balls;
}

/** What a child needs to know before a battle. */
export interface BattlesView {
  readonly balls: Balls;
  /** The one they left half way. */
  readonly current: string | null;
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
  /** Signed in moments ago, which deleting the account asks for, and changing a PIN that was forgotten. */
  recent: boolean;
}

/** The adults' pages. */
export interface FamilyView {
  hasPin: boolean;
  /** There's no PIN, or it was given in this browser moments ago. */
  isOpen: boolean;
}
