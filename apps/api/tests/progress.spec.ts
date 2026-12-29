import type {
  AnsweredView,
  ProgressView,
  QuestionView,
  RoundView,
  SkillStateView,
} from '@mathemon/domain/views';

import { SKILLS } from '@mathemon/domain/catalogue/index';
import { type Answer, rightAnswer, solutionSchema } from '@mathemon/domain/grading';
import { afterAll, describe, expect, it } from 'vitest';

import { addChild, type Browser, createHarness } from './fixtures.js';

const harness = createHarness();
afterAll(async () => harness.close());

/** What the exercise knows of a question, which the browser never sees. */
const solutionOf = async (question: QuestionView) => {
  const [row] = await harness.query<{ solution: unknown }>(
    'SELECT solution FROM app.questions WHERE id = $1',
    [question.id],
  );
  return solutionSchema.parse(row?.solution);
};

const start = async (
  browser: Browser,
  child: string,
  skill = 'addition',
  level = 4,
): Promise<RoundView> =>
  (await browser.send('POST', `/api/children/${child}/rounds`, { skill, level })).json<RoundView>();

/** Plays a round, getting the first so many wrong: anyhow or, with a mistake named, those where it can be made. */
const play = async (
  browser: Browser,
  child: string,
  {
    skill = 'addition',
    level = 4,
    wrong = 0,
    mistake = '',
    started,
  }: {
    skill?: string;
    level?: number;
    wrong?: number;
    mistake?: string;
    /** One that was left for later, instead of a new one. */
    started?: RoundView;
  } = {},
): Promise<AnsweredView> => {
  const round = started ?? (await start(browser, child, skill, level));
  let last: AnsweredView | undefined;
  let left = wrong;
  for (const question of round.questions) {
    const solution = await solutionOf(question);
    const known =
      solution.kind === 'number' ? solution.mistakes.find(({ id }) => id === mistake) : undefined;
    const isFailed = left > 0 && (known !== undefined || mistake === '');
    left -= isFailed ? 1 : 0;
    const failed: Answer = { kind: 'number', text: known ? String(known.value.n) : '1' };
    const response = await browser.send('POST', `/api/questions/${question.id}/attempts`, {
      answer: isFailed ? failed : rightAnswer(solution),
      durationMs: 1000,
    });
    last = response.json<AnsweredView>();
  }
  if (!last) {
    throw new Error('An empty round');
  }
  return last;
};

const stateOf = async (
  browser: Browser,
  child: string,
  skill = 'addition',
): Promise<SkillStateView | undefined> =>
  (await browser.send('GET', `/api/children/${child}/skills`))
    .json<{ skills: SkillStateView[] }>()
    .skills.find((state) => state.skill === skill);

const progressOf = async (browser: Browser, child: string): Promise<ProgressView> =>
  (await browser.send('GET', `/api/children/${child}/progress`)).json<ProgressView>();

describe('the level of a skill', () => {
  it('moves with how the rounds go, and says so only when it goes up', async () => {
    const browser = await harness.family();
    const child = await addChild(browser, 'Peque', 2);
    expect(await stateOf(browser, child)).toEqual({
      skill: 'addition',
      level: 4,
      due: false,
      choice: null,
    });
    expect((await play(browser, child)).encounter?.levelUp).toBeUndefined();
    expect((await play(browser, child, { wrong: 1 })).encounter?.levelUp).toBe(5);
    expect(await stateOf(browser, child)).toMatchObject({ level: 5 });
    await play(browser, child, { level: 5, wrong: 6 });
    const down = await play(browser, child, { level: 5, wrong: 6 });
    expect(down.encounter?.levelUp).toBeUndefined();
    expect(await stateOf(browser, child)).toMatchObject({ level: 4 });
    // Other skills go their own way.
    expect(await stateOf(browser, child, 'subtraction')).toMatchObject({ level: 3 });
  });

  it('counts rounds as they end, when one was left for later', async () => {
    const browser = await harness.family();
    const child = await addChild(browser, 'Peque', 2);
    await play(browser, child);
    const started = await start(browser, child);
    await play(browser, child, { wrong: 6 });
    // Good, bad, good: not two good ones in a row, though the last began before the bad one.
    const last = await play(browser, child, { started });
    expect(last.encounter?.levelUp).toBeUndefined();
    expect(await stateOf(browser, child)).toMatchObject({ level: 4 });
  });

  it('is known for every skill', async () => {
    const browser = await harness.family();
    const child = await addChild(browser);
    const { skills } = (await browser.send('GET', `/api/children/${child}/skills`)).json<{
      skills: SkillStateView[];
    }>();
    expect(skills.map(({ skill }) => skill)).toEqual([...SKILLS.keys()]);
  });

  it('is worth going back to three weeks after the last round', async () => {
    const browser = await harness.family();
    const child = await addChild(browser, 'Peque', 2);
    // Rounds end when they do, and nobody can change it: here the database's own check is set aside.
    await play(browser, child);
    expect(await stateOf(browser, child)).toMatchObject({ due: false });
    await harness.query(
      `WITH off AS (SELECT set_config('session_replication_role', 'replica', true))
       UPDATE app.rounds SET finished_at = now() - interval '22 days' FROM off WHERE child_id = $1`,
      [child],
    );
    expect(await stateOf(browser, child)).toMatchObject({ due: true });
  });
});

describe("the family's page", () => {
  it('tells how each skill goes, and the mistakes that keep coming back, with examples', async () => {
    const browser = await harness.family();
    const child = await addChild(browser, 'Peque', 2);
    // Two digits, carrying.
    await play(browser, child, { wrong: 3, mistake: 'forgot-carry' });
    await play(browser, child, { skill: 'subtraction', level: 3, wrong: 1 });
    const { skills, mistakes } = await progressOf(browser, child);
    expect(skills).toEqual([
      expect.objectContaining({ skill: 'subtraction', level: 3, rounds: 1, recent: 90 }),
      {
        skill: 'addition',
        level: 4,
        rounds: 1,
        lastAt: expect.any(String) as string,
        recent: 70,
        before: null,
      },
    ]);
    // What happened once isn't one that comes back.
    expect(mistakes).toHaveLength(1);
    expect(mistakes[0]).toMatchObject({ skill: 'addition', mistake: 'forgot-carry', times: 3 });
    expect(mistakes[0]?.examples).toHaveLength(3);
    for (const { answer, solution } of mistakes[0]?.examples ?? []) {
      expect(solution).not.toHaveProperty('mistakes');
      expect(answer).not.toEqual(rightAnswer(solution));
    }
  });

  it('compares the latest rounds with the ones before', async () => {
    const browser = await harness.family();
    const child = await addChild(browser, 'Peque', 2);
    for (const wrong of [4, 4, 1, 1, 1, 1, 1]) {
      await play(browser, child, { level: 1, wrong });
    }
    expect((await progressOf(browser, child)).skills).toMatchObject([
      { rounds: 7, recent: 90, before: 60 },
    ]);
  });
});

describe('what a family says of a skill', () => {
  const say = async (browser: Browser, child: string, skill: string, choice: unknown) =>
    browser.send('PUT', `/api/children/${child}/skills/${skill}`, { choice });

  it('is kept, changed and taken back, for that child alone', async () => {
    const browser = await harness.family();
    const [child, other] = [await addChild(browser), await addChild(browser, 'Mayor')];
    expect((await say(browser, child, 'addition', 'pinned')).statusCode).toBe(200);
    expect(await stateOf(browser, child)).toMatchObject({ choice: 'pinned' });
    expect(await stateOf(browser, other)).toMatchObject({ choice: null });
    await say(browser, child, 'addition', 'hidden');
    expect(await stateOf(browser, child)).toMatchObject({ choice: 'hidden' });
    await say(browser, child, 'addition', null);
    expect(await stateOf(browser, child)).toMatchObject({ choice: null });
  });

  it('is only of the skills there are', async () => {
    const browser = await harness.family();
    const child = await addChild(browser);
    expect((await say(browser, child, 'alchemy', 'pinned')).statusCode).toBe(400);
    expect((await say(browser, child, 'addition', 'loved')).statusCode).toBe(400);
  });
});
