import type { FastifyInstance } from 'fastify';

import { SKILLS } from '@mathemon/domain/catalogue/index';
import { skillChoiceSchema } from '@mathemon/domain/requests';
import { z } from 'zod';

import type { SignedIn } from '../signed-in.js';

import { findChild, idParams } from '../children/routes.js';
import { parse, Refusal } from '../refusal.js';
import { readProgress, readSkills } from './store.js';

const skillParams = idParams.extend({ skill: z.string().min(1).max(60) });

/** Where a child is in each skill, how they're doing, and what their family wants first. */
export const progressRoutes =
  (signedIn: SignedIn, asAdult: SignedIn) =>
  async (scope: FastifyInstance): Promise<void> => {
    scope.get('/children/:id/skills', async (request, reply) =>
      signedIn(request, reply, async (trx) => ({
        skills: await readSkills(
          trx,
          await findChild(trx, parse(idParams, request.params).id),
          new Date(),
        ),
      })),
    );

    scope.get('/children/:id/progress', async (request, reply) =>
      signedIn(request, reply, async (trx) =>
        readProgress(trx, await findChild(trx, parse(idParams, request.params).id)),
      ),
    );

    scope.put('/children/:id/skills/:skill', async (request, reply) =>
      asAdult(request, reply, async (trx) => {
        const { id, skill } = parse(skillParams, request.params);
        const { choice } = parse(skillChoiceSchema, request.body);
        const child = await findChild(trx, id);
        if (!SKILLS.has(skill)) {
          throw new Refusal('invalid');
        }
        await (choice === null
          ? trx
              .deleteFrom('app.skill_choices')
              .where('child_id', '=', id)
              .where('skill', '=', skill)
              .execute()
          : trx
              .insertInto('app.skill_choices')
              .values({ family_id: child.family_id, child_id: id, skill, choice })
              .onConflict((conflict) =>
                conflict.columns(['family_id', 'child_id', 'skill']).doUpdateSet({ choice }),
              )
              .execute());
        return { ok: true };
      }),
    );
  };
