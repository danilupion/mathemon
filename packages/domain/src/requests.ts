import { z } from 'zod';

import { MOVES } from './battle.js';
import { answerSchema } from './grading.js';
import { CORRECTIONS, MAX_TRIES } from './round.js';
import { FIRST_YEAR, LAST_YEAR, SKILL_CHOICES } from './skills.js';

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

/** When a child's rounds are corrected, from the next one on. */
export const correctionSchema = z.strictObject({ correction: z.enum(CORRECTIONS) });

/** How many tries a child has at each question, from the next round on. */
export const triesSchema = z.strictObject({ tries: z.int().min(1).max(MAX_TRIES) });

/** Whether a child's battles are against the clock, from the next question on. */
export const battleClockSchema = z.strictObject({ battleClock: z.boolean() });

/** What a family says of a skill; null to say nothing. */
export const skillChoiceSchema = z.strictObject({ choice: z.enum(SKILL_CHOICES).nullable() });

/** The longest an answer is said to take: a page can stay open for days, as when its round is done on paper. */
export const MAX_DURATION_MS = 24 * 60 * 60 * 1000;

export const newAttemptSchema = z.strictObject({
  answer: answerSchema,
  /** Since the question was shown, as the app counted it. */
  durationMs: z.int().min(0).max(MAX_DURATION_MS),
});

/** A battle about a skill, with one of the Pokémon the child has caught. */
export const newBattleSchema = z.strictObject({
  skill: z.string().min(1).max(60),
  fighter: z.int().min(1).max(9999),
});

export const moveSchema = z.strictObject({ move: z.enum(MOVES) });

/** An answer in a battle, to the question it names. */
export const battleAnswerSchema = newAttemptSchema.extend({ question: z.uuid() });

/** Whether to throw a Poké Ball at the one that was beaten, or keep it. */
export const ballSchema = z.strictObject({ throw: z.boolean() });

const pin = z.string().regex(/^\d{4,8}$/);

/** The PIN that opens the adults' pages, when it's given and when it's set; null takes it away. */
export const unlockSchema = z.strictObject({ pin });
export const newPinSchema = z.strictObject({ pin: pin.nullable() });

/**
 * Why someone goes to Google: to get in, with an account made the first time, or to show that they're still who has it,
 * to delete it or because they forgot the PIN.
 */
export const signInSchema = z.strictObject({
  reason: z.enum(['signIn', 'deleteAccount', 'forgotPin']),
  /** The round to go back to once they're in, which is where the code of a printed one leads. */
  round: z.uuid().optional(),
});
export type SignInReason = z.infer<typeof signInSchema>['reason'];
