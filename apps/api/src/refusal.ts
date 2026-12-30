import type { z } from 'zod';

/** What a refused request is told; the app has a text for each. */
export type RefusalKey =
  'invalid' | 'notFound' | 'taken' | 'conflict' | 'limit' | 'locked' | 'wrongPin';

const STATUS: Readonly<Record<RefusalKey, number>> = {
  invalid: 400,
  notFound: 404,
  taken: 409,
  conflict: 409,
  limit: 429,
  // What only an adult does, without the PIN.
  locked: 403,
  wrongPin: 403,
};

/** Thrown inside a route to refuse the request and roll back whatever it wrote. */
export class Refusal extends Error {
  readonly status: number;

  constructor(readonly key: RefusalKey) {
    super(key);
    this.status = STATUS[key];
  }
}

/** Reads what a request sent; refuses it as `invalid` when it isn't what the schema says. */
export const parse = <T>(schema: z.ZodType<T>, value: unknown): T => {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new Refusal('invalid');
  }
  return result.data;
};

/** What the database refuses, by SQLSTATE, when it's something the request asked for rather than a fault. */
const DATABASE_REFUSALS: Readonly<Record<string, RefusalKey>> = {
  '23505': 'taken', // unique_violation: a nickname already used in the family
  '23001': 'conflict', // restrict_violation: an answer after the question or the round is over
};

/** The refusal an error stands for, or undefined when it's a fault. */
export const refusalOf = (error: unknown): Refusal | undefined => {
  if (error instanceof Refusal) {
    return error;
  }
  const { code } = (error ?? {}) as { code?: unknown };
  const key = typeof code === 'string' ? DATABASE_REFUSALS[code] : undefined;
  return key && new Refusal(key);
};
