import type { z } from 'zod';

import type { Block } from './content.js';
import type { Response, Solution } from './grading.js';

import { type Rng, seededRng } from './random.js';

/** What an exercise generates. */
export interface Question {
  /** What makes it the same question as another, so a round doesn't ask it twice. */
  readonly key: string;
  readonly prompt: readonly Block[];
  readonly response: Response;
  readonly solution: Solution;
}

/** A question and where it came from: enough to keep it, and to generate it again. */
export interface AskedQuestion extends Question {
  readonly exercise: string;
  readonly version: number;
  readonly seed: string;
}

/** An exercise with its parameters chosen, as the catalogue's levels list them. */
export interface ConfiguredExercise {
  readonly exercise: string;
  readonly ask: (seed: string) => AskedQuestion;
}

export interface ExerciseDefinition<Params> {
  /** Kept in every child's history: never reused for something else. */
  readonly id: string;
  /** Goes up whenever the same parameters and seed stop giving the same question. */
  readonly version: number;
  readonly params: z.ZodType<Params>;
  readonly generate: (params: Params, rng: Rng) => Question;
}

/**
 * Defines a kind of exercise. The result takes parameters, checks them there and then (so a wrong level fails when the
 * catalogue loads, not when a child reaches it), and gives something that asks questions.
 */
export const defineExercise =
  <Params>({ id, version, params: schema, generate }: ExerciseDefinition<Params>) =>
  (params: Params): ConfiguredExercise => {
    const checked = schema.parse(params);
    return {
      exercise: id,
      ask: (seed) => ({
        exercise: id,
        version,
        seed,
        ...generate(checked, seededRng(seed)),
      }),
    };
  };
