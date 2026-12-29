import type { AskedQuestion } from './exercise.js';
import type { Skill } from './skills.js';

import { TIMES_TABLES } from './catalogue/operations.js';
import { createRound } from './round.js';

/** What there is to learn without being asked anything: nothing of it is kept, nor leads to a Pokémon. */

/** The times tables there are to read, 1 included, which is never asked. */
export const TABLES: readonly number[] = Array.from({ length: 10 }, (_, index) => index + 1);

/** The level of `times-tables` that asks one table, if there is one. */
export const levelOfTable = (table: number): number | undefined => {
  const index = TIMES_TABLES.indexOf(table);
  return index === -1 ? undefined : index + 1;
};

/** One of a level's exercises, to be shown solved. The same number is always the same one. */
export const exampleOf = (skill: Skill, level: number, number: number): AskedQuestion => {
  const [example] = createRound({ skill, level, size: 1, seed: `example/${number}` });
  if (!example) {
    throw new RangeError(`${skill.id} has no examples`);
  }
  return example;
};
