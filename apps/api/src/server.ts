import { createAuthPool } from '@mathemon/db/auth-pool';
import { createDatabase } from '@mathemon/db/client';
import { sql } from 'kysely';

import { buildApp } from './app.js';
import { createAuth } from './auth/auth.js';
import { forgetExpired } from './auth/forget.js';
import { loadConfig } from './config.js';
import { createAccountMail } from './mail/account-mail.js';
import { createMailer } from './mail/mailer.js';

const config = loadConfig(process.env);

const authPool = createAuthPool({
  connectionString: config.authDatabaseUrl,
  applicationName: 'mathemon-api-auth',
});
const db = createDatabase({
  connectionString: config.appDatabaseUrl,
  applicationName: 'mathemon-api',
});

// With another login (the owner's, say) row-level security wouldn't apply, so the server won't start with one.
const WHO = 'SELECT session_user AS login';
const [signIn, app] = await Promise.all([
  authPool.query<{ login: string }>(WHO),
  sql.raw<{ login: string }>(WHO).execute(db),
]);
if (signIn.rows[0]?.login !== 'mathemon_auth' || app.rows[0]?.login !== 'mathemon_app') {
  throw new Error(
    'AUTH_DATABASE_URL must log in as mathemon_auth, and APP_DATABASE_URL as mathemon_app',
  );
}

const server = buildApp({
  logger: { level: config.logLevel },
  appOrigin: config.appOrigin,
  db,
  auth: createAuth({
    pool: authPool,
    secret: config.authSecret,
    appOrigin: config.appOrigin,
    mail: createAccountMail(createMailer(config.mail), config.appOrigin),
    // Its code only: a mail server's message can quote the address.
    onMailError: (error) => {
      const { code } = (error ?? {}) as { code?: unknown };
      server.log.error({ code }, 'An email could not be sent');
    },
  }),
});

const FORGET_EVERY_MS = 60 * 60 * 1000;
const forget = async (): Promise<void> => {
  try {
    await forgetExpired(authPool);
  } catch (error) {
    const { code } = (error ?? {}) as { code?: unknown };
    server.log.error({ code }, 'Expired sessions could not be deleted');
  }
};
const forgetting = setInterval(() => void forget(), FORGET_EVERY_MS);

const shutdown = async (): Promise<void> => {
  clearInterval(forgetting);
  await server.close();
  await Promise.all([db.destroy(), authPool.end()]);
};
process.once('SIGTERM', () => void shutdown());
process.once('SIGINT', () => void shutdown());

await server.listen({ host: config.host, port: config.port });
await forget();
