import type { DB } from '@mathemon/db/generated/db';
import type { Transaction } from 'kysely';

import { type Balls, ballsFrom } from '@mathemon/domain/balls';

/** The Poké Balls a child has: made in their rounds, and thrown in their battles. */
export const ballsOf = async (trx: Transaction<DB>, child: string): Promise<Balls> => {
  const { earned, thrown } = await trx
    .selectFrom('app.encounters as e')
    .leftJoin('app.battles as b', 'b.round_id', 'e.round_id')
    .select((eb) => [
      eb.fn.countAll<string>().filterWhere('e.part', '=', true).as('earned'),
      eb.fn.count<string>('b.round_id').filterWhere('e.caught', '=', true).as('thrown'),
    ])
    .where('e.child_id', '=', child)
    .executeTakeFirstOrThrow();
  return ballsFrom({ earned: Number(earned), thrown: Number(thrown) });
};
