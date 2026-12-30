import type { FamilyView } from '@mathemon/domain/views';
import type { FastifyInstance } from 'fastify';

import { newPinSchema, unlockSchema } from '@mathemon/domain/requests';

import type { SignedIn } from '../signed-in.js';

import { ownFamily } from '../children/routes.js';
import { createRateLimiter } from '../rate-limit.js';
import { parse, Refusal } from '../refusal.js';
import { type Adults, readPin } from './adult.js';
import { hashPin, isPin } from './pin.js';

/** The PINs an account can try: at this pace, going through all those of four digits takes three weeks. */
const TRIES = { limit: 10, windowMs: 30 * 60 * 1000 };

/** The adults' pages: whether they're open, and the PIN that opens them. */
export const familyRoutes =
  (signedIn: SignedIn, adults: Adults) =>
  async (scope: FastifyInstance): Promise<void> => {
    const allowTry = createRateLimiter(TRIES);

    scope.get('/family', async (request, reply) =>
      signedIn(request, reply, async (trx, account): Promise<FamilyView> => {
        const pin = await readPin(trx);
        return { hasPin: pin !== null, isOpen: adults.isOpen(request, account.id, pin) };
      }),
    );

    scope.post('/family/open', async (request, reply) =>
      signedIn(request, reply, async (trx, account) => {
        const { pin } = parse(unlockSchema, request.body);
        const kept = await readPin(trx);
        if (kept !== null) {
          if (!allowTry(account.id)) {
            throw new Refusal('limit');
          }
          if (!(await isPin(pin, kept))) {
            throw new Refusal('wrongPin');
          }
          adults.open(reply, account.id, kept);
        }
        return { ok: true };
      }),
    );

    scope.post('/family/close', async (request, reply) =>
      signedIn(request, reply, async () => {
        adults.close(reply);
        return { ok: true };
      }),
    );

    /** Sets a PIN, or takes it away. Whoever forgot it signs in again, which is what `recent` says. */
    scope.put('/family/pin', async (request, reply) =>
      signedIn(request, reply, async (trx, account) => {
        const { pin } = parse(newPinSchema, request.body);
        if (!account.recent && !adults.isOpen(request, account.id, await readPin(trx))) {
          throw new Refusal('locked');
        }
        const id = await ownFamily(trx);
        const kept = pin === null ? null : await hashPin(pin);
        await trx.updateTable('app.families').set({ pin: kept }).where('id', '=', id).execute();
        if (kept === null) {
          adults.close(reply);
        } else {
          adults.open(reply, account.id, kept);
        }
        return { ok: true };
      }),
    );
  };
