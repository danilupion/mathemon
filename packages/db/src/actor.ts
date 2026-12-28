import { type Kysely, sql, type Transaction } from 'kysely';

import type { DB } from './generated/db.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Runs `fn` in a transaction that acts for a signed-in account (ADR-0002 §2). The setting is local to the transaction,
 * so it never leaks to the next user of the pooled connection. Every signed-in query goes through here; row-level
 * security then decides what the account's family can see and change.
 */
export const withActor = async <T>(
  db: Kysely<DB>,
  userId: string,
  fn: (trx: Transaction<DB>) => Promise<T>,
): Promise<T> => {
  if (!UUID.test(userId)) {
    throw new Error('withActor: userId must be a UUID');
  }
  return db.transaction().execute(async (trx) => {
    await sql`select set_config('app.user_id', ${userId}, true)`.execute(trx);
    return fn(trx);
  });
};
