import { z } from 'zod';

import { answerSchema } from './grading.js';
import { FIRST_YEAR, LAST_YEAR } from './skills.js';

/** What the app sends to the API: its forms and the API check it with the same schemas. */

export const MAX_NICKNAME = 30;

export const childSchema = z.strictObject({
  nickname: z.string().trim().min(1).max(MAX_NICKNAME),
  schoolYear: z.int().min(FIRST_YEAR).max(LAST_YEAR),
});
export type ChildInput = z.infer<typeof childSchema>;

export const newRoundSchema = z.strictObject({
  skill: z.string().min(1).max(60),
  level: z.int().min(1).max(100),
});

/** A Pokémon chosen: as a region's starter, or to keep the child company. */
export const speciesSchema = z.strictObject({ species: z.int().min(1).max(9999) });

const DAY_MS = 24 * 60 * 60 * 1000;

export const newAttemptSchema = z.strictObject({
  answer: answerSchema,
  /** Since the question was shown, as the app counted it. */
  durationMs: z.int().min(0).max(DAY_MS),
});

/** Why someone goes to Google: to get in, with an account made the first time, or to delete it. */
export const signInSchema = z.strictObject({
  reason: z.enum(['signIn', 'deleteAccount']),
});
export type SignInReason = z.infer<typeof signInSchema>['reason'];
