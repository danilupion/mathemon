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

const DAY_MS = 24 * 60 * 60 * 1000;

export const newAttemptSchema = z.strictObject({
  answer: answerSchema,
  /** Since the question was shown, as the app counted it. */
  durationMs: z.int().min(0).max(DAY_MS),
});

/** Long enough not to be guessed; nothing else is asked of a password. */
export const MIN_PASSWORD = 10;
export const MAX_PASSWORD = 128;
