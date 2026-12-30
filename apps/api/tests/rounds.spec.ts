import type {
  AnsweredView,
  ChildView,
  HistoryPage,
  PokedexView,
  QuestionView,
  RoundView,
} from '@mathemon/domain/views';

import {
  type Answer,
  rightAnswer as rightAnswerTo,
  solutionSchema,
} from '@mathemon/domain/grading';
import { ROUND_SIZE } from '@mathemon/domain/round';
import { afterAll, describe, expect, it } from 'vitest';

import { addChild, addChildCorrectedAsTheyGo, type Browser, createHarness } from './fixtures.js';

const harness = createHarness();
afterAll(async () => harness.close());

const start = async (browser: Browser, child: string, skill = 'addition', level = 4) =>
  browser.send('POST', `/api/children/${child}/rounds`, { skill, level });

/** Sends an answer: a text is a number, as it's typed. */
const answer = async (browser: Browser, question: QuestionView, given: Answer | string) =>
  browser.send('POST', `/api/questions/${question.id}/attempts`, {
    answer: typeof given === 'string' ? { kind: 'number', text: given } : given,
    durationMs: 1500,
  });

/** The right answer, which the browser never sees: straight from the database. */
const rightAnswer = async (question: QuestionView): Promise<Answer> => {
  const [row] = await harness.query<{ solution: unknown }>(
    'SELECT solution FROM app.questions WHERE id = $1',
    [question.id],
  );
  return rightAnswerTo(solutionSchema.parse(row?.solution));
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
    expect(children).toEqual([
      {
        id,
        nickname: 'Mayor',
        schoolYear: 6,
        companion: null,
        correction: 'end',
        tries: 1,
        battleClock: true,
      },
    ]);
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
      await leo.send('GET', `/api/children/${child}/skills`),
      await leo.send('GET', `/api/children/${child}/progress`),
      await leo.send('PUT', `/api/children/${child}/correction`, { correction: 'each' }),
      await leo.send('PUT', `/api/children/${child}/tries`, { tries: 3 }),
      await leo.send('PUT', `/api/children/${child}/skills/addition`, { choice: 'hidden' }),
      await leo.send('GET', `/api/rounds/${round.id}`),
      await start(leo, child),
      await answer(leo, question, '1'),
    ];
    expect(tries.map(({ statusCode }) => statusCode)).toEqual(tries.map(() => 404));
    expect((await ana.send('GET', `/api/children/${child}`)).statusCode).toBe(200);
  });
});

describe('a round corrected at the end', () => {
  it('says nothing of how it goes until it is over, wherever it is asked', async () => {
    const browser = await harness.family();
    const child = await addChild(browser);
    const round = (await start(browser, child)).json<RoundView>();
    expect(round.correction).toBe('end');
    const [failed, ...others] = round.questions as [QuestionView, ...QuestionView[]];
    const wrong = await answer(browser, failed, '1');
    const right = await answer(
      browser,
      others[0] as QuestionView,
      await rightAnswer(others[0] as QuestionView),
    );
    // Right or wrong, the answers are the same but for the question itself.
    for (const [response, asked] of [
      [wrong, failed],
      [right, others[0]],
    ] as const) {
      expect(response.statusCode).toBe(201);
      expect(response.json()).toEqual({
        question: { ...asked, attempts: [], solved: null, closed: true },
        encounter: null,
      });
    }
    // Nor does a second try at either say which was which.
    for (const question of [failed, others[0] as QuestionView]) {
      const again = await answer(browser, question, '7');
      expect([again.statusCode, again.json()]).toEqual([409, { error: 'conflict' }]);
    }
    expect((await browser.send('GET', `/api/rounds/${round.id}`)).json()).toEqual({
      ...round,
      questions: round.questions.map((question, index) =>
        index < 2 ? { ...question, solved: null, closed: true } : question,
      ),
    });
    const { rounds } = (
      await browser.send('GET', `/api/children/${child}/history`)
    ).json<HistoryPage>();
    expect(rounds).toMatchObject([{ finishedAt: null, solved: 0, firstTry: 0 }]);
    expect((await browser.send('GET', `/api/children/${child}/progress`)).json()).toEqual({
      skills: [],
      mistakes: [],
    });

    // Then, all of it at once.
    const last = (await play(browser, { ...round, questions: others.slice(1) })).at(-1);
    expect(last?.encounter?.caught).toBe(false);
    expect(last?.corrected?.map(({ solved }) => solved)).toEqual([
      false,
      ...others.map(() => true),
    ]);
    expect(last?.corrected?.every(({ solution }) => solution !== undefined)).toBe(true);
    expect(last?.corrected?.[0]?.attempts).toMatchObject([
      { answer: { kind: 'number', text: '1' }, verdict: 'incorrect' },
    ]);
    expect(JSON.stringify(last)).not.toMatch(/"mistakes"|"seed"/);
  });

  it('catches the Pokémon with every question right', async () => {
    const browser = await harness.family();
    const round = (await start(browser, await addChild(browser))).json<RoundView>();
    const answered = await play(browser, round);
    expect(answered.at(-1)?.encounter?.caught).toBe(true);
    expect(answered.slice(0, -1).every(({ corrected }) => corrected === undefined)).toBe(true);
  });

  it('goes on as it started, whatever the family chooses meanwhile', async () => {
    const browser = await harness.family();
    const child = await addChild(browser);
    const round = (await start(browser, child)).json<RoundView>();
    await answer(browser, round.questions[0] as QuestionView, '1');
    const chosen = await browser.send('PUT', `/api/children/${child}/correction`, {
      correction: 'each',
    });
    expect(chosen.json()).toMatchObject({ id: child, correction: 'each' });
    expect((await browser.send('GET', `/api/rounds/${round.id}`)).json()).toMatchObject({
      correction: 'end',
      questions: expect.arrayContaining([
        expect.objectContaining({ solved: null, attempts: [] }),
      ]) as unknown,
    });
    expect((await start(browser, child)).json()).toMatchObject({ correction: 'each' });
    const madeUp = await browser.send('PUT', `/api/children/${child}/correction`, {
      correction: 'never',
    });
    expect(madeUp.statusCode).toBe(400);
  });
});

describe('a round corrected as it goes', () => {
  it('never gives away a solution before its question is closed', async () => {
    const browser = await harness.family();
    const started = await start(browser, await addChildCorrectedAsTheyGo(browser));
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
    expect(second.attempts).toHaveLength(2);
    expect(second.solution?.explanation.length).toBeGreaterThan(0);
    expect(second.solution).not.toHaveProperty('mistakes');
    // And that was the last try.
    const third = await answer(browser, question, await rightAnswer(question));
    expect([third.statusCode, third.json()]).toEqual([409, { error: 'conflict' }]);
    const kept = await harness.query('SELECT 1 FROM app.attempts WHERE question_id = $1', [
      question.id,
    ]);
    expect(kept).toHaveLength(2);
  });

  it('says what went wrong when it knows', async () => {
    const browser = await harness.family();
    // Two digits, borrowing: every one can be got wrong by forgetting to.
    const round = (
      await start(browser, await addChildCorrectedAsTheyGo(browser), 'subtraction', 3)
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
    const child = await addChildCorrectedAsTheyGo(browser);
    const round = (await start(browser, child)).json<RoundView>();
    const answered = await play(browser, round);
    expect(answered.slice(0, -1).every(({ encounter }) => encounter === null)).toBe(true);
    const met = answered.at(-1)?.encounter;
    if (!met) {
      throw new Error('Nothing turned up');
    }
    const { balls, ...encounter } = met;
    expect(encounter).toMatchObject({ caught: true });
    expect(balls).toEqual({ balls: 0, parts: 1, earned: true, needed: 5 });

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
        firstTry: ROUND_SIZE,
        encounter,
        battle: null,
      },
    ]);
    const { pokemon } = (
      await browser.send('GET', `/api/children/${child}/pokedex`)
    ).json<PokedexView>();
    expect(pokemon).toEqual([{ species: encounter.species, met: 1, caught: 1 }]);

    const reviewed = (await browser.send('GET', `/api/rounds/${round.id}`)).json<RoundView>();
    expect(reviewed.encounter).toEqual(encounter);
    expect(reviewed.questions.every(({ solution }) => solution !== undefined)).toBe(true);
    expect(reviewed.questions.map(({ prompt }) => prompt)).toEqual(
      round.questions.map(({ prompt }) => prompt),
    );
  });

  it('has one try at each question unless the family gives more', async () => {
    const browser = await harness.family();
    const child = await addChildCorrectedAsTheyGo(browser, 'Peque', 3, 1);
    const round = (await start(browser, child)).json<RoundView>();
    expect(round.tries).toBe(1);
    const question = round.questions[0] as QuestionView;
    const answered = (await answer(browser, question, '1')).json<AnsweredView>().question;
    expect(answered).toMatchObject({ solved: false, closed: true });
    expect(answered.solution?.explanation.length).toBeGreaterThan(0);
    expect((await answer(browser, question, await rightAnswer(question))).statusCode).toBe(409);
    // Those of a round don't change once it has started.
    await browser.send('PUT', `/api/children/${child}/tries`, { tries: 3 });
    const next = round.questions[1] as QuestionView;
    expect((await answer(browser, next, '1')).json<AnsweredView>().question.closed).toBe(true);
    expect((await start(browser, child)).json()).toMatchObject({ tries: 3 });
  });

  it('gives as many tries as there are, and no other number of them', async () => {
    const browser = await harness.family();
    const child = await addChildCorrectedAsTheyGo(browser, 'Peque', 3, 3);
    const question = (await start(browser, child)).json<RoundView>().questions[0] as QuestionView;
    for (const closed of [false, false, true]) {
      expect((await answer(browser, question, '1')).json<AnsweredView>().question.closed).toBe(
        closed,
      );
    }
    for (const tries of [0, 4, 1.5, '2', null]) {
      const refused = await browser.send('PUT', `/api/children/${child}/tries`, { tries });
      expect(refused.statusCode).toBe(400);
    }
    // Corrected at the end, there's nothing to try again.
    await browser.send('PUT', `/api/children/${child}/correction`, { correction: 'end' });
    expect((await start(browser, child)).json()).toMatchObject({ correction: 'end', tries: 1 });
  });

  it('lets it get away when one took another try, though it ends up solved', async () => {
    const browser = await harness.family();
    const child = await addChildCorrectedAsTheyGo(browser);
    const round = (await start(browser, child)).json<RoundView>();
    await answer(browser, round.questions[0] as QuestionView, '1');
    const answered = await play(browser, round);
    expect(answered.every(({ question }) => question.solved)).toBe(true);
    expect(answered.at(-1)?.encounter?.caught).toBe(false);
    const { rounds } = (
      await browser.send('GET', `/api/children/${child}/history`)
    ).json<HistoryPage>();
    expect(rounds).toMatchObject([{ solved: ROUND_SIZE, firstTry: ROUND_SIZE - 1 }]);
  });

  it('lets it get away when one was not solved', async () => {
    const browser = await harness.family();
    const child = await addChildCorrectedAsTheyGo(browser);
    const round = (await start(browser, child, 'times-tables', 1)).json<RoundView>();
    const [failed, ...others] = round.questions as [QuestionView, ...QuestionView[]];
    await answer(browser, failed, '1');
    await answer(browser, failed, '1');
    const answered = await play(browser, { ...round, questions: others });
    expect(answered.at(-1)?.encounter?.caught).toBe(false);
    const { pokemon } = (
      await browser.send('GET', `/api/children/${child}/pokedex`)
    ).json<PokedexView>();
    expect(pokemon).toMatchObject([{ met: 1, caught: 0 }]);
  });

  it('ends once, however its last two answers arrive', async () => {
    const browser = await harness.family();
    const round = (
      await start(browser, await addChildCorrectedAsTheyGo(browser))
    ).json<RoundView>();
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
    const child = await addChildCorrectedAsTheyGo(browser);
    expect((await start(browser, child, 'alchemy', 1)).statusCode).toBe(400);
    expect((await start(browser, child, 'addition', 99)).statusCode).toBe(400);
    const round = (await start(browser, child)).json<RoundView>();
    expect((await answer(browser, round.questions[0] as QuestionView, 'doce')).statusCode).toBe(
      400,
    );
  });
});

describe('each kind of answer', () => {
  it.each([
    ['a fraction', 'fraction-operations', 2],
    ['a mixed number', 'mixed-numbers', 2],
    ['several numbers', 'lcm-gcd', 3],
    ['a choice', 'comparing-decimals', 1],
    ['an order', 'comparing-fractions', 4],
    ['pairs', 'matching-decimals', 4],
  ])('plays a whole round: %s', async (_, skill, level) => {
    const browser = await harness.family();
    const child = await addChildCorrectedAsTheyGo(browser, 'Peque', 6);
    const round = (await start(browser, child, skill, level)).json<RoundView>();
    const answered = await play(browser, round);
    expect(answered.every(({ question }) => question.solved)).toBe(true);
    expect(answered.at(-1)?.encounter).toMatchObject({ caught: true });
    expect(answered.at(-1)?.encounter?.name).not.toBe('');
  });

  it('gives a choice one try', async () => {
    const browser = await harness.family();
    const child = await addChildCorrectedAsTheyGo(browser, 'Peque', 6);
    const round = (await start(browser, child, 'comparing-decimals', 3)).json<RoundView>();
    const question = round.questions[0] as QuestionView;
    const right = await rightAnswer(question);
    const wrong: Answer = { kind: 'choice', option: 'option' in right ? 1 - right.option : 0 };
    const answered = (await answer(browser, question, wrong)).json<AnsweredView>().question;
    expect(answered).toMatchObject({ solved: false, closed: true });
    expect(answered.solution).toMatchObject({ kind: 'choice' });
    expect((await answer(browser, question, right)).statusCode).toBe(409);
  });

  it('says when a fraction is right but not simplified, and gives another try', async () => {
    const browser = await harness.family();
    const child = await addChildCorrectedAsTheyGo(browser, 'Peque', 6);
    const round = (await start(browser, child, 'equivalent-fractions', 2)).json<RoundView>();
    const question = round.questions[0] as QuestionView;
    const right = await rightAnswer(question);
    if (right.kind !== 'fraction') {
      throw new Error(right.kind);
    }
    const doubled = { ...right, n: String(2 * Number(right.n)), d: String(2 * Number(right.d)) };
    const answered = (await answer(browser, question, doubled)).json<AnsweredView>().question;
    expect(answered).toMatchObject({ solved: false, closed: false });
    expect(answered.attempts[0]).toMatchObject({ verdict: 'almost' });
    expect(answered.attempts[0]?.hint).toContain('simplificar');
  });

  it('refuses one of another kind, or that is not all there', async () => {
    const browser = await harness.family();
    const child = await addChildCorrectedAsTheyGo(browser, 'Peque', 6);
    const round = (await start(browser, child, 'lcm-gcd', 3)).json<RoundView>();
    const question = round.questions[0] as QuestionView;
    for (const given of [
      '12',
      { kind: 'numbers', texts: ['12'] },
      { kind: 'numbers', texts: ['12', 'tres'] },
      { kind: 'choice', option: 0 },
    ] as const) {
      expect((await answer(browser, question, given as Answer)).statusCode).toBe(400);
    }
    const kept = await harness.query('SELECT 1 FROM app.attempts WHERE question_id = $1', [
      question.id,
    ]);
    expect(kept).toHaveLength(0);
  });
});

describe('the Pokémon', () => {
  const pokedexOf = async (browser: Browser, child: string) =>
    (await browser.send('GET', `/api/children/${child}/pokedex`)).json<PokedexView>();
  const companionOf = async (browser: Browser, child: string) =>
    (await browser.send('GET', `/api/children/${child}`)).json<ChildView>().companion;
  const choose = async (browser: Browser, child: string, species: number) =>
    browser.send('POST', `/api/children/${child}/starter`, { species });
  const accompany = async (browser: Browser, child: string, species: number) =>
    browser.send('PUT', `/api/children/${child}/companion`, { species });
  const catchOne = async (browser: Browser, child: string, level = 1) =>
    (await play(browser, (await start(browser, child, 'addition', level)).json<RoundView>())).at(-1)
      ?.encounter;

  it('start with one of three, who keeps the child company', async () => {
    const browser = await harness.family();
    const child = await addChild(browser);
    expect(await pokedexOf(browser, child)).toEqual({ pokemon: [], starterIn: 'kanto' });
    for (const species of [25, 152, 0, '4']) {
      const response = await browser.send('POST', `/api/children/${child}/starter`, { species });
      expect([response.statusCode, response.json()], String(species)).toEqual([
        400,
        { error: 'invalid' },
      ]);
    }
    const chosen = await choose(browser, child, 4);
    expect(chosen.statusCode).toBe(201);
    expect(chosen.json()).toEqual({
      pokemon: [{ species: 4, met: 1, caught: 1 }],
      starterIn: null,
    });
    expect(await companionOf(browser, child)).toBe(4);
    // Only one of them.
    expect((await choose(browser, child, 7)).statusCode).toBe(400);
  });

  it('are chosen once, even with two taps', async () => {
    const browser = await harness.family();
    const child = await addChild(browser);
    const answers = await Promise.all([choose(browser, child, 1), choose(browser, child, 7)]);
    expect(answers.filter(({ statusCode }) => statusCode === 201)).toHaveLength(1);
    expect((await pokedexOf(browser, child)).pokemon).toHaveLength(1);
  });

  it('are all from Kanto at first, none twice, and any caught can keep the child company', async () => {
    const browser = await harness.family();
    const child = await addChild(browser, 'Peque', 1);
    const met: number[] = [];
    for (let level = 1; level <= 5; level += 1) {
      met.push((await catchOne(browser, child, level))?.species ?? 0);
    }
    expect(met.every((species) => species >= 1 && species <= 151)).toBe(true);
    expect(new Set(met).size).toBe(5);
    // The last one caught, until one is chosen.
    expect(await companionOf(browser, child)).toBe(met.at(-1));
    expect((await accompany(browser, child, met[0] ?? 0)).statusCode).toBe(200);
    expect(await companionOf(browser, child)).toBe(met[0]);
    await catchOne(browser, child);
    expect(await companionOf(browser, child)).toBe(met[0]);
    expect((await accompany(browser, child, 151)).statusCode).toBe(400);
    expect(await companionOf(browser, child)).toBe(met[0]);
  });

  it('open the next region with a third of one, and its starters', async () => {
    const browser = await harness.family();
    const child = await addChild(browser);
    // As if they had caught the first fifty.
    await harness.query(
      `WITH played AS (
         INSERT INTO app.rounds (family_id, child_id, kind)
           SELECT family_id, id, 'practice' FROM app.children, generate_series(1, 50) WHERE id = $1
           RETURNING family_id, child_id, id)
       INSERT INTO app.encounters (family_id, child_id, round_id, species, caught)
         SELECT family_id, child_id, id, row_number() OVER (), true FROM played`,
      [child],
    );
    const last = await catchOne(browser, child);
    expect(last).toMatchObject({
      caught: true,
      opened: { name: 'Johto', starters: [152, 155, 158] },
    });
    expect((await catchOne(browser, child))?.opened).toBeUndefined();
    // Whoever hasn't chosen Kanto's does so first.
    expect((await pokedexOf(browser, child)).starterIn).toBe('kanto');
    expect((await choose(browser, child, 1)).json()).toMatchObject({ starterIn: 'johto' });
    expect((await choose(browser, child, 155)).json()).toMatchObject({ starterIn: null });
  });

  it("are nobody else's to choose", async () => {
    const child = await addChild(await harness.family());
    const leo = await harness.family();
    expect((await choose(leo, child, 1)).statusCode).toBe(404);
    expect((await accompany(leo, child, 1)).statusCode).toBe(404);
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
