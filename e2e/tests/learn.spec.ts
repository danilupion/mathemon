import { expect } from '@playwright/test';

import { addFirstChild, expectAccessible, signUp, test } from './helpers.ts';

test('the times tables can be read, covered up and practised', async ({ page }) => {
  await signUp(page);
  await addFirstChild(page, 'Peque', '2.º de Primaria');
  await page.getByRole('link', { name: 'Aprender' }).click();
  await expect(page.getByText('Aquí nadie pregunta')).toBeVisible();
  await expectAccessible(page);
  await page.getByRole('link', { name: 'Tablas de multiplicar' }).click();
  await expect(page.getByRole('link', { name: /^Tabla del \d+$/ })).toHaveCount(10);
  await expectAccessible(page);
  await page.getByRole('link', { name: 'Tabla del 7' }).click();

  const lines = page.getByRole('listitem');
  await expect(lines).toHaveCount(10);
  await expect(lines.nth(7)).toHaveText('7 × 8 =56');
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Tapar los resultados' }).click();
  await expect(page.getByText('56')).toHaveCount(0);
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Destapar 7 × 8' }).click();
  await expect(lines.nth(7)).toHaveText('7 × 8 =56');
  await expect(lines.nth(8)).toHaveText('7 × 9 =?');
  await page.getByRole('button', { name: 'Destapar todos' }).click();
  await expect(lines.nth(8)).toHaveText('7 × 9 =63');

  // The table of 1 is only read.
  for (let table = 6; table >= 1; table -= 1) {
    await page.getByRole('link', { name: `Tabla del ${table}` }).click();
    await expect(page.getByRole('heading', { name: `Tabla del ${table}` })).toBeVisible();
  }
  await expect(page.getByRole('button', { name: 'Practicar' })).toHaveCount(0);
  await page.getByRole('link', { name: 'Tabla del 2' }).click();
  await page.getByRole('button', { name: 'Practicar' }).click();
  await expect(page.getByText('Pregunta 1 de 10')).toBeAttached();
  await expect(page.getByText('· Tabla del 2', { exact: true })).toBeVisible();
});

test('each thing is explained with examples, at any of its levels', async ({ page }) => {
  await signUp(page);
  await addFirstChild(page, 'Peque', '6.º de Primaria');
  await page.getByRole('link', { name: 'Aprender' }).click();
  await expectAccessible(page);
  await page.getByRole('link', { name: 'Operaciones con fracciones' }).click();
  await expect(page.getByRole('heading', { name: 'Cómo se hace', exact: true })).toBeVisible();
  await expectAccessible(page);
  const example = page.getByRole('region');
  const first = await example.textContent();
  await page.getByRole('link', { name: 'Otro ejemplo' }).click();
  await expect(example).not.toHaveText(first ?? '');
  await page.getByRole('link', { name: 'Nivel 1:' }).click();
  await expect(page.getByRole('link', { name: 'Nivel 1:' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await page.getByRole('button', { name: 'Practicar' }).click();
  await expect(page.getByText('Pregunta 1 de 10')).toBeAttached();
});
