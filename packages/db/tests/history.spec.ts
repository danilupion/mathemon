import type { AskedQuestion } from '@mathemon/domain/exercise';

import { SKILLS } from '@mathemon/domain/catalogue/index';
import { blockSchema } from '@mathemon/domain/content';
import { type Answer, grade, solutionSchema, VERDICTS } from '@mathemon/domain/grading';
import { createRound } from '@mathemon/domain/round';
import { sql } from 'kysely';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { withActor } from '../src/actor.js';
import { createDatabase } from '../src/client.js';
import {
  ANSWER,
  ASK,
  CHOOSE,
  errorCode,
  inRolledBackTransaction,
  MEET,
  newPlayer,
  one,
} from './db.js';
import { appUrl, superuserUrl } from './env.js';

describe('the history', () => {
  it('is never rewritten or deleted piece by piece', async () =>
    inRolledBackTransaction(async (client) => {
      const { family, child, round, question } = await newPlayer(client);
      await client.query(ANSWER, [family, child, question, 'incorrect']);
      await client.query(MEET, [family, child, round]);
      for (const statement of [
        `UPDATE app.questions SET solution = '{"kind": "number"}'`,
        `UPDATE app.attempts SET verdict = 'correct'`,
        'DELETE FROM app.attempts',
        'DELETE FROM app.questions',
        'DELETE FROM app.rounds',
        'UPDATE app.encounters SET caught = true',
        'DELETE FROM app.encounters',
      ]) {
        expect(await errorCode(client, statement), statement).toBe('42501');
      }
      // Not even by the owner's or a superuser's mistake.
      await client.query('RESET ROLE');
      expect(await errorCode(client, `UPDATE app.attempts SET verdict = 'correct'`)).toBe('23001');
      expect(await errorCode(client, `UPDATE app.questions SET seed = 'other'`)).toBe('23001');
      expect(await errorCode(client, 'UPDATE app.encounters SET caught = false')).toBe('23001');
    }));

  it('counts the tries at a question, up to the right answer', async () =>
    inRolledBackTransaction(async (client) => {
      const { family, child, question } = await newPlayer(client);
      const answer = async (verdict: string): Promise<unknown> =>
        one(client, ANSWER, [family, child, question, verdict]);
      expect(await answer('incorrect')).toEqual({ number: 1 });
      expect(await answer('almost')).toEqual({ number: 2 });
      expect(await answer('correct')).toEqual({ number: 3 });
      expect(await errorCode(client, ANSWER, [family, child, question, 'correct'])).toBe('23001');
    }));

  it('lets nobody choose a time or a try', async () =>
    inRolledBackTransaction(async (client) => {
      const { family, child, question } = await newPlayer(client);
      for (const [column, value] of [
        ['number', '1'],
        ['answered_at', '2020-01-01'],
      ]) {
        expect(
          await errorCode(
            client,
            `INSERT INTO app.attempts (family_id, child_id, question_id, answer, verdict, duration_ms, ${column})
             VALUES ($1, $2, $3, '{"kind": "number"}', 'correct', 1, $4)`,
            [family, child, question, value],
          ),
        ).toBe('42501');
      }
    }));

  it('closes a round once, and takes no answers after', async () =>
    inRolledBackTransaction(async (client) => {
      const { family, child, round, question } = await newPlayer(client);
      const finish = `UPDATE app.rounds SET finished_at = '2020-01-01' WHERE id = $1`;
      expect(await errorCode(client, finish, [round])).toBe(null);
      expect(
        await one(client, 'SELECT finished_at = now() AS now FROM app.rounds WHERE id = $1', [
          round,
        ]),
      ).toEqual({ now: true });
      expect(await errorCode(client, finish, [round])).toBe('23001');
      expect(await errorCode(client, ANSWER, [family, child, question, 'correct'])).toBe('23001');
    }));

  it('asks one question in each place', async () =>
    inRolledBackTransaction(async (client) => {
      const { family, child, round } = await newPlayer(client);
      expect(await errorCode(client, ASK, [family, child, round, 1])).toBe('23505');
      expect(await errorCode(client, ASK, [family, child, round, 2])).toBe(null);
    }));

  it('meets one Pokémon in each round', async () =>
    inRolledBackTransaction(async (client) => {
      const { family, child, round } = await newPlayer(client);
      expect(await errorCode(client, MEET, [family, child, round])).toBe(null);
      expect(await errorCode(client, MEET, [family, child, round])).toBe('23505');
    }));

  it('has one starter for each region, always caught, and nothing that came from nowhere', async () =>
    inRolledBackTransaction(async (client) => {
      const { family, child, round } = await newPlayer(client);
      expect(await errorCode(client, CHOOSE, [family, child, 'kanto'])).toBe(null);
      expect(await errorCode(client, CHOOSE, [family, child, 'kanto'])).toBe('23505');
      expect(await errorCode(client, CHOOSE, [family, child, 'johto'])).toBe(null);
      const insert = (columns: string, values: string) =>
        `INSERT INTO app.encounters (family_id, child_id, species, ${columns})
           VALUES ($1, $2, 1, ${values})`;
      for (const statement of [
        insert('caught', 'true'),
        insert('caught, starter_of', `false, 'hoenn'`),
        insert('caught, starter_of, round_id', `true, 'hoenn', '${round}'`),
      ]) {
        expect(await errorCode(client, statement, [family, child]), statement).toBe('23514');
      }
    }));

  it('knows the same verdicts as the exercises', async () =>
    inRolledBackTransaction(async (client) => {
      const { verdicts } = await one<{ verdicts: string[] }>(
        client,
        'SELECT enum_range(NULL::app.verdict)::text[] AS verdicts',
      );
      expect(verdicts).toEqual([...VERDICTS]);
    }));
});

describe('withActor', () => {
  const db = createDatabase({ connectionString: appUrl(), maxConnections: 2 });
  const superuser = new pg.Pool({ connectionString: superuserUrl(), max: 1 });
  const user = randomUUID();
  beforeAll(async () => {
    await superuser.query(
      `INSERT INTO auth.users (id, name, email, email_verified) VALUES ($1, '', $2, true)`,
      [user, `${user}@example.test`],
    );
  });
  afterAll(async () => {
    await superuser.query('DELETE FROM auth.users WHERE id = $1', [user]);
    await Promise.all([db.destroy(), superuser.end()]);
  });

  it('keeps a whole round as the API will, and reads it back as it was', async () => {
    const skill = SKILLS.get('subtraction');
    if (skill === undefined) {
      throw new Error('No subtraction');
    }
    const asked = createRound({ skill, level: 3, size: 10, seed: randomUUID() });
    // The first answer is a mistake the exercise knows; the rest are right.
    const answers = asked.map(({ solution }, index): Answer => {
      if (solution.kind !== 'number') {
        throw new Error(solution.kind);
      }
      const value = index === 0 ? solution.mistakes[0]?.value : solution.value;
      return { kind: 'number', text: String(value?.n) };
    });

    const stored = await withActor(db, user, async (trx) => {
      const { id: family } = (
        await sql<{ id: string }>`select private.create_family() as id`.execute(trx)
      ).rows[0] as { id: string };
      const { id: child } = await trx
        .insertInto('app.children')
        .values({ family_id: family, nickname: 'Peque', school_year: 2 })
        .returning('id')
        .executeTakeFirstOrThrow();
      const { id: round } = await trx
        .insertInto('app.rounds')
        .values({ family_id: family, child_id: child, kind: 'practice' })
        .returning('id')
        .executeTakeFirstOrThrow();
      const questions = await trx
        .insertInto('app.questions')
        .values(
          asked.map((question: AskedQuestion, index) => ({
            family_id: family,
            child_id: child,
            round_id: round,
            position: index + 1,
            skill: skill.id,
            level: 3,
            exercise: question.exercise,
            exercise_version: question.version,
            seed: question.seed,
            prompt: JSON.stringify(question.prompt),
            response: JSON.stringify(question.response),
            solution: JSON.stringify(question.solution),
          })),
        )
        .returning(['id', 'position'])
        .execute();
      for (const { id, position } of questions) {
        const answer = answers[position - 1] as Answer;
        const { verdict, mistake } = grade((asked[position - 1] as AskedQuestion).solution, answer);
        await trx
          .insertInto('app.attempts')
          .values({
            family_id: family,
            child_id: child,
            question_id: id,
            answer: JSON.stringify(answer),
            verdict,
            mistake: mistake?.id ?? null,
            duration_ms: 1000,
          })
          .execute();
      }
      return trx
        .selectFrom('app.questions as q')
        .innerJoin('app.attempts as a', 'a.question_id', 'q.id')
        .select(['q.prompt', 'q.solution', 'a.answer', 'a.verdict', 'a.mistake', 'a.number'])
        .orderBy('q.position')
        .execute();
    });

    expect(stored.map(({ prompt }) => blockSchema.array().parse(prompt))).toEqual(
      asked.map(({ prompt }) => prompt),
    );
    expect(stored.map(({ solution }) => solutionSchema.parse(solution))).toEqual(
      asked.map(({ solution }) => solution),
    );
    expect(stored.map(({ answer }) => answer)).toEqual(answers);
    expect(stored.map(({ verdict }) => verdict)).toEqual([
      'incorrect',
      ...Array.from({ length: 9 }, () => 'correct'),
    ]);
    expect(stored[0]?.mistake).toBe(asked[0]?.solution.mistakes[0]?.id);

    // The setting ended with the transaction: the pool's next query acts for nobody.
    expect(await db.selectFrom('app.children').selectAll().execute()).toEqual([]);

    await withActor(db, user, async (trx) => trx.deleteFrom('app.families').execute());
    expect(
      await withActor(db, user, async (trx) =>
        trx.selectFrom('app.questions').selectAll().execute(),
      ),
    ).toEqual([]);
  });

  it('refuses anything but an account id', async () => {
    await expect(withActor(db, '', async () => Promise.resolve())).rejects.toThrow(
      'must be a UUID',
    );
  });
});
