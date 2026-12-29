import type { Verdict } from './grading.js';
import type { Skill } from './skills.js';

/**
 * The hits each side takes before it's beaten. With these, a battle asks about nine questions, a child who gets nine in
 * ten right nearly always wins it, and one who gets seven, three times in four.
 */
export const LIVES = { child: 3, rival: 5 };

/**
 * What a question of a battle is for. `attack` hits once if it's right; `strong` asks something harder and hits twice,
 * once in each battle; `defend` dodges the rival's attack, which hits otherwise.
 */
export const MOVES = ['attack', 'strong', 'defend'] as const;
export type Move = (typeof MOVES)[number];

/** How a turn went. `late` is as good as wrong, whatever was answered. */
export type Outcome = 'right' | 'wrong' | 'late';

export interface Turn {
  readonly move: Move;
  readonly outcome: Outcome;
}

export interface BattleState {
  /** What's left to each side. */
  readonly child: number;
  readonly rival: number;
  /** What the child can do next: none once it's over. */
  readonly moves: readonly Move[];
  readonly winner: 'child' | 'rival' | undefined;
}

const HITS: Readonly<Record<Move, number>> = { attack: 1, strong: 2, defend: 1 };

/** Where a battle is after its turns so far. The child goes first, and then each side in turn. */
export const battleAfter = (turns: readonly Turn[]): BattleState => {
  const hits = (isHit: (turn: Turn) => boolean): number =>
    turns.filter(isHit).reduce((total, { move }) => total + HITS[move], 0);
  const child = LIVES.child - hits(({ move, outcome }) => move === 'defend' && outcome !== 'right');
  const rival = LIVES.rival - hits(({ move, outcome }) => move !== 'defend' && outcome === 'right');
  const winner = rival <= 0 ? 'child' : child <= 0 ? 'rival' : undefined;
  const next = (): readonly Move[] => {
    if (winner !== undefined) {
      return [];
    }
    if (turns.length % 2 === 1) {
      return ['defend'];
    }
    return turns.some(({ move }) => move === 'strong') ? ['attack'] : ['attack', 'strong'];
  };
  return { child: Math.max(0, child), rival: Math.max(0, rival), moves: next(), winner };
};

/** The level a move asks at: a strong one, the next to the child's own, if there is one. */
export const levelFor = (move: Move, skill: Skill, own: number): number =>
  move === 'strong' ? Math.min(own + 1, skill.levels.length) : own;

/** The time for a question of a level, in seconds, between those of its skill's first and last. */
export const secondsFor = ({ seconds: [first, last], levels }: Skill, level: number): number => {
  const part = levels.length > 1 ? (level - 1) / (levels.length - 1) : 0;
  return Math.round((first + (last - first) * part) / 5) * 5;
};

/** How long after its time an answer still counts: it was on its way. */
export const GRACE_MS = 2000;

/** Whether so long after being asked is too late. Without a clock, it never is. */
export const isLate = (elapsedMs: number, seconds: number | null): boolean =>
  seconds !== null && elapsedMs > seconds * 1000 + GRACE_MS;

/** How a turn went, or undefined while it can still be answered. */
export const outcomeOf = ({
  verdict,
  elapsedMs,
  seconds,
}: {
  /** Of its answer, if there is one. */
  verdict: Verdict | undefined;
  /** From when it was asked to its answer or, without one, to now. */
  elapsedMs: number;
  seconds: number | null;
}): Outcome | undefined => {
  if (isLate(elapsedMs, seconds)) {
    return 'late';
  }
  return verdict && (verdict === 'correct' ? 'right' : 'wrong');
};
