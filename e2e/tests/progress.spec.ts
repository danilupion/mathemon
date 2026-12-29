import { expect } from '@playwright/test';

import {
  addFirstChild,
  expectAccessible,
  give,
  playedAMonthAgo,
  playRound,
  signUp,
  startLevel,
  startSkill,
  test,
} from './helpers.ts';

test('the level goes up with two good rounds, and old skills are worth going back to', async ({
  page,
}) => {
  await signUp(page);
  await addFirstChild(page, 'Peque', '2.º de Primaria');
  const lobby = page.url();
  await startSkill(page, 'Sumas');
  await playRound(page);
  await page.getByRole('button', { name: 'Otra ronda' }).click();
  await playRound(page, 1);
  await expect(page.getByText('¡Subes al nivel 5!')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Subir al nivel 5' })).toBeVisible();
  await expectAccessible(page);
  await page.goto(lobby);
  await expect(page.getByRole('button', { name: /^Nivel 5 de Sumas/ })).toBeVisible();
  await expect(page.getByText('¿Te acuerdas?')).toHaveCount(0);
  await playedAMonthAgo(page);
  await page.reload();
  // On the one that was played, and no other.
  await expect(page.getByText('¿Te acuerdas?')).toHaveCount(1);
  await expect(
    page.getByRole('listitem').filter({ hasText: 'Sumas' }).getByText('¿Te acuerdas?'),
  ).toBeVisible();
  await expectAccessible(page);
});

test('a family sees how it goes, and says what comes first and how it is corrected', async ({
  page,
}) => {
  await signUp(page);
  await addFirstChild(page, 'Peque', '3.º de Primaria');
  const lobby = page.url();
  const about = async (): Promise<void> => {
    await page.getByRole('link', { name: 'Familia y cuenta' }).click();
    await page.getByRole('link', { name: 'Progreso de Peque' }).click();
    await expect(page.getByRole('heading', { name: 'Progreso de Peque' })).toBeVisible();
  };
  await about();
  await expect(page.getByText('cuando termine su primera ronda')).toBeVisible();
  await expectAccessible(page);

  await page.goto(lobby);
  await startLevel(page, 'Restas', 3);
  await playRound(page, 4);
  await expect(page.getByRole('heading', { name: 'se ha escapado' })).toBeVisible();
  await about();
  await expect(page.getByText('60\u00a0% a la primera en las últimas rondas')).toBeVisible();
  await expect(page.getByText('1 ronda, la última')).toBeVisible();
  await expectAccessible(page);

  await expect(page.getByLabel('Intentos por ejercicio')).toHaveCount(0);
  await page.getByLabel('Cuándo se corrige').selectOption('Ejercicio a ejercicio');
  await expect(page.getByText('Guardado')).toBeVisible();
  // Only then is there anything to try again.
  await page.getByLabel('Intentos por ejercicio').selectOption('Dos');
  await expect(page.getByText('Guardado')).toHaveCount(2);
  await page.getByLabel('Divisiones', { exact: true }).selectOption('Delante');
  await expect(page.getByText('Guardado')).toHaveCount(3);
  await page.getByLabel('Sumas', { exact: true }).selectOption('Escondido');
  await expect(page.getByText('Guardado')).toHaveCount(4);
  await expectAccessible(page);
  await page.reload();
  await expect(page.getByLabel('Sumas', { exact: true })).toHaveValue('hidden');
  await expect(page.getByLabel('Intentos por ejercicio')).toHaveValue('2');

  await page.goto(lobby);
  const first = page.getByRole('region', { name: 'Para estos días' });
  await expect(first.getByRole('button', { name: /^Empezar: / })).toHaveCount(1);
  await expect(first.getByRole('button', { name: 'Empezar: Divisiones' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Empezar: Divisiones' })).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Empezar: Sumas' })).toHaveCount(0);
  await expectAccessible(page);
  await first.getByRole('button', { name: 'Empezar: Divisiones' }).click();
  await expect(page.getByRole('button', { name: 'Comprobar' })).toBeVisible();
  await give(page, { kind: 'number', text: '99' });
  await expect(page.getByText('No es 99. Prueba otra vez.')).toBeVisible();
});
