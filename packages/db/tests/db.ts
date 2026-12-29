import { randomUUID } from 'node:crypto';
import pg from 'pg';

import { superuserUrl } from './env.js';

/**
 * Runs `fn` in a superuser transaction that is always rolled back, so tests never leave anything behind. Inside it,
 * `as` switches to the API's runtime role acting for an account, exactly as withActor does.
 */
export const inRolledBackTransaction = async <T>(
  fn: (client: pg.Client) => Promise<T>,
): Promise<T> => {
  const client = new pg.Client({ connectionString: superuserUrl() });
  await client.connect();
  try {
    await client.query('BEGIN');
    return await fn(client);
  } finally {
    await client.query('ROLLBACK').catch(() => undefined);
    await client.end();
  }
};

/** Acts for an account through mathemon_app from here on in the transaction; for nobody when it's empty. */
export const as = async (client: pg.Client, userId: string): Promise<void> => {
  await client.query('SET LOCAL ROLE mathemon_app');
  await client.query(`SELECT set_config('app.user_id', $1, true)`, [userId]);
};

/** Runs a statement inside a savepoint and returns the SQLSTATE it failed with, or null if it succeeded. */
export const errorCode = async (
  client: pg.Client,
  sql: string,
  params: unknown[] = [],
): Promise<string | null> => {
  await client.query('SAVEPOINT attempt');
  try {
    await client.query(sql, params);
    await client.query('RELEASE SAVEPOINT attempt');
    return null;
  } catch (error) {
    await client.query('ROLLBACK TO SAVEPOINT attempt');
    return (error as { code?: string }).code ?? 'unknown';
  }
};

export const one = async <T = Record<string, unknown>>(
  client: pg.Client,
  sql: string,
  params: unknown[] = [],
): Promise<T> => {
  const { rows } = await client.query(sql, params);
  if (rows.length !== 1) {
    throw new Error(`expected one row, got ${rows.length}: ${sql}`);
  }
  return rows[0] as T;
};

export const count = async (client: pg.Client, table: string): Promise<number> =>
  Number((await one<{ n: string }>(client, `SELECT count(*) AS n FROM ${table}`)).n);

export interface Player {
  user: string;
  family: string;
  child: string;
  round: string;
  question: string;
}

export const ASK = `INSERT INTO app.questions (family_id, child_id, round_id, position, skill, level, exercise,
    exercise_version, seed, prompt, response, solution)
  VALUES ($1, $2, $3, $4, 'addition', 1, 'arithmetic.addition', 1, 's', '[]', '{"kind": "number"}',
    '{"kind": "number"}') RETURNING id`;

export const ANSWER = `INSERT INTO app.attempts (family_id, child_id, question_id, answer, verdict, duration_ms)
  VALUES ($1, $2, $3, '{"kind": "number", "text": "4"}', $4, 1200) RETURNING number`;

/** An account as sign-up makes it, by whoever the transaction started as; it's left acting as that. */
export const newAccount = async (client: pg.Client): Promise<string> => {
  await client.query('RESET ROLE');
  const { id } = await one<{ id: string }>(
    client,
    `INSERT INTO auth.users (name, email, email_verified) VALUES ('', $1, true) RETURNING id`,
    [`${randomUUID()}@example.test`],
  );
  return id;
};

export const MEET = `INSERT INTO app.encounters (family_id, child_id, round_id, species, caught)
  VALUES ($1, $2, $3, 25, true)`;

export const CHOOSE = `INSERT INTO app.encounters (family_id, child_id, starter_of, species, caught)
  VALUES ($1, $2, $3, 1, true)`;

export const PIN = `INSERT INTO app.skill_choices (family_id, child_id, skill, choice)
  VALUES ($1, $2, 'addition', 'pinned')`;

export const BATTLE = `WITH started AS (
  INSERT INTO app.rounds (family_id, child_id, kind) VALUES ($1, $2, 'quest') RETURNING family_id, child_id, id)
  INSERT INTO app.battles (family_id, child_id, round_id, skill, level, fighter, rival)
  SELECT family_id, child_id, id, 'addition', 1, 1, 10 FROM started`;

/** A new account with its family, a child, and a round with one question; the transaction is left acting for it. */
export const newPlayer = async (client: pg.Client, nickname = 'Peque'): Promise<Player> => {
  const user = await newAccount(client);
  await as(client, user);
  const id = async (sql: string, params: unknown[] = []): Promise<string> =>
    (await one<{ id: string }>(client, sql, params)).id;
  const family = await id('SELECT private.create_family() AS id');
  const child = await id(
    'INSERT INTO app.children (family_id, nickname, school_year) VALUES ($1, $2, 6) RETURNING id',
    [family, nickname],
  );
  const round = await id(
    `INSERT INTO app.rounds (family_id, child_id, kind) VALUES ($1, $2, 'practice') RETURNING id`,
    [family, child],
  );
  const question = await id(ASK, [family, child, round, 1]);
  return { user, family, child, round, question };
};
