import type { DB } from '@mathemon/db/generated/db';
import type { FastifyReply, FastifyRequest } from 'fastify';
import type { Transaction } from 'kysely';

import type { SignedIn } from '../signed-in.js';

import { COOKIE_PREFIX } from '../auth/auth.js';
import { Refusal } from '../refusal.js';
import { createPass, isPass, OPEN_SECONDS } from './pin.js';

const COOKIE = `${COOKIE_PREFIX}.adult`;

const passIn = (request: FastifyRequest): string =>
  request.headers.cookie
    ?.split('; ')
    .find((cookie) => cookie.startsWith(`${COOKIE}=`))
    ?.slice(COOKIE.length + 1) ?? '';

const setCookie = (reply: FastifyReply, value: string, seconds: number): void => {
  void reply.header(
    'set-cookie',
    `${COOKIE}=${value}; Max-Age=${seconds}; Path=/; Secure; HttpOnly; SameSite=Lax`,
  );
};

/** The family's PIN as it's kept, or null when it has none. */
export const readPin = async (trx: Transaction<DB>): Promise<string | null> =>
  (await trx.selectFrom('app.families').select('pin').executeTakeFirst())?.pin ?? null;

/** What opens and closes the adults' pages, in the browser that gave the PIN and no other. */
export const createAdults = (secret: string) => {
  const isOpen = (request: FastifyRequest, account: string, pin: string | null): boolean =>
    pin === null || isPass(secret, { account, pin }, passIn(request));
  return {
    isOpen,
    open: (reply: FastifyReply, account: string, pin: string): void =>
      setCookie(reply, createPass(secret, { account, pin }), OPEN_SECONDS),
    close: (reply: FastifyReply): void => setCookie(reply, '', 0),
    /** As `signedIn`, for what only an adult does: refused while the family has a PIN and it hasn't been given. */
    only:
      (signedIn: SignedIn): SignedIn =>
      async (request, reply, run) =>
        signedIn(request, reply, async (trx, account) => {
          if (!isOpen(request, account.id, await readPin(trx))) {
            throw new Refusal('locked');
          }
          return run(trx, account);
        }),
  };
};
export type Adults = ReturnType<typeof createAdults>;
