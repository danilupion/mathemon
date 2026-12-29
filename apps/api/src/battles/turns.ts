import type { DB } from '@mathemon/db/generated/db';

import { type Move, type Outcome, outcomeOf, type Turn } from '@mathemon/domain/battle';
import { sql, type Transaction } from 'kysely';

/** A question of a battle as it was kept, and how it went: undefined while it can still be answered. */
export const readAsked = async (trx: Transaction<DB>, battles: readonly string[]) =>
  battles.length === 0
    ? []
    : (
        await trx
          .selectFrom('app.questions as q')
          .innerJoin('app.battles as b', 'b.round_id', 'q.round_id')
          .innerJoin('app.rounds as r', 'r.id', 'q.round_id')
          .leftJoin('app.attempts as a', 'a.question_id', 'q.id')
          .select([
            'q.id',
            'q.round_id',
            'q.position',
            'q.move',
            'q.seconds',
            'q.prompt',
            'q.response',
            'q.solution',
            'a.answer',
            'a.verdict',
            'a.mistake',
            sql<Date>`q.asked_at`.as('asked_at'),
            // The database's own time, which is what they were all kept with. A battle that ends stops its clock.
            sql<Date>`coalesce(a.answered_at, r.finished_at, now())`.as('until'),
          ])
          .where('q.round_id', 'in', battles)
          .orderBy('q.round_id')
          .orderBy('q.position')
          .execute()
      ).map((row) => {
        const elapsedMs = row.until.getTime() - row.asked_at.getTime();
        const { seconds } = row;
        const outcome = outcomeOf({ verdict: row.verdict ?? undefined, elapsedMs, seconds });
        return { ...row, move: row.move ?? 'attack', elapsedMs, outcome } as const;
      });

export type Asked = Awaited<ReturnType<typeof readAsked>>[number];

/** The turns of some battles that are over, each in order. */
export const turnsOf = (asked: readonly { move: Move; outcome: Outcome | undefined }[]): Turn[] =>
  asked.flatMap(({ move, outcome }) => (outcome ? [{ move, outcome }] : []));

/** The turns of some battles, by the battle's id. */
export const readTurns = async (
  trx: Transaction<DB>,
  battles: readonly string[],
): Promise<ReadonlyMap<string, Turn[]>> =>
  new Map(
    [...Map.groupBy(await readAsked(trx, battles), ({ round_id }) => round_id)].map(
      ([battle, asked]) => [battle, turnsOf(asked)] as const,
    ),
  );
