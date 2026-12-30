import type {
  BattlesView,
  BattleView,
  HistoryPage,
  PokedexView,
  RoundView,
  SkillStateView,
} from '@mathemon/domain/views';

import { type Answer, rightAnswer, solutionSchema } from '@mathemon/domain/grading';
import { speciesOf } from '@mathemon/domain/pokemon/species';
import { afterAll, describe, expect, it } from 'vitest';

import { addChild, type Browser, createHarness } from './fixtures.js';

const harness = createHarness();
afterAll(async () => harness.close());

const BULBASAUR = 1;
const WRONG: Answer = { kind: 'number', text: '1' };

/** A child with a Pokémon to fight with. */
const newFighter = async (browser: Browser, schoolYear = 3): Promise<string> => {
  const child = await addChild(browser, 'Peque', schoolYear);
  await browser.send('POST', `/api/children/${child}/starter`, { species: BULBASAUR });
  return child;
};

const start = async (
  browser: Browser,
  child: string,
  { skill = 'addition', fighter = BULBASAUR } = {},
) => browser.send('POST', `/api/children/${child}/battles`, { skill, fighter });

const right = async (question: string): Promise<Answer> => {
  const [row] = await harness.query<{ solution: unknown }>(
    'SELECT solution FROM app.questions WHERE id = $1',
    [question],
  );
  return rightAnswer(solutionSchema.parse(row?.solution));
};

const post = async (browser: Browser, battle: string, what: string, body: object = {}) =>
  browser.send('POST', `/api/battles/${battle}/${what}`, body);

/** As if everything in a battle had happened so long before, which nobody can say through the API. */
const waitFor = async (battle: string, seconds: number): Promise<void> => {
  await harness.query(
    `WITH off AS (SELECT set_config('session_replication_role', 'replica', true)),
          before AS (SELECT make_interval(secs => $2) AS by FROM off),
          ended AS (UPDATE app.rounds SET finished_at = finished_at - by FROM before WHERE id = $1),
          answered AS (UPDATE app.attempts a SET answered_at = answered_at - by FROM before, app.questions q
                        WHERE q.id = a.question_id AND q.round_id = $1)
     UPDATE app.questions SET asked_at = asked_at - by FROM before WHERE round_id = $1`,
    [battle, seconds],
  );
};

/** Takes a turn, with the first move there is, and answers it. */
const turn = async (browser: Browser, battle: BattleView, isRight: boolean) => {
  const [move] = battle.moves;
  const { question } = (await post(browser, battle.id, 'turns', { move })).json<BattleView>();
  if (!question) {
    throw new Error('Nothing asked');
  }
  const answered = await post(browser, battle.id, 'answers', {
    question: question.id,
    answer: isRight ? await right(question.id) : WRONG,
    durationMs: 1000,
  });
  return answered.json<BattleView>();
};

const fight = async (browser: Browser, battle: BattleView, isRight: boolean) => {
  let now = battle;
  while (now.end === null) {
    now = await turn(browser, now, isRight);
  }
  return now;
};

/** Finishes a round of practice, with the last so many wrong. */
const practise = async (browser: Browser, child: string, wrong = 0) => {
  const round = (
    await browser.send('POST', `/api/children/${child}/rounds`, { skill: 'addition', level: 4 })
  ).json<RoundView>();
  let last;
  for (const { id, position } of round.questions) {
    last = await browser.send('POST', `/api/questions/${id}/attempts`, {
      answer: position > round.questions.length - wrong ? WRONG : await right(id),
      durationMs: 1000,
    });
  }
  return last?.json<{ encounter: { balls: object } }>().encounter.balls;
};

/** How many times a child has met and caught one of them, which can be their first. */
const inPokedex = async (browser: Browser, child: string, species: number) => {
  const { pokemon } = (
    await browser.send('GET', `/api/children/${child}/pokedex`)
  ).json<PokedexView>();
  const { met = 0, caught = 0 } = pokemon.find((each) => each.species === species) ?? {};
  return { met, caught };
};

const ready = async (browser: Browser, child: string): Promise<BattlesView> =>
  (await browser.send('GET', `/api/children/${child}/battles`)).json<BattlesView>();

describe('a battle', () => {
  it('goes in turns until one side is beaten, and tells nothing before its time', async () => {
    const browser = await harness.family();
    const child = await newFighter(browser);
    const started = await start(browser, child);
    expect(started.statusCode).toBe(201);
    const battle = started.json<BattleView>();
    expect(battle).toMatchObject({
      childId: child,
      skill: 'addition',
      level: 6,
      child: { species: BULBASAUR, name: 'Bulbasaur', lives: 3, attack: 'Látigo Cepa' },
      rival: { lives: 5 },
      moves: ['attack', 'strong'],
      question: null,
      last: null,
      end: null,
    });
    expect(await ready(browser, child)).toMatchObject({ current: battle.id });

    const asked = (await post(browser, battle.id, 'turns', { move: 'strong' })).json<BattleView>();
    expect(asked).toMatchObject({ moves: [], question: { move: 'strong', position: 1 } });
    // The next level's, with its time.
    expect(asked.question?.clock).toEqual({ totalMs: 60_000, leftMs: 60_000 });
    expect(JSON.stringify(asked)).not.toMatch(/solution|mistakes|seed/);
    expect(
      JSON.stringify((await browser.send('GET', `/api/battles/${battle.id}`)).json()),
    ).not.toMatch(/solution|mistakes|seed/);
    // One question at a time.
    expect((await post(browser, battle.id, 'turns', { move: 'attack' })).statusCode).toBe(409);

    const hit = (
      await post(browser, battle.id, 'answers', {
        question: asked.question?.id,
        answer: await right(asked.question?.id ?? ''),
        durationMs: 1000,
      })
    ).json<BattleView>();
    expect(hit).toMatchObject({
      rival: { lives: 3 },
      moves: ['defend'],
      last: { move: 'strong', outcome: 'right', question: { solved: true, closed: true } },
    });
    // Only what's its turn.
    for (const move of ['attack', 'strong', 'run']) {
      expect((await post(browser, battle.id, 'turns', { move })).statusCode).toBe(
        move === 'run' ? 400 : 409,
      );
    }
    const hurt = await turn(browser, hit, false);
    expect(hurt).toMatchObject({ child: { lives: 2 }, moves: ['attack'] });
    expect(hurt.last?.question.solution).toBeDefined();

    const over = await fight(browser, hurt, true);
    expect(over).toMatchObject({ rival: { lives: 0 }, moves: [], question: null });
    expect(over.end).toMatchObject({ won: true, rival: 'gone' });
    expect(over.end?.turns).toHaveLength(7);
    expect((await post(browser, battle.id, 'turns', { move: 'defend' })).statusCode).toBe(409);
    expect(await ready(browser, child)).toMatchObject({ current: null });
  });

  it('is lost with the last heart, and the wild one leaves', async () => {
    const browser = await harness.family();
    const child = await newFighter(browser);
    const battle = (await start(browser, child)).json<BattleView>();
    const { species } = battle.rival;
    const before = await inPokedex(browser, child, species);
    expect(await fight(browser, battle, false)).toMatchObject({
      child: { lives: 0 },
      end: { won: false, rival: 'gone', isNew: before.caught === 0 },
    });
    expect(await inPokedex(browser, child, species)).toEqual({ ...before, met: before.met + 1 });
  });

  it('can be run away from, which is losing it', async () => {
    const browser = await harness.family();
    const child = await newFighter(browser);
    const battle = (await start(browser, child)).json<BattleView>();
    await post(browser, battle.id, 'turns', { move: 'attack' });
    expect((await post(browser, battle.id, 'flight')).json()).toMatchObject({
      question: null,
      end: { won: false, rival: 'gone', turns: [] },
    });
    expect((await post(browser, battle.id, 'flight')).statusCode).toBe(409);
    expect((await start(browser, child)).statusCode).toBe(201);
  });

  it('is one at a time, with a Pokémon they have and a skill there is', async () => {
    const browser = await harness.family();
    const child = await newFighter(browser);
    expect((await start(browser, child, { fighter: 25 })).statusCode).toBe(400);
    expect((await start(browser, child, { skill: 'alchemy' })).statusCode).toBe(400);
    const both = await Promise.all([start(browser, child), start(browser, child)]);
    expect(both.map(({ statusCode }) => statusCode).toSorted((a, b) => a - b)).toEqual([201, 409]);
  });

  it('meets a common one', async () => {
    const browser = await harness.family();
    const { rival } = (await start(browser, await newFighter(browser))).json<BattleView>();
    expect(speciesOf(rival.species)).toMatchObject({ name: rival.name, legendary: false });
    expect(speciesOf(rival.species)?.evolvesFrom).toBeUndefined();
  });
});

describe('the clock of a battle', () => {
  it('makes a late answer as good as wrong, though it is kept', async () => {
    const browser = await harness.family();
    const battle = (await start(browser, await newFighter(browser))).json<BattleView>();
    const { question } = (
      await post(browser, battle.id, 'turns', { move: 'attack' })
    ).json<BattleView>();
    const seconds = (question?.clock?.totalMs ?? 0) / 1000;
    // On its way when the time ran out: it still counts.
    await waitFor(battle.id, seconds + 1);
    expect((await browser.send('GET', `/api/battles/${battle.id}`)).json()).toMatchObject({
      question: { clock: { leftMs: 0 } },
    });
    await waitFor(battle.id, 5);
    const late = await post(browser, battle.id, 'answers', {
      question: question?.id,
      answer: await right(question?.id ?? ''),
      durationMs: 1000,
    });
    expect(late.json()).toMatchObject({
      rival: { lives: 5 },
      last: { outcome: 'late', question: { solved: true } },
      moves: ['defend'],
    });
  });

  it('goes on without an answer once the time is up, and not before', async () => {
    const browser = await harness.family();
    const battle = (await start(browser, await newFighter(browser))).json<BattleView>();
    let now = battle;
    // Three attacks and three defences with nothing answered: that's every heart.
    for (let count = 0; count < 6; count += 1) {
      const [move] = now.moves;
      const asked = (await post(browser, battle.id, 'turns', { move })).json<BattleView>();
      expect((await post(browser, battle.id, 'late')).json()).toMatchObject({
        question: { id: asked.question?.id },
      });
      await waitFor(battle.id, 200);
      now = (await post(browser, battle.id, 'late')).json<BattleView>();
      expect(now.last).toMatchObject({ outcome: 'late', question: { closed: true, attempts: [] } });
      expect(now.last?.question.solution).toBeDefined();
    }
    expect(now).toMatchObject({ child: { lives: 0 }, end: { won: false, rival: 'gone' } });
  });

  it('ends the battle even if the time of its last turn runs out with the page closed', async () => {
    const browser = await harness.family();
    const child = await newFighter(browser);
    let now = (await start(browser, child)).json<BattleView>();
    while (now.child.lives > 1 || now.moves[0] !== 'defend') {
      now = await turn(browser, now, false);
    }
    await post(browser, now.id, 'turns', { move: 'defend' });
    await waitFor(now.id, 300);
    expect((await browser.send('GET', `/api/battles/${now.id}`)).json()).toMatchObject({
      child: { lives: 0 },
      end: { won: false, rival: 'gone' },
    });
    expect(await ready(browser, child)).toMatchObject({ current: null });
  });

  it('stops when the battle does', async () => {
    const browser = await harness.family();
    const battle = (await start(browser, await newFighter(browser))).json<BattleView>();
    const hurt = await turn(browser, battle, false);
    await post(browser, battle.id, 'turns', { move: hurt.moves[0] });
    const fled = (await post(browser, battle.id, 'flight')).json<BattleView>();
    expect(fled).toMatchObject({ child: { lives: 3 }, end: { turns: [{ outcome: 'wrong' }] } });
    await waitFor(battle.id, 300);
    const later = (await browser.send('GET', `/api/battles/${battle.id}`)).json<BattleView>();
    expect(later.child.lives).toBe(3);
    expect(later.end?.turns).toHaveLength(1);
  });

  it('is not there when the family stops it', async () => {
    const browser = await harness.family();
    const child = await newFighter(browser);
    const changed = await browser.send('PUT', `/api/children/${child}/battle-clock`, {
      battleClock: false,
    });
    expect(changed.json()).toMatchObject({ battleClock: false });
    const battle = (await start(browser, child)).json<BattleView>();
    const asked = (await post(browser, battle.id, 'turns', { move: 'attack' })).json<BattleView>();
    expect(asked.question?.clock).toBeNull();
    await waitFor(battle.id, 100_000);
    expect((await post(browser, battle.id, 'late')).json()).toMatchObject({
      question: { id: asked.question?.id },
    });
    for (const battleClock of ['no', null, 1]) {
      const refused = await browser.send('PUT', `/api/children/${child}/battle-clock`, {
        battleClock,
      });
      expect(refused.statusCode).toBe(400);
    }
  });
});

describe('the Poké Balls', () => {
  it('are made a part at a time, in rounds with at least half right', async () => {
    const browser = await harness.family();
    const child = await newFighter(browser);
    expect(await practise(browser, child, 5)).toEqual({
      balls: 0,
      parts: 1,
      earned: true,
      needed: 5,
    });
    expect(await practise(browser, child, 6)).toEqual({
      balls: 0,
      parts: 1,
      earned: false,
      needed: 5,
    });
    expect(await practise(browser, child, 1)).toEqual({
      balls: 0,
      parts: 2,
      earned: true,
      needed: 5,
    });
    expect(await practise(browser, child, 1)).toEqual({
      balls: 1,
      parts: 0,
      earned: true,
      needed: 5,
    });
    expect(await ready(browser, child)).toEqual({ balls: { balls: 1, parts: 0 }, current: null });
  });

  it('catch the one that was beaten when they are thrown, once each', async () => {
    const browser = await harness.family();
    const child = await newFighter(browser);
    for (let count = 0; count < 3; count += 1) {
      await practise(browser, child, 1);
    }
    const won = await fight(browser, (await start(browser, child)).json<BattleView>(), true);
    expect(won).toMatchObject({ balls: { balls: 1 }, end: { won: true, rival: 'waiting' } });
    const { species } = won.rival;
    const before = await inPokedex(browser, child, species);
    // Two taps at once are one throw.
    const throws = await Promise.all([
      post(browser, won.id, 'ball', { throw: true }),
      post(browser, won.id, 'ball', { throw: true }),
    ]);
    expect(throws.map(({ statusCode }) => statusCode).toSorted((a, b) => a - b)).toEqual([
      200, 409,
    ]);
    expect((await browser.send('GET', `/api/battles/${won.id}`)).json()).toMatchObject({
      balls: { balls: 0, parts: 0 },
      end: { rival: 'caught' },
    });
    expect(await inPokedex(browser, child, species)).toEqual({
      met: before.met + 1,
      caught: before.caught + 1,
    });
  });

  it('can be kept for another, and are not spent by losing', async () => {
    const browser = await harness.family();
    const child = await newFighter(browser);
    for (let count = 0; count < 3; count += 1) {
      await practise(browser, child, 1);
    }
    await fight(browser, (await start(browser, child)).json<BattleView>(), false);
    const won = await fight(browser, (await start(browser, child)).json<BattleView>(), true);
    expect((await post(browser, won.id, 'ball', { throw: false })).json()).toMatchObject({
      balls: { balls: 1 },
      end: { rival: 'gone' },
    });
    expect((await post(browser, won.id, 'ball', { throw: true })).statusCode).toBe(409);
  });

  it('are not thrown at one that was not beaten, or without having any', async () => {
    const browser = await harness.family();
    const child = await newFighter(browser);
    const battle = (await start(browser, child)).json<BattleView>();
    expect((await post(browser, battle.id, 'ball', { throw: true })).statusCode).toBe(409);
    const won = await fight(browser, battle, true);
    expect(won.end?.rival).toBe('gone');
    expect((await post(browser, won.id, 'ball', { throw: true })).statusCode).toBe(409);
  });
});

describe('what a battle is to the rest', () => {
  it('is in the history, but says nothing of the level', async () => {
    const browser = await harness.family();
    const child = await newFighter(browser, 2);
    const won = await fight(browser, (await start(browser, child)).json<BattleView>(), true);
    await fight(browser, (await start(browser, child)).json<BattleView>(), false);
    await practise(browser, child, 5);
    const { rounds } = (
      await browser.send('GET', `/api/children/${child}/history`)
    ).json<HistoryPage>();
    expect(rounds.map(({ battle }) => battle)).toEqual([null, { won: false }, { won: true }]);
    expect(rounds[2]).toMatchObject({ id: won.id, skill: 'addition', level: 4 });
    const { skills } = (await browser.send('GET', `/api/children/${child}/skills`)).json<{
      skills: SkillStateView[];
    }>();
    expect(skills.find(({ skill }) => skill === 'addition')).toMatchObject({ level: 4 });
  });

  it('is not a round of practice, whichever way it is asked for', async () => {
    const browser = await harness.family();
    const battle = (await start(browser, await newFighter(browser))).json<BattleView>();
    const { question } = (
      await post(browser, battle.id, 'turns', { move: 'attack' })
    ).json<BattleView>();
    expect((await browser.send('GET', `/api/rounds/${battle.id}`)).statusCode).toBe(404);
    const answered = await browser.send('POST', `/api/questions/${question?.id ?? ''}/attempts`, {
      answer: await right(question?.id ?? ''),
      durationMs: 1000,
    });
    expect(answered.statusCode).toBe(404);
  });

  it("is nobody else's", async () => {
    const [ana, leo] = [await harness.family(), await harness.family()];
    const child = await newFighter(ana);
    const battle = (await start(ana, child)).json<BattleView>();
    await newFighter(leo);
    const tries = [
      await start(leo, child),
      await leo.send('GET', `/api/children/${child}/battles`),
      await leo.send('PUT', `/api/children/${child}/battle-clock`, { battleClock: false }),
      await leo.send('GET', `/api/battles/${battle.id}`),
      await post(leo, battle.id, 'turns', { move: 'attack' }),
      await post(leo, battle.id, 'late'),
      await post(leo, battle.id, 'flight'),
      await post(leo, battle.id, 'ball', { throw: true }),
    ];
    expect(tries.map(({ statusCode }) => statusCode)).toEqual(tries.map(() => 404));
    expect((await ana.send('GET', `/api/battles/${battle.id}`)).json()).toMatchObject({
      end: null,
    });
  });
});
