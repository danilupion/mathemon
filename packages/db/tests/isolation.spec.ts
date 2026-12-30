import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';

import {
  ANSWER,
  as,
  ASK,
  BATTLE,
  CHOOSE,
  count,
  errorCode,
  inRolledBackTransaction,
  MEET,
  newAccount,
  newPlayer,
  one,
  PIN,
} from './db.js';

const TABLES = [
  'app.families',
  'app.family_members',
  'app.children',
  'app.rounds',
  'app.questions',
  'app.attempts',
  'app.encounters',
  'app.skill_choices',
  'app.battles',
];

describe('every table', () => {
  it('is on the list these tests go through', async () =>
    inRolledBackTransaction(async (client) => {
      const { rows } = await client.query<{ name: string; rls: boolean }>(
        `SELECT 'app.' || relname AS name, relrowsecurity AS rls FROM pg_class
          WHERE relnamespace = 'app'::regnamespace AND relkind IN ('r', 'p', 'v', 'm')`,
      );
      expect(rows.map(({ name }) => name).toSorted()).toEqual(TABLES.toSorted());
      expect(rows.every(({ rls }) => rls)).toBe(true);
    }));

  it('shows a family its own rows, and nothing to another or to nobody', async () =>
    inRolledBackTransaction(async (client) => {
      const ana = await newPlayer(client);
      await client.query(ANSWER, [ana.family, ana.child, ana.question, 'correct']);
      await client.query(MEET, [ana.family, ana.child, ana.round]);
      await client.query(PIN, [ana.family, ana.child]);
      await client.query(BATTLE, [ana.family, ana.child]);
      for (const table of TABLES) {
        // A battle has a round of its own.
        expect(await count(client, table), table).toBe(table === 'app.rounds' ? 2 : 1);
      }
      for (const stranger of [randomUUID(), '']) {
        await as(client, stranger);
        for (const table of TABLES) {
          expect(await count(client, table), table).toBe(0);
        }
      }
    }));

  it('is closed to the sign-in role', async () =>
    inRolledBackTransaction(async (client) => {
      await client.query('SET LOCAL ROLE mathemon_auth');
      for (const table of TABLES) {
        expect(await errorCode(client, `SELECT 1 FROM ${table}`), table).toBe('42501');
      }
    }));
});

describe("sign-in's tables", () => {
  it('are closed to the role that acts for families', async () =>
    inRolledBackTransaction(async (client) => {
      const { rows } = await client.query<{ name: string }>(
        `SELECT 'auth.' || relname AS name FROM pg_class
          WHERE relnamespace = 'auth'::regnamespace AND relkind = 'r'`,
      );
      expect(rows.length).toBe(5);
      await newPlayer(client);
      for (const { name } of rows) {
        expect(await errorCode(client, `SELECT 1 FROM ${name}`), name).toBe('42501');
      }
    }));
});

describe('another family', () => {
  it('cannot be written to, whoever is named', async () =>
    inRolledBackTransaction(async (client) => {
      const ana = await newPlayer(client);
      const leo = await newPlayer(client);
      // As Leo, in Ana's family.
      const addChild =
        'INSERT INTO app.children (family_id, nickname, school_year) VALUES ($1, $2, 1)';
      expect(await errorCode(client, addChild, [ana.family, 'Intruso'])).toBe('42501');
      expect(await errorCode(client, ASK, [ana.family, ana.child, ana.round, 2])).toBe('42501');
      expect(
        await errorCode(client, ANSWER, [ana.family, ana.child, ana.question, 'correct']),
      ).toBe('42501');
      expect(await errorCode(client, MEET, [ana.family, ana.child, ana.round])).toBe('42501');
      expect(await errorCode(client, CHOOSE, [ana.family, ana.child, 'kanto'])).toBe('42501');
      expect(await errorCode(client, PIN, [ana.family, ana.child])).toBe('42501');
      expect(await errorCode(client, BATTLE, [ana.family, ana.child])).toBe('42501');
      // As Leo's own family, but on Ana's child, round or question.
      expect(await errorCode(client, ASK, [leo.family, ana.child, ana.round, 2])).toBe('23503');
      expect(await errorCode(client, ASK, [leo.family, leo.child, ana.round, 2])).toBe('23503');
      expect(
        await errorCode(client, ANSWER, [leo.family, leo.child, ana.question, 'correct']),
      ).toBe('23503');
      expect(await errorCode(client, MEET, [leo.family, leo.child, ana.round])).toBe('23503');
      expect(await errorCode(client, CHOOSE, [leo.family, ana.child, 'kanto'])).toBe('23503');
      expect(await errorCode(client, PIN, [leo.family, ana.child])).toBe('23503');
      expect(await errorCode(client, BATTLE, [leo.family, ana.child])).toBe('23503');
    }));

  it('has one battle at a time, which never changes', async () =>
    inRolledBackTransaction(async (client) => {
      const ana = await newPlayer(client);
      await client.query(BATTLE, [ana.family, ana.child]);
      expect(await errorCode(client, BATTLE, [ana.family, ana.child])).toBe('23505');
      expect(await errorCode(client, 'UPDATE app.battles SET rival = 25')).toBe('42501');
      expect(await errorCode(client, 'DELETE FROM app.battles')).toBe('42501');
      await client.query(`UPDATE app.rounds SET finished_at = now() WHERE kind = 'quest'`);
      await client.query(BATTLE, [ana.family, ana.child]);
    }));

  it('keeps what it said of a skill, whoever tries to change it', async () =>
    inRolledBackTransaction(async (client) => {
      const ana = await newPlayer(client);
      await client.query(PIN, [ana.family, ana.child]);
      await newPlayer(client);
      const change = await client.query(`UPDATE app.skill_choices SET choice = 'hidden'`);
      const remove = await client.query('DELETE FROM app.skill_choices');
      expect([change.rowCount, remove.rowCount]).toEqual([0, 0]);
      await as(client, ana.user);
      expect(await one(client, 'SELECT choice FROM app.skill_choices')).toEqual({
        choice: 'pinned',
      });
    }));

  it('keeps its PIN, which is all that can be changed of a family', async () =>
    inRolledBackTransaction(async (client) => {
      const ana = await newPlayer(client);
      await client.query(`UPDATE app.families SET pin = 'kept'`);
      await newPlayer(client);
      const change = await client.query(`UPDATE app.families SET pin = 'other' WHERE id = $1`, [
        ana.family,
      ]);
      expect(change.rowCount).toBe(0);
      expect(await errorCode(client, 'UPDATE app.families SET created_at = now()')).toBe('42501');
      await as(client, ana.user);
      expect(await one(client, 'SELECT pin FROM app.families')).toEqual({ pin: 'kept' });
    }));

  it('keeps its children when someone else tries to change or delete them', async () =>
    inRolledBackTransaction(async (client) => {
      const ana = await newPlayer(client);
      await newPlayer(client);
      const change = await client.query('UPDATE app.children SET nickname = $1 WHERE id = $2', [
        'Otro',
        ana.child,
      ]);
      const remove = await client.query('DELETE FROM app.children WHERE id = $1', [ana.child]);
      const removeFamily = await client.query('DELETE FROM app.families WHERE id = $1', [
        ana.family,
      ]);
      const choose = await client.query('UPDATE app.children SET companion = 1 WHERE id = $1', [
        ana.child,
      ]);
      expect([change, remove, removeFamily, choose].map(({ rowCount }) => rowCount)).toEqual([
        0, 0, 0, 0,
      ]);
      await as(client, ana.user);
      expect(await one(client, 'SELECT nickname FROM app.children')).toEqual({ nickname: 'Peque' });
    }));
});

describe('a family', () => {
  it('needs an account, and an account has only one', async () =>
    inRolledBackTransaction(async (client) => {
      await as(client, '');
      expect(await errorCode(client, 'SELECT private.create_family()')).toBe('42501');
      // Nor one that was never signed up.
      await as(client, randomUUID());
      expect(await errorCode(client, 'SELECT private.create_family()')).toBe('23503');
      await newPlayer(client);
      expect(await errorCode(client, 'SELECT private.create_family()')).toBe('23505');
    }));

  it('takes everything with it when deleted, and a child takes their own history', async () =>
    inRolledBackTransaction(async (client) => {
      const ana = await newPlayer(client);
      await client.query(ANSWER, [ana.family, ana.child, ana.question, 'correct']);
      await client.query(MEET, [ana.family, ana.child, ana.round]);
      await client.query(CHOOSE, [ana.family, ana.child, 'kanto']);
      await client.query(PIN, [ana.family, ana.child]);
      const leo = await newPlayer(client);
      await client.query('DELETE FROM app.children WHERE id = $1', [leo.child]);
      expect(await count(client, 'app.rounds')).toBe(0);
      expect(await count(client, 'app.families')).toBe(1);

      await as(client, ana.user);
      await client.query('DELETE FROM app.families');
      await client.query('RESET ROLE');
      for (const table of TABLES.slice(2)) {
        expect(await count(client, table), table).toBe(0);
      }
      expect(await count(client, 'app.families')).toBe(1);
    }));

  it('goes with its last account, not before', async () =>
    inRolledBackTransaction(async (client) => {
      const ana = await newPlayer(client);
      await client.query(MEET, [ana.family, ana.child, ana.round]);
      const other = await newAccount(client);
      await client.query('INSERT INTO app.family_members (family_id, user_id) VALUES ($1, $2)', [
        ana.family,
        other,
      ]);
      // As sign-in deletes an account.
      const leave = async (user: string): Promise<void> => {
        await client.query('SET LOCAL ROLE mathemon_auth');
        await client.query('DELETE FROM auth.users WHERE id = $1', [user]);
        await client.query('RESET ROLE');
      };
      await leave(ana.user);
      expect(await count(client, 'app.families')).toBe(1);
      expect(await count(client, 'app.children')).toBe(1);
      await leave(other);
      for (const table of TABLES) {
        expect(await count(client, table), table).toBe(0);
      }
    }));

  it('names each child differently, within what a nickname can be', async () =>
    inRolledBackTransaction(async (client) => {
      const { family } = await newPlayer(client);
      const add = 'INSERT INTO app.children (family_id, nickname, school_year) VALUES ($1, $2, $3)';
      expect(await errorCode(client, add, [family, 'Peque', 1])).toBe('23505');
      expect(await errorCode(client, add, [family, ' Mayor', 1])).toBe('23514');
      expect(await errorCode(client, add, [family, '', 1])).toBe('23514');
      expect(await errorCode(client, add, [family, 'Mayor', 11])).toBe('23514');
      expect(await errorCode(client, add, [family, 'Mayor', 10])).toBe(null);
    }));
});
