import type { DB } from '@mathemon/db/generated/db';
import type { Transaction } from 'kysely';

import { type Balls, ballsFrom, ENOUGH_FOR_A_PART } from '@mathemon/domain/balls';

import { finishedRounds } from '../progress/store.js';

/** The Poké Balls a child has: made in their rounds, and thrown in their battles. */
export const ballsOf = async (trx: Transaction<DB>, child: string): Promise<Balls> => {
  const rounds = await finishedRounds(trx, child);
  const { thrown } = await trx
    .selectFrom('app.encounters as e')
    .innerJoin('app.battles as b', 'b.round_id', 'e.round_id')
    .select((eb) => eb.fn.countAll<string>().as('thrown'))
    .where('e.child_id', '=', child)
    .where('e.caught', '=', true)
    .executeTakeFirstOrThrow();
  return ballsFrom({
    earned: rounds.filter(({ firstTry, mastered }) => !mastered && firstTry >= ENOUGH_FOR_A_PART)
      .length,
    thrown: Number(thrown),
  });
};
