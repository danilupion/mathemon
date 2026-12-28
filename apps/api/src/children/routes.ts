import type { DB } from '@mathemon/db/generated/db';
import type { ChildView } from '@mathemon/domain/views';
import type { FastifyInstance } from 'fastify';

import { childSchema } from '@mathemon/domain/requests';
import { sql, type Transaction } from 'kysely';
import { z } from 'zod';

import type { SignedIn } from '../signed-in.js';

import { parse, Refusal } from '../refusal.js';

export const idParams = z.strictObject({ id: z.uuid() });

const MAX_CHILDREN = 12;

/** The account's family, created with its first child. */
const ownFamily = async (trx: Transaction<DB>): Promise<string> => {
  const { rows } = await sql<{ id: string }>`
    select coalesce(private.my_family(), private.create_family()) as id`.execute(trx);
  const [family] = rows;
  if (!family) {
    throw new Error('No family');
  }
  return family.id;
};

const view = (row: { id: string; nickname: string; school_year: number }): ChildView => ({
  id: row.id,
  nickname: row.nickname,
  schoolYear: row.school_year,
});

const COLUMNS = ['id', 'nickname', 'school_year'] as const;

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
  (signedIn: SignedIn) =>
  async (scope: FastifyInstance): Promise<void> => {
    scope.get('/children', async (request, reply) =>
      signedIn(request, reply, async (trx) => ({
        children: (
          await trx.selectFrom('app.children').select(COLUMNS).orderBy('id').execute()
        ).map(view),
      })),
    );

    scope.post('/children', async (request, reply) =>
      signedIn(request, reply, async (trx) => {
        const { nickname, schoolYear } = parse(childSchema, request.body);
        const family = await ownFamily(trx);
        const { children } = await trx
          .selectFrom('app.children')
          .select((eb) => eb.fn.countAll<string>().as('children'))
          .executeTakeFirstOrThrow();
        if (Number(children) >= MAX_CHILDREN) {
          throw new Refusal('limit');
        }
        void reply.code(201);
        return view(
          await trx
            .insertInto('app.children')
            .values({ family_id: family, nickname, school_year: schoolYear })
            .returning(COLUMNS)
            .executeTakeFirstOrThrow(),
        );
      }),
    );

    scope.get('/children/:id', async (request, reply) =>
      signedIn(request, reply, async (trx) =>
        view(await findChild(trx, parse(idParams, request.params).id)),
      ),
    );

    scope.put('/children/:id', async (request, reply) =>
      signedIn(request, reply, async (trx) => {
        const { id } = await findChild(trx, parse(idParams, request.params).id);
        const { nickname, schoolYear } = parse(childSchema, request.body);
        return view(
          await trx
            .updateTable('app.children')
            .set({ nickname, school_year: schoolYear })
            .where('id', '=', id)
            .returning(COLUMNS)
            .executeTakeFirstOrThrow(),
        );
      }),
    );

    scope.delete('/children/:id', async (request, reply) =>
      signedIn(request, reply, async (trx) => {
        const { id } = await findChild(trx, parse(idParams, request.params).id);
        await trx.deleteFrom('app.children').where('id', '=', id).execute();
        return { ok: true };
      }),
    );
  };
