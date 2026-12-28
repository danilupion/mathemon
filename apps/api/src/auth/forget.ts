import type { AuthPool } from '@mathemon/db/auth-pool';

const HOUR_MS = 60 * 60 * 1000;

/**
 * Deletes what sign-in no longer needs, which Better Auth leaves behind: sessions that are over, with the address
 * and browser they came from; sign-ins nobody finished; and the counts of attempts, kept per address. It's what the
 * privacy page promises.
 */
export const forgetExpired = async (pool: AuthPool): Promise<void> => {
  await pool.query('DELETE FROM sessions WHERE expires_at < now()');
  await pool.query('DELETE FROM verifications WHERE expires_at < now()');
  // Every window is an hour at most (auth.ts), and the privacy page says a day.
  await pool.query('DELETE FROM rate_limits WHERE last_request < $1', [Date.now() - 12 * HOUR_MS]);
};
