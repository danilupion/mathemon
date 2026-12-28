import type { FastifyInstance, LightMyRequestResponse } from 'fastify';

import { createAuthPool } from '@mathemon/db/auth-pool';
import { createDatabase } from '@mathemon/db/client';
import { randomInt, randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

import type { MailMessage } from '../src/mail/mailer.js';

import { buildApp } from '../src/app.js';
import { createAuth } from '../src/auth/auth.js';
import { createAccountMail } from '../src/mail/account-mail.js';

const envFile = fileURLToPath(new URL('../../../.env', import.meta.url));
if (existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

export const env = (name: string): string => {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is not set. Copy .env.example to .env and run \`pnpm db:up\`.`);
  }
  return value;
};

export const APP_ORIGIN = 'https://mathemon.example.test';
export const PASSWORD = 'una frase de ejemplo';

type Method = 'GET' | 'POST' | 'PUT' | 'DELETE';

export interface Browser {
  send: (
    method: Method,
    url: string,
    body?: unknown,
    headers?: Record<string, string>,
  ) => Promise<LightMyRequestResponse>;
  cookies: Map<string, string>;
}

/** A browser on the app's pages, behind the gateway, at an address of its own (documentation range, RFC 3849). */
const openBrowser = (app: FastifyInstance): Browser => {
  const cookies = new Map<string, string>();
  const group = () => randomInt(0, 0x10000).toString(16);
  const address = `2001:db8:${group()}:${group()}::1`;
  return {
    cookies,
    send: async (method, url, body, headers = {}) => {
      const response = await app.inject({
        method,
        url,
        headers: {
          origin: APP_ORIGIN,
          'x-forwarded-for': address,
          cookie: [...cookies].map(([name, value]) => `${name}=${value}`).join('; '),
          ...(body === undefined ? {} : { 'content-type': 'application/json' }),
          ...headers,
        },
        ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
      });
      for (const { name, value, maxAge } of response.cookies) {
        if (value === '' || maxAge === 0) {
          cookies.delete(name);
        } else {
          cookies.set(name, value);
        }
      }
      return response;
    },
  };
};

/** The API as it runs, on mathemon_test with production's roles; its emails are kept in `mail`. */
export const createHarness = () => {
  const authPool = createAuthPool({ connectionString: env('TEST_AUTH_DATABASE_URL') });
  const db = createDatabase({ connectionString: env('TEST_APP_DATABASE_URL'), maxConnections: 4 });
  const superuser = new pg.Pool({ connectionString: env('TEST_SUPERUSER_DATABASE_URL'), max: 1 });
  const mail: MailMessage[] = [];
  const app = buildApp({
    appOrigin: APP_ORIGIN,
    db,
    auth: createAuth({
      pool: authPool,
      secret: 'a-test-secret-of-at-least-thirty-two-characters',
      appOrigin: APP_ORIGIN,
      mail: createAccountMail(
        {
          send: async (message) => {
            mail.push(message);
          },
        },
        APP_ORIGIN,
      ),
      onMailError: (error) => {
        throw error;
      },
    }),
  });

  const emails: string[] = [];
  const newEmail = (): string => {
    const email = `familia-${randomUUID()}@example.test`;
    emails.push(email);
    return email;
  };
  const mailTo = (email: string): MailMessage[] => mail.filter(({ to }) => to === email);
  /** The token in the last link sent to an address. */
  const tokenFor = (email: string): string => {
    const token = /#token=(\S+)/.exec(mailTo(email).at(-1)?.text ?? '')?.[1];
    if (!token) {
      throw new Error('No link was sent');
    }
    return decodeURIComponent(token);
  };

  /** A browser signed in to a new account, made through the app's own steps. */
  const family = async (): Promise<Browser & { email: string }> => {
    const browser = openBrowser(app);
    const email = newEmail();
    await browser.send('POST', '/api/auth/sign-up/email', { email, password: PASSWORD });
    const verified = await browser.send('POST', '/api/auth/verify-email', {
      token: tokenFor(email),
    });
    if (verified.statusCode !== 200) {
      throw new Error(`Verifying answered ${verified.statusCode}: ${verified.body}`);
    }
    return { ...browser, email };
  };

  return {
    mailTo,
    tokenFor,
    newEmail,
    family,
    browser: () => openBrowser(app),
    query: async <T extends pg.QueryResultRow>(text: string, values: unknown[] = []) =>
      (await superuser.query<T>(text, values)).rows,
    close: async () => {
      await authPool.query('DELETE FROM users WHERE email = ANY ($1)', [emails]);
      await app.close();
      await Promise.all([db.destroy(), authPool.end(), superuser.end()]);
    },
  };
};

export const addChild = async (
  browser: Browser,
  nickname = 'Peque',
  schoolYear = 3,
): Promise<string> =>
  (await browser.send('POST', '/api/children', { nickname, schoolYear })).json<{ id: string }>().id;
