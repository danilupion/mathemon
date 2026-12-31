import { expect, type Page } from '@playwright/test';

import {
  addFirstChild,
  correctAsTheyGo,
  expectAccessible,
  expectToFitOnPaper,
  give,
  lookUp,
  signUp,
  startLevel,
  test,
} from './helpers.ts';

/** One level for each kind of answer and each figure. */
const LEVELS = [
  ['a number in words', 'Problemas de m.c.m. y m.c.d.', 1],
  ['a gap', 'Fracciones equivalentes', 1],
  ['a fraction', 'Operaciones con fracciones', 5],
  ['a mixed number', 'Números mixtos', 2],
  ['several numbers', 'm.c.m. y m.c.d.', 3],
  ['quotient and remainder', 'Divisiones con resto', 3],
  ['a choice', 'Comparar fracciones y decimales', 1],
  ['true or false', 'Comparar fracciones y decimales', 3],
  ['an order', 'Comparar fracciones', 4],
  ['pairs', 'Parejas, recta y tabla', 1],
  ['a number line', 'Parejas, recta y tabla', 3],
  ['a table', 'Parejas, recta y tabla', 4],
  ['a shaded part', 'La parte coloreada', 1],
  ['a shaded part in hundredths', 'La parte coloreada', 2],
] as const;

const begin = async (page: Page): Promise<void> => {
  await signUp(page);
  await addFirstChild(page, 'Peque', '6.º de Primaria');
  await correctAsTheyGo(page, 2);
};

for (const [title, skill, level] of LEVELS) {
  test(`a whole round of ${title}`, async ({ page }, info) => {
    await begin(page);
    await startLevel(page, skill, level);
    await expectAccessible(page);
    await page.screenshot({ path: info.outputPath('question.png'), fullPage: true });
    await expectToFitOnPaper(page);
    await page.reload();
    for (let position = 1; position <= 10; position += 1) {
      await expect(page.getByText(`Pregunta ${position} de 10`)).toBeAttached();
      await give(page, await lookUp(page, position));
      await expect(page.getByText('¡Bien!')).toBeVisible();
      if (position === 1) {
        await expectAccessible(page);
        await page.screenshot({ path: info.outputPath('right.png'), fullPage: true });
      }
      await page.keyboard.press('Enter');
    }
    await expect(page.getByRole('heading', { name: /^¡Has atrapado a / })).toBeVisible();
    await page.getByRole('link', { name: 'Repasar las respuestas' }).click();
    await expect(page.getByText('A la primera')).toHaveCount(10);
    await page.getByText('Cómo se hace').first().click();
    await expectAccessible(page);
    await page.screenshot({ path: info.outputPath('review.png') });
  });
}

test('a choice has one try, and shows the right one', async ({ page }, info) => {
  await begin(page);
  await startLevel(page, 'Comparar fracciones y decimales', 3);
  const right = await lookUp(page, 1);
  const wrong = right.kind === 'choice' ? 1 - right.option : 0;
  await give(page, { kind: 'choice', option: wrong });
  await expect(page.getByText('Así no es. Se hace así:')).toBeVisible();
  await expect(page.getByRole('radio').nth(wrong)).toBeDisabled();
  await expectAccessible(page);
  await page.screenshot({ path: info.outputPath('wrong.png'), fullPage: true });
});

test('a fraction left to simplify is almost right, and explained in the end', async ({
  page,
}, info) => {
  await begin(page);
  await startLevel(page, 'Operaciones con fracciones', 2);
  const right = await lookUp(page, 1);
  if (right.kind !== 'fraction') {
    throw new Error(right.kind);
  }
  const doubled = { ...right, n: String(2 * Number(right.n)), d: String(2 * Number(right.d)) };
  await give(page, doubled);
  await expect(page.getByText('¡Casi! Prueba otra vez.')).toBeVisible();
  await expect(page.getByText('todavía se puede simplificar')).toBeVisible();
  await expect(page.getByLabel('Numerador')).toBeFocused();
  await give(page, { ...right, n: '1', d: '99' });
  await expect(page.getByText('No es 1/99. Se hace así:')).toBeVisible();
  await expectAccessible(page);
  await page.screenshot({ path: info.outputPath('explained.png'), fullPage: true });
});

test('the keypad writes in the box that was tapped', async ({ page }) => {
  await begin(page);
  await startLevel(page, 'Operaciones con fracciones', 5);
  const key = (name: string) => page.getByRole('button', { name, exact: true });
  await key('7').click();
  await expect(page.getByLabel('Numerador')).toBeFocused();
  // Checking what's half written goes on to what's missing. Playwright wouldn't tap what says it isn't ready; a child does.
  await key('Comprobar').click({ force: true });
  await expect(page.getByLabel('Denominador')).toBeFocused();
  await key('1').click();
  await key('2').click();
  await expect(page.getByLabel('Numerador')).toHaveValue('7');
  await expect(page.getByLabel('Denominador')).toHaveValue('12');
  await page.getByLabel('Numerador').click();
  await key('Borrar').click();
  await expect(page.getByLabel('Numerador')).toHaveValue('');
  await expect(page.getByLabel('Denominador')).toHaveValue('12');
});

test('an order can be put right from where it was left', async ({ page }) => {
  await begin(page);
  await startLevel(page, 'Comparar fracciones', 4);
  const right = await lookUp(page, 1);
  if (right.kind !== 'place') {
    throw new Error(right.kind);
  }
  await give(page, { kind: 'place', items: right.items.toReversed() });
  await expect(page.getByText('Está justo al revés')).toBeVisible();
  await expect(page.getByText('vacío')).toHaveCount(0);
  // Each comes out when it's tapped again.
  const placed = page.getByRole('button', { pressed: true });
  for (let left = 4; left > 0; left -= 1) {
    await placed.and(page.locator(':not(li *)')).first().click();
  }
  await expect(page.getByText('vacío')).toHaveCount(4);
  await give(page, right);
  await expect(page.getByText('¡Ahora sí!')).toBeVisible();
});

test('the page of a child in sixth year', async ({ page }, info) => {
  await begin(page);
  await expect(page.getByRole('main').getByRole('listitem').first()).toHaveText('Fracciones');
  await expectAccessible(page);
  await page.screenshot({ path: info.outputPath('child.png'), fullPage: true });
  await page.getByRole('link', { name: 'Fracciones', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Fracciones' })).toBeVisible();
  await expectAccessible(page);
  await page.screenshot({ path: info.outputPath('topic.png'), fullPage: true });
  await page.getByRole('button', { name: 'Nivel 2 de Comparar fracciones: elegir otro' }).click();
  await expect(page.getByRole('dialog').getByRole('listitem')).toHaveCount(4);
  await expectAccessible(page);
  await page.screenshot({ path: info.outputPath('levels.png') });
  await page.getByRole('button', { name: 'Cerrar' }).click();
  await page.goBack();
  await page.getByRole('link', { name: 'Pokédex' }).click();
  await expect(page.getByRole('navigation', { name: 'Regiones' }).getByRole('link')).toHaveText([
    'Kanto1/151',
  ]);
  await expectAccessible(page);
  await page.screenshot({ path: info.outputPath('pokedex.png') });
});
