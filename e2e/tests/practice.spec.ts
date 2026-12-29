import { expect } from '@playwright/test';

import {
  addFirstChild,
  answerBox,
  correctAsTheyGo,
  expectAccessible,
  signUp,
  startLevel,
  startSkill,
  test,
  workOut,
} from './helpers.ts';

test('a perfect round catches a Pokémon, and everything is kept', async ({ page }) => {
  await page.goto('/');
  await expectAccessible(page);
  await signUp(page);
  await addFirstChild(page, 'Peque', '2.º de Primaria');
  await expectAccessible(page);

  await page.getByRole('button', { name: 'Empezar: Sumas' }).click();
  await expect(page.getByText('Pregunta 1 de 10')).toBeAttached();
  await expect(answerBox(page)).toBeFocused();
  await expectAccessible(page);

  // The first with the keypad, the rest with the keyboard alone.
  const first = String(await workOut(page));
  for (const digit of first) {
    await page.getByRole('button', { name: digit, exact: true }).click();
  }
  await page.getByRole('button', { name: 'Siguiente' }).click();
  for (let position = 2; position <= 10; position += 1) {
    await expect(page.getByText(`Pregunta ${position} de 10`)).toBeAttached();
    await expect(answerBox(page)).toBeFocused();
    await page.keyboard.type(String(await workOut(page)));
    await page.keyboard.press('Enter');
  }

  const caught = page.getByRole('heading', { name: /^¡Has atrapado a .+!$/ });
  await expect(caught).toBeVisible();
  const name = /a (.+)!$/.exec((await caught.textContent()) ?? '')?.[1] ?? '';
  await expectAccessible(page);

  await page.getByRole('link', { name: 'Repasar las respuestas' }).click();
  await expect(page.getByText('Sumas, nivel 4: 10 de 10')).toBeVisible();
  await expect(page.getByText('Bien', { exact: true })).toHaveCount(10);
  await expectAccessible(page);

  await page.getByRole('link', { name: 'Historial' }).click();
  await expect(page.getByRole('link', { name: /Sumas.*10 de 10/ })).toBeVisible();
  await expect(page.getByRole('img', { name: `Atrapado: ${name}` })).toBeVisible();
  await expectAccessible(page);

  await page.getByRole('link', { name: 'Peque' }).click();
  await page.getByRole('link', { name: 'Pokédex' }).click();
  await expect(page.getByText('2 atrapados y 0 vistos, de 151')).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: name })).toContainText('Atrapado');
  await expectAccessible(page);
  await expect(page.getByText('Atrapa 49 más de Kanto para llegar a Johto.')).toBeVisible();
  await expect(page.getByText('Desconocido')).toHaveCount(149);
});

test('nobody is told how it goes until the end, and then what failed is explained', async ({
  page,
}) => {
  await signUp(page);
  await addFirstChild(page, 'Peque', '2.º de Primaria');
  await startLevel(page, 'Restas', 3);
  const right = await workOut(page);
  // Forgetting what was borrowed leaves ten too many.
  await page.keyboard.type(String(right + 10));
  await page.keyboard.press('Enter');
  await expect(page.getByText('Pregunta 2 de 10')).toBeAttached();
  await expect(page.getByText(/¡Bien!|No es|Se hace así/)).toHaveCount(0);
  await expectAccessible(page);

  // Leaving and coming back goes on from the next question, and gives nothing away.
  await page.getByRole('link', { name: 'Dejarlo para luego' }).click();
  await page.getByRole('link', { name: 'Historial' }).click();
  await page.getByRole('link', { name: 'Sin terminar' }).click();
  for (let position = 2; position <= 10; position += 1) {
    await expect(page.getByText(`Pregunta ${position} de 10`)).toBeAttached();
    await expect(
      page.getByRole('button', { name: position === 10 ? 'Entregar' : 'Siguiente' }),
    ).toBeVisible();
    await page.keyboard.type(String(await workOut(page)));
    await page.keyboard.press('Enter');
  }
  await expect(page.getByRole('heading', { name: 'se ha escapado' })).toBeVisible();
  await expect(page.getByText('Has acertado 9 de 10')).toBeVisible();
  const failed = page.getByRole('region', { name: 'Lo que ha fallado' });
  await expect(failed.locator('s')).toHaveText([`${right + 10}`]);
  await expect(failed.getByText('Unidades:')).toBeVisible();
  await expectAccessible(page);
  await page.getByRole('link', { name: 'Repasar las respuestas' }).click();
  await expect(page.getByText('Sin acertar')).toHaveCount(1);
  await expect(page.getByText('Bien', { exact: true })).toHaveCount(9);
});

test('corrected as it goes, there is no second try unless the family gives one', async ({
  page,
}) => {
  await signUp(page);
  await addFirstChild(page, 'Peque', '2.º de Primaria');
  await correctAsTheyGo(page, 1);
  await startLevel(page, 'Restas', 3);
  const right = await workOut(page);
  await page.keyboard.type(String(right + 10));
  await page.keyboard.press('Enter');
  await expect(page.getByText(`La respuesta es ${right}`)).toBeVisible();
  await expect(page.getByText('Prueba otra vez')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Siguiente' })).toBeVisible();
  await expectAccessible(page);
});

test('with two tries, a wrong answer gets another and then the solution', async ({ page }) => {
  await signUp(page);
  await addFirstChild(page, 'Peque', '2.º de Primaria');
  await correctAsTheyGo(page, 2);
  await startLevel(page, 'Restas', 3);

  const answer = async (value: number): Promise<void> => {
    await page.keyboard.type(String(value));
    await page.keyboard.press('Enter');
  };
  const right = await workOut(page);
  // Forgetting what was borrowed leaves ten too many.
  await answer(right + 10);
  await expect(page.getByText(`No es ${right + 10}. Prueba otra vez.`)).toBeVisible();
  await expectAccessible(page);
  await answer(right + 1);
  await expect(page.getByText(`La respuesta es ${right}`)).toBeVisible();
  await expectAccessible(page);

  // Leaving and coming back goes on from the next question.
  await page.getByRole('link', { name: 'Dejarlo para luego' }).click();
  await page.getByRole('link', { name: 'Historial' }).click();
  await page.getByRole('link', { name: 'Sin terminar' }).click();
  for (let position = 2; position <= 10; position += 1) {
    await expect(page.getByText(`Pregunta ${position} de 10`)).toBeAttached();
    await answer(await workOut(page));
    await expect(page.getByText('¡Bien!')).toBeVisible();
    await page.keyboard.press('Enter');
  }
  await expect(page.getByRole('heading', { name: 'se ha escapado' })).toBeVisible();
  await expect(page.getByText('Has acertado 9 de 10 a la primera')).toBeVisible();
  await page.getByRole('link', { name: 'Repasar las respuestas' }).click();
  await expect(page.getByText('Sin acertar')).toHaveCount(1);
  await expect(page.locator('s').first()).toHaveText(`${right + 10}`);
});

test('answers can be written from the units, and that is remembered', async ({ page }) => {
  await signUp(page);
  await addFirstChild(page, 'Peque', '5.º de Primaria');
  await startSkill(page, 'Divisiones');
  await page.getByLabel('Escribir empezando por las unidades').check();
  await answerBox(page).focus();
  await page.keyboard.type('321');
  await expect(answerBox(page)).toHaveValue('123');
  await page.keyboard.press('Backspace');
  await expect(answerBox(page)).toHaveValue('23');
  await expectAccessible(page);
  await page.reload();
  await expect(page.getByLabel('Escribir empezando por las unidades')).toBeChecked();
});
