import pg from 'pg';

/** No page waits this long for an answer: a query that takes more is stopped, and leaves its connection to others. */
const LONGEST_QUERY_MS = 15_000;

/**
 * A pool that outlives a lost connection: when an idle one dies (Postgres restarted, the network dropped it), pg emits
 * `error` on the pool, and with no listener Node would exit. Only the SQLSTATE is logged, never the message, which can
 * carry data.
 */
export const createPool = (config: pg.PoolConfig): pg.Pool => {
  const pool = new pg.Pool({ statement_timeout: LONGEST_QUERY_MS, ...config });
  pool.on('error', (error: Error & { code?: unknown }) => {
    const code = typeof error.code === 'string' ? error.code : 'no SQLSTATE';
    console.warn(`A database connection was lost (${code}); the pool opens another when needed`);
  });
  return pool;
};
