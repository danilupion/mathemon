import type { DB } from '@mathemon/db/generated/db';
import type { OpenedView, PokedexEntry, PokedexView } from '@mathemon/domain/views';
import type { FastifyInstance } from 'fastify';
import type { Transaction } from 'kysely';

import { journeyOf, type Region } from '@mathemon/domain/pokemon/regions';
import { speciesSchema } from '@mathemon/domain/requests';

import type { SignedIn } from '../signed-in.js';

import { parse, Refusal } from '../refusal.js';
import { findChild, idParams } from './routes.js';

type Trx = Transaction<DB>;

/** The species a child has caught. */
export const caughtBy = async (trx: Trx, child: string): Promise<ReadonlySet<number>> => {
  const caught = await trx
    .selectFrom('app.encounters')
    .select('species')
    .distinct()
    .where('child_id', '=', child)
    .where('caught', '=', true)
    .execute();
  return new Set(caught.map(({ species }) => species));
};

/** The region that catching one more opens, if it does. */
export const openedBy = (caught: ReadonlySet<number>, species: number): { opened?: OpenedView } => {
  const { here } = journeyOf(new Set([...caught, species]));
  return here === journeyOf(caught).here
    ? {}
    : { opened: { name: here.name, starters: here.starters } };
};

const readPokedex = async (trx: Trx, child: string): Promise<PokedexEntry[]> =>
  (
    await trx
      .selectFrom('app.encounters')
      .where('child_id', '=', child)
      .groupBy('species')
      .select((eb) => [
        'species',
        eb.fn.countAll<string>().as('met'),
        eb.fn.countAll<string>().filterWhere('caught', '=', true).as('caught'),
      ])
      .orderBy('species')
      .execute()
  ).map(({ species, met, caught }) => ({ species, met: Number(met), caught: Number(caught) }));

/** The first region the child has reached and hasn't chosen a starter in. */
const starterRegion = async (trx: Trx, child: string): Promise<Region | undefined> => {
  const chosen = await trx
    .selectFrom('app.encounters')
    .select('starter_of')
    .where('child_id', '=', child)
    .where('starter_of', 'is not', null)
    .execute();
  const { open } = journeyOf(await caughtBy(trx, child));
  return open.find(({ id }) => !chosen.some(({ starter_of }) => starter_of === id));
};

const readAll = async (trx: Trx, child: string): Promise<PokedexView> => ({
  pokemon: await readPokedex(trx, child),
  starterIn: (await starterRegion(trx, child))?.id ?? null,
});

/** What a child has caught, and the choices they make about it. */
export const pokemonRoutes =
  (signedIn: SignedIn) =>
  async (scope: FastifyInstance): Promise<void> => {
    scope.get('/children/:id/pokedex', async (request, reply) =>
      signedIn(request, reply, async (trx) =>
        readAll(trx, (await findChild(trx, parse(idParams, request.params).id)).id),
      ),
    );

    /** Chooses one of the three starters of the region just reached. */
    scope.post('/children/:id/starter', async (request, reply) =>
      signedIn(request, reply, async (trx) => {
        const child = await findChild(trx, parse(idParams, request.params).id);
        const { species } = parse(speciesSchema, request.body);
        const region = await starterRegion(trx, child.id);
        if (!region?.starters.includes(species)) {
          throw new Refusal('invalid');
        }
        await trx
          .insertInto('app.encounters')
          .values({
            family_id: child.family_id,
            child_id: child.id,
            species,
            caught: true,
            starter_of: region.id,
          })
          .execute();
        // The very first one keeps them company until they choose another.
        await trx
          .updateTable('app.children')
          .set({ companion: species })
          .where('id', '=', child.id)
          .where('companion', 'is', null)
          .execute();
        void reply.code(201);
        return readAll(trx, child.id);
      }),
    );

    /** Chooses who keeps the child company, among those they've caught. */
    scope.put('/children/:id/companion', async (request, reply) =>
      signedIn(request, reply, async (trx) => {
        const { id } = await findChild(trx, parse(idParams, request.params).id);
        const { species } = parse(speciesSchema, request.body);
        if (!(await caughtBy(trx, id)).has(species)) {
          throw new Refusal('invalid');
        }
        await trx
          .updateTable('app.children')
          .set({ companion: species })
          .where('id', '=', id)
          .execute();
        return { ok: true };
      }),
    );
  };
