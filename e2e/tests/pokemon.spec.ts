import { expect, type Page } from '@playwright/test';

import {
  addFirstChild,
  catchFirst,
  expectAccessible,
  give,
  lookUp,
  signUp,
  startSkill,
  test,
} from './helpers.ts';

const playPerfectly = async (page: Page): Promise<void> => {
  for (let position = 1; position <= 10; position += 1) {
    await expect(page.getByText(`Pregunta ${position} de 10`)).toBeAttached();
    await give(page, await lookUp(page, position));
    await expect(page.getByText('¡Bien!')).toBeVisible();
    await page.keyboard.press('Enter');
  }
  await expect(page.getByRole('heading', { name: /^¡Has atrapado a / })).toBeVisible();
};

test('a child starts with one of three, and chooses who keeps them company', async ({ page }) => {
  await signUp(page);
  await page.getByLabel('Apodo').fill('Peque');
  await page.getByLabel('Curso').selectOption({ label: '2.º de Primaria' });
  await page.getByLabel('Soy mayor de edad').check();
  await page.getByRole('button', { name: 'Añadir' }).click();
  await page.getByRole('link', { name: 'Peque' }).click();
  await expect(page.getByText('¡Has llegado a Kanto! Elige con quién empiezas.')).toBeVisible();
  await expect(page.getByRole('main').getByRole('button')).toHaveText([
    'Bulbasaur',
    'Charmander',
    'Squirtle',
  ]);
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Charmander' }).click();
  await expect(page.getByText('¿Qué practicamos?')).toBeVisible();
  const companion = page.locator('header img[src^="/pokemon/"]');
  await expect(companion).toHaveAttribute('src', '/pokemon/4.webp');

  // Each skill says who lives there, and how many of them are left.
  await expect(page.getByRole('listitem').filter({ hasText: 'Sumas' })).toContainText(
    'plantabicho24 por atrapar',
  );
  await startSkill(page, 'Sumas');
  await playPerfectly(page);
  await page.getByRole('link', { name: 'Elegir otra cosa' }).click();
  await expect(companion).toHaveAttribute('src', '/pokemon/4.webp');

  await page.getByRole('link', { name: 'Pokédex' }).click();
  const caught = page.getByRole('listitem').filter({ hasText: 'Atrapado' }).getByRole('link');
  await expect(caught).toHaveCount(1);
  const address = (await caught.getAttribute('href')) ?? '';
  await caught.click();
  await expectAccessible(page);
  await page.getByRole('button', { name: '¡Que me acompañe!' }).click();
  await expect(page.getByText('Acompaña a Peque')).toBeVisible();
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Peque' }).locator('img')).toHaveAttribute(
    'src',
    `/pokemon/${address.split('/').at(-1)}.webp`,
  );
});

test('a third of a region opens the next one', async ({ page }) => {
  await signUp(page);
  await addFirstChild(page, 'Peque', '2.º de Primaria');
  const lobby = page.url();
  await catchFirst(page, 50);
  await page.reload();
  await expect(page.getByText('Te falta 1 de Kanto para ir a Johto')).toBeVisible();
  await startSkill(page, 'Sumas');
  await playPerfectly(page);
  await expect(page.getByRole('heading', { name: '¡Se abre Johto!' })).toBeVisible();
  await expectAccessible(page);
  await page.getByRole('link', { name: 'Elegir a uno' }).click();
  await expect(page.getByText('¡Has llegado a Johto! Elige con quién empiezas.')).toBeVisible();
  await page.getByRole('button', { name: 'Cyndaquil' }).click();
  await expect(page.getByText('Te faltan 33 de Johto para ir a Hoenn')).toBeVisible();
  await page.goto(`${lobby}/pokedex`);
  await expect(page.getByRole('link', { name: 'Johto 1/100' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await page.getByRole('link', { name: 'Kanto 51/151' }).click();
  await expect(page.getByRole('heading', { name: 'Kanto' })).toBeVisible();
  await expect(page.getByRole('link', { name: /Hoenn/ })).toHaveCount(0);
  await expectAccessible(page);
  // One never met is still a secret.
  await page.goto(`${lobby}/pokedex/151`);
  await expect(page.getByRole('heading', { name: 'Aquí no hay nada' })).toBeVisible();
});
