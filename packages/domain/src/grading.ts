import { z } from 'zod';

import { blockSchema } from './content.js';
import { equals, parseNumber, type Rational, rationalSchema } from './numbers.js';

/**
 * Answers come in kinds. Each kind has four parts: the `response` (what the app needs to draw its input), the `answer`
 * (what the child sent, as typed), the `solution` (which only the server sees until the question is over) and its
 * grading. Exercises choose a kind; they don't grade. New kinds (fraction, choice, order, match, marked words) are new
 * members of the three unions and a case in `grade`.
 */
export const responseSchema = z.discriminatedUnion('kind', [
  /** `decimals`: whether the answer may have them, so whether the keypad offers a comma. */
  z.object({ kind: z.literal('number'), decimals: z.boolean() }),
]);
export type Response = z.infer<typeof responseSchema>;

export const answerSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('number'),
    text: z
      .string()
      .max(40)
      .refine((value) => parseNumber(value) !== undefined, 'Not a number'),
  }),
]);
export type Answer = z.infer<typeof answerSchema>;

/** A wrong answer worth recognizing: where it comes from (`id`, for the history) and what to tell the child. */
const mistakeFields = { id: z.string().min(1), hint: z.string().min(1) };

export const solutionSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('number'),
    value: rationalSchema,
    mistakes: z.array(z.object({ ...mistakeFields, value: rationalSchema })),
    /** How to get there, step by step. */
    explanation: z.array(blockSchema).min(1),
  }),
]);
export type NumberMistake = Extract<Solution, { kind: 'number' }>['mistakes'][number];
export type Solution = z.infer<typeof solutionSchema>;

/** `almost`: the right value, not yet in the form asked for (a fraction left unsimplified). */
export const VERDICTS = ['correct', 'almost', 'incorrect'] as const;
export type Verdict = (typeof VERDICTS)[number];

export interface Grade {
  readonly verdict: Verdict;
  /** The recognized mistake, when the answer isn't correct and is one of those the exercise expected. */
  readonly mistake?: { readonly id: string; readonly hint: string };
}

/** Grades an answer already checked with `answerSchema`. Throws if it isn't of the solution's kind. */
export const grade = (solution: Solution, answer: Answer): Grade => {
  const value = parseNumber(answer.text);
  if (value === undefined) {
    throw new TypeError('Not a number: check answers with answerSchema before grading them');
  }
  if (equals(value, solution.value)) {
    return { verdict: 'correct' };
  }
  const mistake = solution.mistakes.find((candidate) => equals(candidate.value, value));
  return mistake
    ? { verdict: 'incorrect', mistake: { id: mistake.id, hint: mistake.hint } }
    : { verdict: 'incorrect' };
};

/** Keeps the mistakes that can be told apart: none equal to the right answer, and one per value. */
export const distinctMistakes = (
  correct: Rational,
  candidates: readonly NumberMistake[],
): NumberMistake[] =>
  candidates.filter(
    (candidate, index) =>
      !equals(candidate.value, correct) &&
      candidates.findIndex((other) => equals(other.value, candidate.value)) === index,
  );
