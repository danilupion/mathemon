import type { BattleView } from '@mathemon/domain/views';
import type { FastifyInstance } from 'fastify';

import { SKILLS } from '@mathemon/domain/catalogue/index';
import {
  ballSchema,
  battleAnswerSchema,
  moveSchema,
  newBattleSchema,
} from '@mathemon/domain/requests';

import type { SignedIn } from '../signed-in.js';

import { findChild, idParams } from '../children/routes.js';
import { createRateLimiter } from '../rate-limit.js';
import { parse, Refusal } from '../refusal.js';
import {
  answerTurn,
  flee,
  readBattle,
  readBattles,
  settle,
  startBattle,
  takeTurn,
  useBall,
} from './store.js';

const HOUR_MS = 60 * 60 * 1000;

/** What an account can start in an hour and in a day: more than a whole family plays, and few enough to keep. */
const BATTLES_PER_HOUR = 200;
const TURNS_PER_HOUR = 3000;
const TURNS_PER_DAY = 10_000;

/** Battles against the game. The server asks, times and grades; the browser only says what the child does. */
export const battleRoutes =
  (signedIn: SignedIn) =>
  async (scope: FastifyInstance): Promise<void> => {
    const allowBattle = createRateLimiter({ limit: BATTLES_PER_HOUR, windowMs: HOUR_MS });
    const allowTurn = createRateLimiter({ limit: TURNS_PER_HOUR, windowMs: HOUR_MS });
    const allowTurnToday = createRateLimiter({ limit: TURNS_PER_DAY, windowMs: 24 * HOUR_MS });

    scope.get('/children/:id/battles', async (request, reply) =>
      signedIn(request, reply, async (trx) =>
        readBattles(trx, (await findChild(trx, parse(idParams, request.params).id)).id),
      ),
    );

    scope.post('/children/:id/battles', async (request, reply) =>
      signedIn(request, reply, async (trx, account): Promise<BattleView> => {
        const { family_id, id, school_year } = await findChild(
          trx,
          parse(idParams, request.params).id,
        );
        const { skill: skillId, fighter } = parse(newBattleSchema, request.body);
        const skill = SKILLS.get(skillId);
        if (!skill) {
          throw new Refusal('invalid');
        }
        if (!allowBattle(account.id)) {
          throw new Refusal('limit');
        }
        void reply.code(201);
        const owner = { family_id, child_id: id, school_year };
        return readBattle(trx, await startBattle(trx, owner, skill, fighter));
      }),
    );

    /** Where a battle is. The time of its last turn may have run out, and decided it, with nobody looking. */
    scope.get('/battles/:id', async (request, reply) =>
      signedIn(request, reply, async (trx) => {
        const { id } = parse(idParams, request.params);
        await settle(trx, id);
        return readBattle(trx, id);
      }),
    );

    scope.post('/battles/:id/turns', async (request, reply) =>
      signedIn(request, reply, async (trx, account): Promise<BattleView> => {
        const { id } = parse(idParams, request.params);
        if (!allowTurn(account.id) || !allowTurnToday(account.id)) {
          throw new Refusal('limit');
        }
        await takeTurn(trx, id, parse(moveSchema, request.body).move);
        void reply.code(201);
        return readBattle(trx, id);
      }),
    );

    scope.post('/battles/:id/answers', async (request, reply) =>
      signedIn(request, reply, async (trx): Promise<BattleView> => {
        const { id } = parse(idParams, request.params);
        await answerTurn(trx, id, parse(battleAnswerSchema, request.body));
        void reply.code(201);
        return readBattle(trx, id);
      }),
    );

    /** The page's clock ran out. The server looks at its own, and says where the battle is. */
    scope.post('/battles/:id/late', async (request, reply) =>
      signedIn(request, reply, async (trx): Promise<BattleView> => {
        const { id } = parse(idParams, request.params);
        await settle(trx, id);
        return readBattle(trx, id);
      }),
    );

    scope.post('/battles/:id/flight', async (request, reply) =>
      signedIn(request, reply, async (trx): Promise<BattleView> => {
        const { id } = parse(idParams, request.params);
        await flee(trx, id);
        return readBattle(trx, id);
      }),
    );

    scope.post('/battles/:id/ball', async (request, reply) =>
      signedIn(request, reply, async (trx): Promise<BattleView> => {
        const { id } = parse(idParams, request.params);
        const { opened } = await useBall(trx, id, parse(ballSchema, request.body).throw);
        const battle = await readBattle(trx, id);
        return opened && battle.end ? { ...battle, end: { ...battle.end, opened } } : battle;
      }),
    );
  };
