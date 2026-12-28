import type { AuthPool } from '@mathemon/db/auth-pool';

const HOUR_MS = 60 * 60 * 1000;

/** A sign-up nobody confirmed may be someone else's address, mistyped or not: it isn't kept. */
const DAYS_TO_VERIFY = 30;

/**
 * Deletes what sign-in no longer needs, which Better Auth leaves behind: sessions and links that are over, with the
 * address and browser they came from; the counts of attempts, kept per address; and accounts that were never verified.
 * It's what the privacy page promises.
 */
export const forgetExpired = async (pool: AuthPool): Promise<void> => {
  await pool.query('DELETE FROM sessions WHERE expires_at < now()');
  await pool.query('DELETE FROM verifications WHERE expires_at < now()');
  // Every window is an hour at most (auth.ts), and the privacy page says a day.
  await pool.query('DELETE FROM rate_limits WHERE last_request < $1', [Date.now() - 12 * HOUR_MS]);
  await pool.query(
    'DELETE FROM users WHERE NOT email_verified AND created_at < now() - make_interval(days => $1)',
    [DAYS_TO_VERIFY],
  );
};
