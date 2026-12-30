import type { DB } from '@mathemon/db/generated/db';
import type { ChildView } from '@mathemon/domain/views';
import type { FastifyInstance } from 'fastify';

import {
  battleClockSchema,
  childSchema,
  correctionSchema,
  triesSchema,
} from '@mathemon/domain/requests';
import { sql, type Transaction } from 'kysely';
import { z } from 'zod';

import type { SignedIn } from '../signed-in.js';

import { parse, Refusal } from '../refusal.js';

export const idParams = z.strictObject({ id: z.uuid() });

const MAX_CHILDREN = 12;

/** The account's family, created with its first child. */
export const ownFamily = async (trx: Transaction<DB>): Promise<string> => {
  const { rows } = await sql<{ id: string }>`
    select coalesce(private.my_family(), private.create_family()) as id`.execute(trx);
  const [family] = rows;
  if (!family) {
    throw new Error('No family');
  }
  return family.id;
};

const COLUMNS = ['id', 'nickname', 'school_year', 'correction', 'tries', 'battle_clock'] as const;

/** The family's children, or one of them, each with the Pokémon that keeps them company. */
const readChildren = async (trx: Transaction<DB>, id?: string): Promise<ChildView[]> =>
  (
    await trx
      .selectFrom('app.children as c')
      .select((eb) => [
        'c.id',
        'c.nickname',
        'c.school_year',
        'c.correction',
        'c.tries',
        'c.battle_clock',
        'c.companion as chosen',
        eb
          .selectFrom('app.encounters as e')
          .select('e.species')
          .whereRef('e.family_id', '=', 'c.family_id')
          .whereRef('e.child_id', '=', 'c.id')
          .where('e.caught', '=', true)
          .orderBy('e.met_at', 'desc')
          .limit(1)
          .as('last_caught'),
      ])
      .$if(id !== undefined, (query) => query.where('c.id', '=', id ?? ''))
      .orderBy('c.id')
      .execute()
  ).map((row) => ({
    id: row.id,
    nickname: row.nickname,
    schoolYear: row.school_year,
    companion: row.chosen ?? row.last_caught,
    correction: row.correction,
    tries: row.tries,
    battleClock: row.battle_clock,
  }));

const readChild = async (trx: Transaction<DB>, id: string): Promise<ChildView> => {
  const [child] = await readChildren(trx, id);
  if (!child) {
    throw new Refusal('notFound');
  }
  return child;
};

/** A child of the account's family, or a refusal: someone else's looks the same as none. */
export const findChild = async (trx: Transaction<DB>, id: string) => {
  const child = await trx
    .selectFrom('app.children')
    .select([...COLUMNS, 'family_id'])
    .where('id', '=', id)
    .executeTakeFirst();
  if (!child) {
    throw new Refusal('notFound');
  }
  return child;
};

export const childRoutes =
  (signedIn: SignedIn, asAdult: SignedIn) =>
  async (scope: FastifyInstance): Promise<void> => {
    scope.get('/children', async (request, reply) =>
      signedIn(request, reply, async (trx) => ({
        children: await readChildren(trx),
      })),
    );

    scope.post('/children', async (request, reply) =>
      asAdult(request, reply, async (trx) => {
        const { nickname, schoolYear } = parse(childSchema, request.body);
        const family = await ownFamily(trx);
        // One at a time, or two at once would both see room for one more.
        await trx
          .selectFrom('app.families')
          .select('id')
          .where('id', '=', family)
          .forUpdate()
          .execute();
        const { children } = await trx
          .selectFrom('app.children')
          .select((eb) => eb.fn.countAll<string>().as('children'))
          .executeTakeFirstOrThrow();
        if (Number(children) >= MAX_CHILDREN) {
          throw new Refusal('limit');
        }
        void reply.code(201);
        const { id } = await trx
          .insertInto('app.children')
          .values({ family_id: family, nickname, school_year: schoolYear })
          .returning('id')
          .executeTakeFirstOrThrow();
        return readChild(trx, id);
      }),
    );

    scope.get('/children/:id', async (request, reply) =>
      signedIn(request, reply, async (trx) => readChild(trx, parse(idParams, request.params).id)),
    );

    scope.put('/children/:id', async (request, reply) =>
      asAdult(request, reply, async (trx) => {
        const { id } = await findChild(trx, parse(idParams, request.params).id);
        const { nickname, schoolYear } = parse(childSchema, request.body);
        await trx
          .updateTable('app.children')
          .set({ nickname, school_year: schoolYear })
          .where('id', '=', id)
          .execute();
        return readChild(trx, id);
      }),
    );

    scope.put('/children/:id/correction', async (request, reply) =>
      asAdult(request, reply, async (trx) => {
        const { id } = await findChild(trx, parse(idParams, request.params).id);
        const { correction } = parse(correctionSchema, request.body);
        await trx.updateTable('app.children').set({ correction }).where('id', '=', id).execute();
        return readChild(trx, id);
      }),
    );

    scope.put('/children/:id/tries', async (request, reply) =>
      asAdult(request, reply, async (trx) => {
        const { id } = await findChild(trx, parse(idParams, request.params).id);
        const { tries } = parse(triesSchema, request.body);
        await trx.updateTable('app.children').set({ tries }).where('id', '=', id).execute();
        return readChild(trx, id);
      }),
    );

    scope.put('/children/:id/battle-clock', async (request, reply) =>
      asAdult(request, reply, async (trx) => {
        const { id } = await findChild(trx, parse(idParams, request.params).id);
        const { battleClock } = parse(battleClockSchema, request.body);
        await trx
          .updateTable('app.children')
          .set({ battle_clock: battleClock })
          .where('id', '=', id)
          .execute();
        return readChild(trx, id);
      }),
    );

    scope.delete('/children/:id', async (request, reply) =>
      asAdult(request, reply, async (trx) => {
        const { id } = await findChild(trx, parse(idParams, request.params).id);
        await trx.deleteFrom('app.children').where('id', '=', id).execute();
        return { ok: true };
      }),
    );
  };
