import type {
  AnsweredView,
  ChildView,
  HistoryPage,
  PokedexEntry,
  QuestionView,
  RoundView,
} from '@mathemon/domain/views';

import { MAX_TRIES, ROUND_SIZE } from '@mathemon/domain/round';
import { afterAll, describe, expect, it } from 'vitest';

import { addChild, type Browser, createHarness } from './fixtures.js';

const harness = createHarness();
afterAll(async () => harness.close());

const start = async (browser: Browser, child: string, skill = 'addition', level = 4) =>
  browser.send('POST', `/api/children/${child}/rounds`, { skill, level });

const answer = async (browser: Browser, question: QuestionView, text: string) =>
  browser.send('POST', `/api/questions/${question.id}/attempts`, {
    answer: { kind: 'number', text },
    durationMs: 1500,
  });

/** The right answer, which the browser never sees: straight from the database. */
const rightAnswer = async (question: QuestionView): Promise<string> => {
  const [row] = await harness.query<{ n: string }>(
    `SELECT solution -> 'value' ->> 'n' AS n FROM app.questions WHERE id = $1`,
    [question.id],
  );
  return row?.n ?? '';
};

const play = async (browser: Browser, round: RoundView): Promise<AnsweredView[]> => {
  const answered: AnsweredView[] = [];
  for (const question of round.questions) {
    const response = await answer(browser, question, await rightAnswer(question));
    answered.push(response.json<AnsweredView>());
  }
  return answered;
};

describe('children', () => {
  it('are added, changed and deleted', async () => {
    const browser = await harness.family();
    expect((await browser.send('GET', '/api/children')).json()).toEqual({ children: [] });
    const id = await addChild(browser, ' Peque ', 3);
    const second = await browser.send('POST', '/api/children', {
      nickname: 'Peque',
      schoolYear: 1,
    });
    expect([second.statusCode, second.json()]).toEqual([409, { error: 'taken' }]);
    await browser.send('PUT', `/api/children/${id}`, { nickname: 'Mayor', schoolYear: 6 });
    const { children } = (await browser.send('GET', '/api/children')).json<{
      children: ChildView[];
    }>();
    expect(children).toEqual([{ id, nickname: 'Mayor', schoolYear: 6 }]);
    expect((await browser.send('DELETE', `/api/children/${id}`)).statusCode).toBe(200);
    expect((await browser.send('GET', `/api/children/${id}`)).statusCode).toBe(404);
  });

  it('take nothing but a nickname and a school year', async () => {
    const browser = await harness.family();
    for (const body of [
      { nickname: '', schoolYear: 3 },
      { nickname: 'x'.repeat(31), schoolYear: 3 },
      { nickname: 'Peque', schoolYear: 11 },
      { nickname: 'Peque', schoolYear: 3, birthday: '2015-01-01' },
    ]) {
      expect((await browser.send('POST', '/api/children', body)).statusCode).toBe(400);
    }
  });

  it("are nobody else's: another family finds nothing", async () => {
    const [ana, leo] = await Promise.all([harness.family(), harness.family()]);
    const child = await addChild(ana);
    await addChild(leo, 'Otro');
    const round = (await start(ana, child)).json<RoundView>();
    const question = round.questions[0] as QuestionView;
    const body = { nickname: 'Intruso', schoolYear: 1 };
    const tries = [
      await leo.send('GET', `/api/children/${child}`),
      await leo.send('PUT', `/api/children/${child}`, body),
      await leo.send('DELETE', `/api/children/${child}`),
      await leo.send('GET', `/api/children/${child}/history`),
      await leo.send('GET', `/api/children/${child}/pokedex`),
      await leo.send('GET', `/api/rounds/${round.id}`),
      await start(leo, child),
      await answer(leo, question, '1'),
    ];
    expect(tries.map(({ statusCode }) => statusCode)).toEqual(tries.map(() => 404));
    expect((await ana.send('GET', `/api/children/${child}`)).statusCode).toBe(200);
  });
});

describe('a round', () => {
  it('never gives away a solution before its question is closed', async () => {
    const browser = await harness.family();
    const started = await start(browser, await addChild(browser));
    expect(started.statusCode).toBe(201);
    const round = started.json<RoundView>();
    expect(round.questions).toHaveLength(ROUND_SIZE);
    for (const question of round.questions) {
      expect(Object.keys(question).toSorted()).toEqual(
        ['attempts', 'closed', 'id', 'position', 'prompt', 'response', 'solved'].toSorted(),
      );
    }
    const question = round.questions[0] as QuestionView;
    const first = (await answer(browser, question, '1')).json<AnsweredView>().question;
    expect(first).toMatchObject({ solved: false, closed: false });
    expect(first).not.toHaveProperty('solution');
    expect(
      JSON.stringify((await browser.send('GET', `/api/rounds/${round.id}`)).json()),
    ).not.toMatch(/solution|mistakes|seed/);

    const second = (await answer(browser, question, '2')).json<AnsweredView>().question;
    expect(second).toMatchObject({ solved: false, closed: true });
    expect(second.attempts).toHaveLength(MAX_TRIES);
    expect(second.solution?.explanation.length).toBeGreaterThan(0);
    expect(second.solution).not.toHaveProperty('mistakes');
    // And that was the last try.
    const third = await answer(browser, question, await rightAnswer(question));
    expect([third.statusCode, third.json()]).toEqual([409, { error: 'conflict' }]);
    const kept = await harness.query('SELECT 1 FROM app.attempts WHERE question_id = $1', [
      question.id,
    ]);
    expect(kept).toHaveLength(MAX_TRIES);
  });

  it('says what went wrong when it knows', async () => {
    const browser = await harness.family();
    // Two digits, borrowing: every one can be got wrong by forgetting to.
    const round = (
      await start(browser, await addChild(browser), 'subtraction', 3)
    ).json<RoundView>();
    const question = round.questions[0] as QuestionView;
    const [row] = await harness.query<{ n: string; hint: string; id: string }>(
      `SELECT m -> 'value' ->> 'n' AS n, m ->> 'hint' AS hint, m ->> 'id' AS id
         FROM app.questions, jsonb_array_elements(solution -> 'mistakes') m WHERE app.questions.id = $1`,
      [question.id],
    );
    const answered = (await answer(browser, question, row?.n ?? '')).json<AnsweredView>();
    expect(answered.question.attempts[0]?.hint).toBe(row?.hint);
    const [kept] = await harness.query<{ mistake: string }>(
      'SELECT mistake FROM app.attempts WHERE question_id = $1',
      [question.id],
    );
    expect(kept?.mistake).toBe(row?.id);
  });

  it('catches a Pokémon when every question is solved, and keeps it all', async () => {
    const browser = await harness.family();
    const child = await addChild(browser);
    const round = (await start(browser, child)).json<RoundView>();
    // One needs its second try, which still counts.
    await answer(browser, round.questions[0] as QuestionView, '1');
    const answered = await play(browser, round);
    expect(answered.slice(0, -1).every(({ encounter }) => encounter === null)).toBe(true);
    const encounter = answered.at(-1)?.encounter;
    expect(encounter?.caught).toBe(true);

    const { rounds, next } = (
      await browser.send('GET', `/api/children/${child}/history`)
    ).json<HistoryPage>();
    expect(next).toBeNull();
    expect(rounds).toEqual([
      {
        id: round.id,
        skill: 'addition',
        level: 4,
        startedAt: round.startedAt,
        finishedAt: expect.any(String) as string,
        questions: ROUND_SIZE,
        solved: ROUND_SIZE,
        firstTry: ROUND_SIZE - 1,
        encounter,
      },
    ]);
    const { pokemon } = (await browser.send('GET', `/api/children/${child}/pokedex`)).json<{
      pokemon: PokedexEntry[];
    }>();
    expect(pokemon).toEqual([{ species: encounter?.species, met: 1, caught: 1 }]);

    const reviewed = (await browser.send('GET', `/api/rounds/${round.id}`)).json<RoundView>();
    expect(reviewed.encounter).toEqual(encounter);
    expect(reviewed.questions.every(({ solution }) => solution !== undefined)).toBe(true);
    expect(reviewed.questions.map(({ prompt }) => prompt)).toEqual(
      round.questions.map(({ prompt }) => prompt),
    );
  });

  it('lets it get away when one was not solved', async () => {
    const browser = await harness.family();
    const child = await addChild(browser);
    const round = (await start(browser, child, 'times-tables', 1)).json<RoundView>();
    const [failed, ...others] = round.questions as [QuestionView, ...QuestionView[]];
    await answer(browser, failed, '1');
    await answer(browser, failed, '1');
    const answered = await play(browser, { ...round, questions: others });
    expect(answered.at(-1)?.encounter?.caught).toBe(false);
    const { pokemon } = (await browser.send('GET', `/api/children/${child}/pokedex`)).json<{
      pokemon: PokedexEntry[];
    }>();
    expect(pokemon).toMatchObject([{ met: 1, caught: 0 }]);
  });

  it('ends once, however its last two answers arrive', async () => {
    const browser = await harness.family();
    const round = (await start(browser, await addChild(browser))).json<RoundView>();
    await play(browser, { ...round, questions: round.questions.slice(0, -2) });
    const last = await Promise.all(
      round.questions
        .slice(-2)
        .map(async (question) => answer(browser, question, await rightAnswer(question))),
    );
    expect(last.map(({ statusCode }) => statusCode)).toEqual([201, 201]);
    const encounters = last.map((response) => response.json<AnsweredView>().encounter);
    expect(encounters.filter((encounter) => encounter !== null)).toHaveLength(1);
  });

  it('is only of a skill and level there are, with an answer that can be read', async () => {
    const browser = await harness.family();
    const child = await addChild(browser);
    expect((await start(browser, child, 'alchemy', 1)).statusCode).toBe(400);
    expect((await start(browser, child, 'addition', 99)).statusCode).toBe(400);
    const round = (await start(browser, child)).json<RoundView>();
    expect((await answer(browser, round.questions[0] as QuestionView, 'doce')).statusCode).toBe(
      400,
    );
  });
});

describe('the history', () => {
  it('comes in pages, newest first, without rounds nobody answered', async () => {
    const browser = await harness.family();
    const child = await addChild(browser);
    const started: string[] = [];
    for (let index = 0; index < 23; index += 1) {
      const round = (await start(browser, child, 'addition', 1)).json<RoundView>();
      if (index > 0) {
        await answer(browser, round.questions[0] as QuestionView, '1');
        started.unshift(round.id);
      }
    }
    const page = async (query = '') =>
      (await browser.send('GET', `/api/children/${child}/history${query}`)).json<HistoryPage>();
    const first = await page();
    const second = await page(`?before=${first.next}`);
    expect([...first.rounds, ...second.rounds].map(({ id }) => id)).toEqual(started);
    expect(first.rounds).toHaveLength(20);
    expect(second.next).toBeNull();
    expect(second.rounds[0]).toMatchObject({ solved: 0, finishedAt: null, encounter: null });
  });
});
