import { expect } from '@playwright/test';

import {
  addFirstChild,
  expectAccessible,
  playRound,
  practised,
  signUp,
  startSkill,
  test,
} from './helpers.ts';

const TABLES = 'Tablas de multiplicar';

test('what is mastered says that it brings nothing new, before and after playing', async ({
  page,
}) => {
  test.slow();
  await signUp(page);
  await addFirstChild(page, 'Peque', '6.º de Primaria');
  await practised(page, { rounds: 2, right: 10, skill: 'times-tables', level: 10 });
  await page.getByRole('link', { name: 'Operaciones' }).click();
  const tile = page.getByRole('listitem').filter({
    has: page.getByRole('button', { name: `Empezar: ${TABLES}` }),
  });
  await expect(tile).toContainText('por atrapar');

  // The third one still counts, and says that the next won't.
  await startSkill(page, TABLES);
  await playRound(page);
  await expect(page.getByRole('heading', { name: /^¡Has atrapado a .+!$/ })).toBeVisible();
  await expect(page.getByText('¡Este nivel ya lo dominas!')).toBeVisible();
  await expect(page.getByText('ya tienes una Poké Ball!')).toBeVisible();
  await expectAccessible(page);

  await page.getByRole('link', { name: 'Elegir otra cosa' }).click();
  await page.getByRole('link', { name: 'Operaciones' }).click();
  await expect(tile).toContainText('¡Ya lo dominas!');
  await expect(tile).not.toContainText('por atrapar');
  await expectAccessible(page);
  await tile.getByRole('button', { name: `Nivel 10 de ${TABLES}: elegir otro` }).click();
  await expect(page.getByText('Los que ya dominas no traen Pokémon nuevos')).toBeVisible();
  await expect(page.getByText('Ya lo dominas', { exact: true })).toHaveCount(10);
  await expectAccessible(page);

  await page.getByRole('button', { name: /^Empezar el nivel 10/ }).click();
  await playRound(page);
  await expect(page.getByText('¡Este nivel ya lo dominas!')).toBeVisible();
  await expect(page.getByText(/Poké Ball\.$|una parte de Poké Ball/)).toHaveCount(0);

  await page.getByRole('link', { name: 'Elegir otra cosa' }).click();
  await page.getByRole('link', { name: /^Combates/ }).click();
  await expect(page.getByRole('button', { name: new RegExp(`^${TABLES}`) })).toContainText(
    'aquí solo salen Pokémon que ya tienes',
  );
  await expectAccessible(page);
});
