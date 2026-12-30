import type { Database } from '@mathemon/db/client';
import type { DB } from '@mathemon/db/generated/db';
import type { FastifyReply, FastifyRequest } from 'fastify';
import type { Transaction } from 'kysely';

import { withActor } from '@mathemon/db/actor';

import type { Account, Auth } from './auth/auth.js';

import { cookieHeaders } from './auth/routes.js';
import { createRateLimiter } from './rate-limit.js';

export type SignedIn = <T>(
  request: FastifyRequest,
  reply: FastifyReply,
  run: (trx: Transaction<DB>, account: Account) => Promise<T>,
) => Promise<T | FastifyReply>;

/** What an account can ask for in a minute: far more than a family on several tablets, and little for a script. */
const REQUESTS_PER_MINUTE = 600;

/**
 * Runs `run` for the signed-in account, in one transaction as them, so the database decides what they reach
 * (ADR-0002 §2). Anything but a GET must come from one of the app's own pages, which every browser says in `Origin`.
 */
export const createSignedIn = ({
  db,
  auth,
  appOrigin,
}: {
  db: Database;
  auth: Auth;
  appOrigin: string;
}): SignedIn => {
  const allow = createRateLimiter({ limit: REQUESTS_PER_MINUTE, windowMs: 60_000 });
  return async (request, reply, run) => {
    const writes = request.method !== 'GET';
    if (writes && request.headers.origin !== appOrigin) {
      return reply.code(403).send({ error: 'forbidden' });
    }
    // Reads come from the app's server, which can't hand the browser a new cookie; writes come from the browser.
    const { account, cookies } = await auth.accountOf(cookieHeaders(request), { extend: writes });
    if (cookies.length > 0) {
      void reply.header('set-cookie', cookies);
    }
    if (!account) {
      return reply.code(401).send({ error: 'signIn' });
    }
    if (!allow(account.id)) {
      return reply.code(429).send({ error: 'limit' });
    }
    return withActor(db, account.id, async (trx) => run(trx, account));
  };
};
