import { Kysely, PostgresDialect } from 'kysely';
import pg from 'pg';

import type { DB } from './generated/db.js';

export type Database = Kysely<DB>;

export interface DatabaseOptions {
  /** Connection string for the runtime role, mathemon_app. Never the owner. */
  connectionString: string;
  maxConnections?: number;
  applicationName?: string;
}

/**
 * A pool that outlives a lost connection: when an idle one dies (Postgres restarted, the network dropped it), pg emits
 * `error` on the pool, and with no listener Node would exit. Only the SQLSTATE is logged, never the message, which can
 * carry data.
 */
const createPool = (config: pg.PoolConfig): pg.Pool => {
  const pool = new pg.Pool(config);
  pool.on('error', (error: Error & { code?: unknown }) => {
    const code = typeof error.code === 'string' ? error.code : 'no SQLSTATE';
    console.warn(`A database connection was lost (${code}); the pool opens another when needed`);
  });
  return pool;
};

export const createDatabase = ({
  connectionString,
  maxConnections = 10,
  applicationName,
}: DatabaseOptions): Database =>
  new Kysely<DB>({
    dialect: new PostgresDialect({
      pool: createPool({
        connectionString,
        max: maxConnections,
        application_name: applicationName,
      }),
    }),
  });
