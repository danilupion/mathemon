import { createAuthPool } from '@mathemon/db/auth-pool';
import { afterAll, expect, it } from 'vitest';

import { forgetExpired } from '../src/auth/forget.js';
import { createHarness, env, PASSWORD } from './fixtures.js';

const harness = createHarness();
const pool = createAuthPool({ connectionString: env('TEST_AUTH_DATABASE_URL') });
afterAll(async () => {
  await pool.end();
  await harness.close();
});

const sessionsOf = async (email: string) =>
  harness.query(
    'SELECT s.id FROM auth.sessions s JOIN auth.users u ON u.id = s.user_id WHERE u.email = $1',
    [email],
  );
const accountsOf = async (email: string) =>
  harness.query('SELECT id FROM auth.users WHERE email = $1', [email]);

it('deletes sessions that are over, and leaves the ones in use', async () => {
  const [gone, open] = [await harness.family(), await harness.family()];
  await harness.query(
    `UPDATE auth.sessions s SET expires_at = now() - interval '1 minute'
       FROM auth.users u WHERE u.id = s.user_id AND u.email = $1`,
    [gone.email],
  );
  await forgetExpired(pool);
  expect(await sessionsOf(gone.email)).toHaveLength(0);
  expect(await accountsOf(gone.email)).toHaveLength(1);
  expect((await open.send('GET', '/api/session')).statusCode).toBe(200);
});

it('deletes accounts nobody verified in a month, and no other', async () => {
  const verified = await harness.family();
  const [old, recent] = [harness.newEmail(), harness.newEmail()];
  for (const email of [old, recent]) {
    await harness.browser().send('POST', '/api/auth/sign-up/email', { email, password: PASSWORD });
  }
  await harness.query(
    `UPDATE auth.users SET created_at = now() - interval '31 days' WHERE email = ANY ($1)`,
    [[verified.email, old]],
  );
  await forgetExpired(pool);
  expect(await accountsOf(old)).toHaveLength(0);
  expect(await accountsOf(recent)).toHaveLength(1);
  expect(await accountsOf(verified.email)).toHaveLength(1);
});

it('deletes the counts of attempts a day later', async () => {
  const count = 'INSERT INTO auth.rate_limits (key, count, last_request) VALUES ($1, 1, $2)';
  await harness.query(count, ['forget-test|old', Date.now() - 25 * 60 * 60 * 1000]);
  await harness.query(count, ['forget-test|new', Date.now()]);
  await forgetExpired(pool);
  const left = await harness.query<{ key: string }>(
    `DELETE FROM auth.rate_limits WHERE key LIKE 'forget-test|%' RETURNING key`,
  );
  expect(left).toEqual([{ key: 'forget-test|new' }]);
});
