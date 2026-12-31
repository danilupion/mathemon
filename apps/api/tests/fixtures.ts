import type { SignInReason } from '@mathemon/domain/requests';
import type { FastifyInstance, LightMyRequestResponse } from 'fastify';

import { createAuthPool } from '@mathemon/db/auth-pool';
import { createDatabase } from '@mathemon/db/client';
import { randomInt, randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { vi } from 'vitest';

import { createStandInGoogle, type Person } from '../dev/stand-in-google.js';
import { buildApp } from '../src/app.js';
import { createAuth } from '../src/auth/auth.js';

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

/** The API as it runs, on mathemon_test with production's roles; a stand-in for Google says who comes. */
export const createHarness = () => {
  const authPool = createAuthPool({ connectionString: env('TEST_AUTH_DATABASE_URL') });
  const db = createDatabase({ connectionString: env('TEST_APP_DATABASE_URL'), maxConnections: 4 });
  const superuser = new pg.Pool({ connectionString: env('TEST_SUPERUSER_DATABASE_URL'), max: 1 });
  const google = createStandInGoogle();
  vi.stubGlobal('fetch', google.answering(fetch));
  const secret = 'a-test-secret-of-at-least-thirty-two-characters';
  const app = buildApp({
    appOrigin: APP_ORIGIN,
    db,
    secret,
    auth: createAuth({
      pool: authPool,
      secret,
      appOrigin: APP_ORIGIN,
      google: { clientId: 'a-client', clientSecret: 'its-secret' },
    }),
  });

  const emails: string[] = [];
  const newEmail = (): string => {
    const email = `familia-${randomUUID()}@example.test`;
    emails.push(email);
    return email;
  };
  /** Asks to go to Google, which answers where. */
  const toGoogle = async (browser: Browser, reason: SignInReason, round?: string): Promise<URL> => {
    const response = await browser.send('POST', '/api/auth/google', { reason, round });
    if (response.statusCode !== 200) {
      throw new Error(`Going to Google answered ${response.statusCode}: ${response.body}`);
    }
    return new URL(response.json<{ url: string }>().url);
  };
  /** Comes back from it, to the address it gives: where the API sends the browser next. */
  const back = async (browser: Browser, address: string): Promise<string | undefined> => {
    const { pathname, search } = new URL(address);
    // Another site's page sent it there, so there's no `Origin`.
    const response = await browser.send('GET', `${pathname}${search}`, undefined, { origin: '' });
    return response.headers.location;
  };
  /** The whole way, as a person at Google: where it ends. */
  const goThrough = async (
    browser: Browser,
    person: Person,
    reason: SignInReason = 'signIn',
  ): Promise<string | undefined> =>
    back(browser, google.approve(await toGoogle(browser, reason), person));

  /** A browser signed in to a new account, made through the app's own steps. */
  const family = async (): Promise<Browser & { email: string }> => {
    const browser = openBrowser(app);
    const email = newEmail();
    const location = await goThrough(browser, { email });
    if (location !== '/') {
      throw new Error(`Signing in ended at ${location}`);
    }
    return { ...browser, email };
  };

  return {
    google,
    toGoogle,
    back,
    goThrough,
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

/** A child whose rounds are corrected question by question, with two tries at each unless told otherwise. */
export const addChildCorrectedAsTheyGo = async (
  browser: Browser,
  nickname = 'Peque',
  schoolYear = 3,
  tries = 2,
): Promise<string> => {
  const child = await addChild(browser, nickname, schoolYear);
  await browser.send('PUT', `/api/children/${child}/correction`, { correction: 'each' });
  await browser.send('PUT', `/api/children/${child}/tries`, { tries });
  return child;
};
