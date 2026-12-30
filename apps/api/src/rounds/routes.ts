import type { AnsweredView } from '@mathemon/domain/views';
import type { FastifyInstance } from 'fastify';

import { SKILLS } from '@mathemon/domain/catalogue/index';
import { newAttemptSchema, newRoundSchema } from '@mathemon/domain/requests';
import { z } from 'zod';

import type { SignedIn } from '../signed-in.js';

import { findChild, idParams } from '../children/routes.js';
import { createRateLimiter } from '../rate-limit.js';
import { parse, Refusal } from '../refusal.js';
import {
  answerQuestion,
  finishRound,
  forPlayer,
  readHistory,
  readRound,
  startRound,
} from './store.js';

const historyQuery = z.strictObject({ before: z.uuid().optional() });

const HOUR_MS = 60 * 60 * 1000;

/** Rounds an account can start in an hour and in a day: more than a whole family plays, and few enough to keep. */
const ROUNDS_PER_HOUR = 200;
const ROUNDS_PER_DAY = 600;

export const roundRoutes =
  (signedIn: SignedIn) =>
  async (scope: FastifyInstance): Promise<void> => {
    const allowRound = createRateLimiter({ limit: ROUNDS_PER_HOUR, windowMs: HOUR_MS });
    const allowToday = createRateLimiter({ limit: ROUNDS_PER_DAY, windowMs: 24 * HOUR_MS });

    scope.post('/children/:id/rounds', async (request, reply) =>
      signedIn(request, reply, async (trx, account) => {
        const child = await findChild(trx, parse(idParams, request.params).id);
        const { skill: skillId, level } = parse(newRoundSchema, request.body);
        const skill = SKILLS.get(skillId);
        if (!skill || level > skill.levels.length) {
          throw new Refusal('invalid');
        }
        if (!allowRound(account.id) || !allowToday(account.id)) {
          throw new Refusal('limit');
        }
        const owner = { family_id: child.family_id, child_id: child.id };
        void reply.code(201);
        const id = await startRound(trx, owner, skill, level, child);
        return forPlayer(await readRound(trx, id));
      }),
    );

    scope.get('/rounds/:id', async (request, reply) =>
      signedIn(request, reply, async (trx) =>
        forPlayer(await readRound(trx, parse(idParams, request.params).id)),
      ),
    );

    scope.post('/questions/:id/attempts', async (request, reply) =>
      signedIn(request, reply, async (trx): Promise<AnsweredView> => {
        const { id } = parse(idParams, request.params);
        const roundId = await answerQuestion(
          trx,
          'practice',
          id,
          parse(newAttemptSchema, request.body),
        );
        const round = await readRound(trx, roundId);
        const { questions } = forPlayer(round);
        const question = questions.find((candidate) => candidate.id === id);
        const skill = SKILLS.get(round.skill);
        if (!question || !skill) {
          throw new Refusal('notFound');
        }
        void reply.code(201);
        if (!round.questions.every(({ closed }) => closed)) {
          return { question, encounter: null };
        }
        const child = await findChild(trx, round.childId);
        const { family_id, school_year } = child;
        const owner = { family_id, child_id: child.id, school_year };
        const encounter = await finishRound(trx, round, owner, skill);
        return round.correction === 'end'
          ? { question, encounter, corrected: round.questions }
          : { question, encounter };
      }),
    );

    scope.get('/children/:id/history', async (request, reply) =>
      signedIn(request, reply, async (trx) => {
        const { id } = await findChild(trx, parse(idParams, request.params).id);
        return readHistory(trx, id, parse(historyQuery, request.query).before);
      }),
    );
  };
