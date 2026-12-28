import { getMigrations } from 'better-auth/db/migration';
import pg from 'pg';
import { expect, it } from 'vitest';

import { authSchema } from '../src/auth/schema.js';
import { env } from './fixtures.js';

/** A schema's tables as Postgres sees them, without the schema's name, so two of them compare. */
const describeSchema = async (client: pg.Client, schema: string): Promise<string[]> => {
  const { rows } = await client.query<{ line: string }>(
    `SELECT c.relname || '.' || a.attname || ' ' || format_type(a.atttypid, a.atttypmod)
            || CASE WHEN a.attnotnull THEN ' not null' ELSE '' END
            || coalesce(' default ' || pg_get_expr(d.adbin, d.adrelid), '') AS line
       FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid
       LEFT JOIN pg_attrdef d ON d.adrelid = a.attrelid AND d.adnum = a.attnum
      WHERE c.relnamespace = $1::text::regnamespace AND c.relkind = 'r' AND a.attnum > 0
     UNION ALL
     SELECT c.relname || ' ' || con.conname || ' ' || pg_get_constraintdef(con.oid)
       FROM pg_constraint con JOIN pg_class c ON c.oid = con.conrelid
      WHERE c.relnamespace = $1::text::regnamespace
     UNION ALL
     SELECT indexdef FROM pg_indexes WHERE schemaname = $1::text
     ORDER BY 1`,
    [schema],
  );
  return rows.map(({ line }) => line.replaceAll(`${schema}.`, ''));
};

it("Better Auth's tables are exactly what it generates for our options", async () => {
  const connectionString = env('TEST_SUPERUSER_DATABASE_URL');
  const empty = new pg.Pool({
    connectionString,
    max: 1,
    options: '-c search_path=auth_expected',
  });
  const client = new pg.Client({ connectionString });
  await client.connect();
  try {
    const { compileMigrations } = await getMigrations({ ...authSchema, database: empty });
    // In a transaction that is rolled back.
    await client.query('BEGIN');
    await client.query('CREATE SCHEMA auth_expected');
    await client.query('SET LOCAL search_path = auth_expected');
    await client.query(await compileMigrations());
    const expected = await describeSchema(client, 'auth_expected');
    expect(expected.length).toBeGreaterThan(30);
    expect(await describeSchema(client, 'auth')).toEqual(expected);
  } finally {
    await client.query('ROLLBACK');
    await Promise.all([client.end(), empty.end()]);
  }
});
