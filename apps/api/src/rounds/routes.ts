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
  readHistory,
  readPokedex,
  readRound,
  startRound,
} from './store.js';

const historyQuery = z.strictObject({ before: z.uuid().optional() });

/** Rounds an account can start in an hour: more than a whole family plays, and few enough to keep. */
const ROUNDS_PER_HOUR = 200;

export const roundRoutes =
  (signedIn: SignedIn) =>
  async (scope: FastifyInstance): Promise<void> => {
    const allowRound = createRateLimiter({ limit: ROUNDS_PER_HOUR, windowMs: 60 * 60 * 1000 });

    scope.post('/children/:id/rounds', async (request, reply) =>
      signedIn(request, reply, async (trx, account) => {
        const child = await findChild(trx, parse(idParams, request.params).id);
        const { skill: skillId, level } = parse(newRoundSchema, request.body);
        const skill = SKILLS.get(skillId);
        if (!skill || level > skill.levels.length) {
          throw new Refusal('invalid');
        }
        if (!allowRound(account.id)) {
          throw new Refusal('limit');
        }
        const owner = { family_id: child.family_id, child_id: child.id };
        void reply.code(201);
        return readRound(trx, await startRound(trx, owner, skill, level));
      }),
    );

    scope.get('/rounds/:id', async (request, reply) =>
      signedIn(request, reply, async (trx) => readRound(trx, parse(idParams, request.params).id)),
    );

    scope.post('/questions/:id/attempts', async (request, reply) =>
      signedIn(request, reply, async (trx): Promise<AnsweredView> => {
        const { id } = parse(idParams, request.params);
        const roundId = await answerQuestion(trx, id, parse(newAttemptSchema, request.body));
        const round = await readRound(trx, roundId);
        const question = round.questions.find((candidate) => candidate.id === id);
        const skill = SKILLS.get(round.skill);
        if (!question || !skill) {
          throw new Refusal('notFound');
        }
        void reply.code(201);
        if (!round.questions.every(({ closed }) => closed)) {
          return { question, encounter: null };
        }
        const child = await findChild(trx, round.childId);
        const owner = { family_id: child.family_id, child_id: child.id };
        return { question, encounter: await finishRound(trx, round, owner, skill) };
      }),
    );

    scope.get('/children/:id/history', async (request, reply) =>
      signedIn(request, reply, async (trx) => {
        const { id } = await findChild(trx, parse(idParams, request.params).id);
        return readHistory(trx, id, parse(historyQuery, request.query).before);
      }),
    );

    scope.get('/children/:id/pokedex', async (request, reply) =>
      signedIn(request, reply, async (trx) => {
        const { id } = await findChild(trx, parse(idParams, request.params).id);
        return { pokemon: await readPokedex(trx, id) };
      }),
    );
  };
