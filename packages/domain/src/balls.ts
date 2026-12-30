import type { Response } from './grading.js';

/** A Poké Ball is made of its red half, its white half and its button: each finished round gives the next one. */
export const PARTS = 3;

/**
 * What to get right at first in a round for it to give a part: half of it. When the answer is picked among two or three,
 * tapping anything gets that far, and it takes eight.
 */
export const neededForAPart = (responses: readonly Response[]): number =>
  responses.some(({ kind }) => kind === 'choice') ? 8 : 5;

export interface Balls {
  /** Whole ones, to throw. */
  readonly balls: number;
  /** How many parts the one being made has. */
  readonly parts: number;
}

/** What a child has, from the parts they've ever earned and the balls they've thrown. It's stored nowhere else. */
export const ballsFrom = ({ earned, thrown }: { earned: number; thrown: number }): Balls => ({
  balls: Math.max(0, Math.floor(earned / PARTS) - thrown),
  parts: earned % PARTS,
});
