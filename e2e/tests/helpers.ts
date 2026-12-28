import { AxeBuilder } from '@axe-core/playwright';
import { test as base, expect, type Page } from '@playwright/test';
import { randomInt, randomUUID } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { MAIL_FOLDER } from '../env.ts';

export const PASSWORD = 'una frase de ejemplo';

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

/** The link in the last email sent to an address. */
export const linkSentTo = async (email: string): Promise<string> => {
  let link: string | undefined;
  await expect(async () => {
    const files = (await readdir(MAIL_FOLDER)).toSorted();
    const mail = await Promise.all(
      files.map(
        async (file) =>
          JSON.parse(await readFile(join(MAIL_FOLDER, file), 'utf8')) as {
            to: string;
            text: string;
          },
      ),
    );
    link = /https?:\/\/\S+#token=\S+/.exec(
      mail.findLast(({ to }) => to === email)?.text ?? '',
    )?.[0];
    expect(link).toBeDefined();
  }).toPass({ timeout: 5000 });
  return link ?? '';
};

/** Signs a new family up through the app, up to choosing who plays. */
export const signUp = async (page: Page, email = newEmail()): Promise<string> => {
  await page.goto('/registro');
  await page.getByLabel('Correo electrónico').fill(email);
  await page.getByLabel('Contraseña').fill(PASSWORD);
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Crear la cuenta' }).click();
  await expect(page.getByRole('heading', { name: 'Mira tu correo' })).toBeVisible();
  await page.goto(await linkSentTo(email));
  await page.getByRole('button', { name: 'Confirmar y entrar' }).click();
  await expect(page.getByRole('heading', { name: 'Añade a quien va a jugar' })).toBeVisible();
  return email;
};

export const addFirstChild = async (page: Page, nickname: string, year: string): Promise<void> => {
  await page.getByLabel('Apodo').fill(nickname);
  await page.getByLabel('Curso').selectOption({ label: year });
  await page.getByRole('button', { name: 'Añadir' }).click();
  await page.getByRole('link', { name: nickname }).click();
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

/** Nothing axe finds wrong, to WCAG 2.2 AA, and nothing wider than the screen. */
export const expectAccessible = async (page: Page): Promise<void> => {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(
    violations.map(({ id, nodes }) => `${id}: ${nodes.map(({ html }) => html).join(' | ')}`),
  ).toEqual([]);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0);
};
