import { AxeBuilder } from '@axe-core/playwright';
import { CATALOGUE } from '@mathemon/domain/catalogue/index';
import { type Answer, rightAnswer, solutionSchema } from '@mathemon/domain/grading';
import { test as base, expect, type Locator, type Page } from '@playwright/test';
import { randomInt, randomUUID } from 'node:crypto';
import pg from 'pg';

import { urls } from '../env.ts';

/** Each test is a visitor of its own, and fails if a page breaks or its security policy blocks something. */
export const test = base.extend<{ page: Page }>({
  page: async ({ page, context }, run) => {
    await context.setExtraHTTPHeaders({
      'x-e2e-client': `2001:db8:${randomInt(0x10000).toString(16)}:${randomInt(0x10000).toString(16)}::1`,
    });
    const problems: string[] = [];
    page.on('pageerror', (error) => problems.push(error.message));
    page.on('console', (message) => {
      // A refused request logs itself; the test looks at what the page says about it.
      if (message.type() === 'error' && !message.text().startsWith('Failed to load resource')) {
        problems.push(message.text());
      }
    });
    await run(page);
    expect(problems).toEqual([]);
  },
});

export const newEmail = (): string => `familia-${randomUUID()}@example.test`;

/** Presses the app's button and, on the page that stands in for Google's, says who they are. */
export const continueWithGoogle = async (page: Page, email: string): Promise<void> => {
  await page.getByRole('button', { name: 'Continuar con Google' }).click();
  await page.getByLabel('Correo').fill(email);
  await page.getByRole('button', { name: 'Continuar' }).click();
};

/** Prints the round on the page, and leaves the page as the paper is: what's between the margins of an A4. */
export const print = async (page: Page): Promise<Locator> => {
  await page.evaluate(() => {
    // There's no printer, and nobody to close its dialog.
    window.print = () => undefined;
  });
  await page.getByRole('button', { name: 'Imprimir' }).click();
  await page.setViewportSize({ width: 703, height: 1032 });
  await page.emulateMedia({ media: 'print' });
  return page.locator('[data-paper]');
};

/** Prints the round on the page: every question is there, and none goes past its half of the paper. */
export const expectToFitOnPaper = async (page: Page): Promise<void> => {
  const screen = page.viewportSize();
  const paper = await print(page);
  for (let number = 1; number <= 10; number += 1) {
    await expect(paper.getByText(`${number}.`, { exact: true })).toBeVisible();
  }
  const outside = await paper.evaluate((sheet) =>
    [...sheet.querySelectorAll(':scope > div > *')].flatMap((half) => {
      const { right } = half.getBoundingClientRect();
      return [...half.querySelectorAll('*')]
        .filter((element) => element.getBoundingClientRect().right > right + 1)
        .map((element) => element.outerHTML.slice(0, 200));
    }),
  );
  expect(outside).toEqual([]);
  await page.emulateMedia({ media: null });
  if (screen) {
    await page.setViewportSize(screen);
  }
};

/** A new family's first time, up to adding who plays. */
export const signUp = async (page: Page, email = newEmail()): Promise<string> => {
  await page.goto('/entrar');
  await continueWithGoogle(page, email);
  await expect(page.getByRole('heading', { name: 'Añade a quien va a jugar' })).toBeVisible();
  return email;
};

const query = async <Row extends pg.QueryResultRow>(
  text: string,
  values: readonly unknown[],
): Promise<Row[]> => {
  const client = new pg.Client({ connectionString: urls().superuserHere });
  await client.connect();
  const { rows } = await client.query<Row>(text, [...values]);
  await client.end();
  return rows;
};

/** As if they had signed in an hour ago, which no test can wait for. */
export const signedInAnHourAgo = async (email: string): Promise<void> => {
  await query(
    `UPDATE auth.sessions s SET created_at = now() - interval '1 hour'
       FROM auth.users u WHERE u.id = s.user_id AND u.email = $1`,
    [email],
  );
};

const TOPICS = CATALOGUE.flatMap(({ topics }) => topics);

/** From the child's page, goes to the topic a skill is in, unless the skill is already there. */
const showSkill = async (page: Page, name: string): Promise<void> => {
  const start = page.getByRole('button', { name: `Empezar: ${name}`, exact: true });
  const topic = TOPICS.find(({ skills }) => skills.some((skill) => skill.name === name));
  const link = page.getByRole('link', { name: topic?.name ?? '', exact: true });
  await expect(start.or(link)).toBeVisible();
  if (await link.isVisible()) {
    await link.click();
  }
  await expect(start).toBeVisible();
};

/** Starts a round of a skill at the level its tile offers. */
export const startSkill = async (page: Page, name: string): Promise<void> => {
  await showSkill(page, name);
  await page.getByRole('button', { name: `Empezar: ${name}`, exact: true }).click();
  await expect(page.getByText('Pregunta 1 de 10')).toBeAttached();
};

/** Starts a round of a skill at a level, whatever its school year. */
export const startLevel = async (page: Page, name: string, level: number): Promise<void> => {
  await showSkill(page, name);
  await page.getByRole('button', { name: new RegExp(`^Nivel \\d+ de ${name}:`) }).click();
  await page.getByRole('button', { name: `Empezar el nivel ${level}:` }).click();
  await expect(page.getByText('Pregunta 1 de 10')).toBeAttached();
};

/** What to answer to a question of the round on the page, which only the database knows. */
export const lookUp = async (page: Page, position: number): Promise<Answer> => {
  const [row] = await query<{ solution: unknown }>(
    'SELECT solution FROM app.questions WHERE round_id = $1 AND position = $2',
    [new URL(page.url()).pathname.split('/').at(-1), position],
  );
  return rightAnswer(solutionSchema.parse(row?.solution));
};

/** A number that can't be right: with a fixed one, now and then it is. */
export const wrongInstead = (right: Answer): Answer => {
  if (right.kind !== 'number') {
    throw new Error(`No wrong answer for a ${right.kind}`);
  }
  return { ...right, text: `${right.text}1` };
};

/** Writes, chooses or places an answer, and sends it. What's written goes from box to box with Enter. */
export const give = async (page: Page, answer: Answer): Promise<void> => {
  const write = async (texts: readonly string[]): Promise<void> => {
    for (const text of texts) {
      await page.keyboard.type(text);
      await page.keyboard.press('Enter');
    }
  };
  switch (answer.kind) {
    case 'number':
      return write([answer.text]);
    case 'fraction':
      return write([answer.whole, answer.n, answer.d].filter((text) => text !== undefined));
    case 'numbers':
      return write(answer.texts);
    case 'choice':
      await page.getByRole('radio').nth(answer.option).check();
      return page.keyboard.press('Enter');
    case 'place': {
      const items = page.getByRole('group').getByRole('button').and(page.locator(':not(li *)'));
      for (const item of answer.items) {
        await items.nth(item).click();
      }
      return page
        .getByRole('button', { name: /^(Comprobar|Siguiente|Entregar|¡Atacar!|¡Esquivar!)$/ })
        .click();
    }
  }
};

const childOf = (page: Page): string | undefined => new URL(page.url()).pathname.split('/')[2];

/** From the next round on, each answer of the child whose page this is gets corrected as it's given. */
export const correctAsTheyGo = async (page: Page, tries: number): Promise<void> => {
  await query(`UPDATE app.children SET correction = 'each', tries = $2 WHERE id = $1`, [
    childOf(page),
    tries,
  ]);
};

/** As if every round of the child whose page this is had ended a month ago, which the database never lets anyone say. */
export const playedAMonthAgo = async (page: Page): Promise<void> => {
  await query(
    `WITH off AS (SELECT set_config('session_replication_role', 'replica', true))
     UPDATE app.rounds SET finished_at = now() - interval '30 days' FROM off WHERE child_id = $1`,
    [childOf(page)],
  );
};

/** As if the child whose page this is had finished so many rounds of a level, with so many of the ten right. */
export const practised = async (
  page: Page,
  {
    rounds,
    right,
    skill = 'addition',
    level = 4,
  }: { rounds: number; right: number; skill?: string; level?: number },
): Promise<void> => {
  await query(
    `WITH played AS (
       INSERT INTO app.rounds (family_id, child_id, kind)
         SELECT family_id, id, 'practice' FROM app.children, generate_series(1, $2::int) WHERE id = $1
         RETURNING family_id, child_id, id),
     asked AS (
       INSERT INTO app.questions (family_id, child_id, round_id, position, skill, level, exercise, exercise_version,
                                  seed, prompt, response, solution)
         SELECT family_id, child_id, id, n, $3, $4::int, $3, 1, '', '[]',
                '{"kind":"number","decimals":false}', '{"kind":"number","value":"5"}'
           FROM played, generate_series(1, 10) n
         RETURNING family_id, child_id, id, position)
     INSERT INTO app.attempts (family_id, child_id, question_id, number, answer, verdict, duration_ms)
       SELECT family_id, child_id, id, 1, '{"kind":"number","text":"5"}',
              CASE WHEN position <= $5::int THEN 'correct' ELSE 'incorrect' END::app.verdict, 1000
         FROM asked`,
    [childOf(page), rounds, skill, level, right],
  );
  // What turned up is the one they have already, whatever they got right.
  await query(
    `INSERT INTO app.encounters (family_id, child_id, round_id, species, caught, part)
       SELECT r.family_id, r.child_id, r.id, 1, $2::int = 10, $2::int >= 5 FROM app.rounds r
        WHERE r.child_id = $1 AND r.finished_at IS NULL
          AND EXISTS (SELECT FROM app.questions q WHERE q.round_id = r.id)`,
    [childOf(page), right],
  );
  // Once finished, a round takes no more answers.
  await query(
    `UPDATE app.rounds r SET finished_at = now()
      WHERE child_id = $1 AND finished_at IS NULL
        AND EXISTS (SELECT FROM app.questions q WHERE q.round_id = r.id)`,
    [childOf(page)],
  );
};

/** As if the time of the battle on the page had gone by, which no test can wait for. */
export const letTimeGoBy = async (page: Page, seconds: number): Promise<void> => {
  await query(
    `WITH off AS (SELECT set_config('session_replication_role', 'replica', true))
     UPDATE app.questions SET asked_at = asked_at - make_interval(secs => $2) FROM off
      WHERE round_id = $1`,
    [new URL(page.url()).pathname.split('/').at(-1), seconds],
  );
};

/** As if the child whose page this is had caught the first so many of Kanto. */
export const catchFirst = async (page: Page, count: number): Promise<void> => {
  await query(
    `WITH played AS (
       INSERT INTO app.rounds (family_id, child_id, kind)
         SELECT family_id, id, 'practice' FROM app.children, generate_series(1, $2::int) WHERE id = $1
         RETURNING family_id, child_id, id)
     INSERT INTO app.encounters (family_id, child_id, round_id, species, caught)
       SELECT family_id, child_id, id, row_number() OVER (), true FROM played`,
    [childOf(page), count],
  );
};

/** Answers a whole round from the exercise's own solutions, but for the first so many, which are wrong. */
export const playRound = async (page: Page, wrong = 0): Promise<void> => {
  for (let position = 1; position <= 10; position += 1) {
    await expect(page.getByText(`Pregunta ${position} de 10`)).toBeAttached();
    const right = await lookUp(page, position);
    await give(page, position <= wrong ? wrongInstead(right) : right);
  }
};

/** Adds who plays, and chooses their first Pokémon: Bulbasaur. */
export const addFirstChild = async (page: Page, nickname: string, year: string): Promise<void> => {
  await page.getByLabel('Apodo').fill(nickname);
  await page.getByLabel('Curso').selectOption({ label: year });
  await page.getByLabel('Soy mayor de edad').check();
  await page.getByRole('button', { name: 'Añadir' }).click();
  await page.getByRole('link', { name: nickname }).click();
  await page.getByRole('button', { name: 'Bulbasaur' }).click();
  await expect(page.getByText('¿Qué practicamos?')).toBeVisible();
  await expect(page.getByRole('heading', { name: `¡Hola, ${nickname}!` })).toBeVisible();
};

const WORK: Readonly<Record<string, (a: number, b: number) => number>> = {
  '+': (a, b) => a + b,
  '−': (a, b) => a - b,
  '×': (a, b) => a * b,
  ':': (a, b) => a / b,
};

/** Where the answer goes; its label says the question. */
export const answerBox = (page: Page) => page.getByRole('textbox', { name: 'Tu respuesta' });

/** Works out the question on the page, from what a screen reader says it is. */
export const workOut = async (page: Page): Promise<number> => {
  const label = (await answerBox(page).getAttribute('aria-label')) ?? '';
  // "47 + 38. Tu respuesta"
  const [a, sign, b] = label.split(/ ([+−×:]) /);
  const number = (text = ''): number => Number(text.replaceAll(/\D/g, ''));
  const work = WORK[sign ?? ''];
  if (!work) {
    throw new Error(`Not a question this test can work out: ${label}`);
  }
  return work(number(a), number(b));
};

/** Nothing axe finds wrong, to WCAG 2.2 AA, on light and on dark, and nothing wider than the screen. */
export const expectAccessible = async (page: Page): Promise<void> => {
  // Going from one page to another, Next puts the title a moment after the rest.
  await expect(page).toHaveTitle(/./);
  for (const colorScheme of ['dark', 'light'] as const) {
    // Without the transitions, which would be measured half way.
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(
      violations.map(({ id, nodes }) => `${id}: ${nodes.map(({ html }) => html).join(' | ')}`),
      `on ${colorScheme}`,
    ).toEqual([]);
  }
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0);
};
