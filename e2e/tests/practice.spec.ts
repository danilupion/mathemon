import { expect } from '@playwright/test';

import {
  addFirstChild,
  answerBox,
  expectAccessible,
  signUp,
  startLevel,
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
  await page.getByRole('button', { name: 'Comprobar' }).click();
  await expect(page.getByText('¡Bien!')).toBeVisible();
  await expectAccessible(page);
  await page.keyboard.press('Enter');
  for (let position = 2; position <= 10; position += 1) {
    await expect(page.getByText(`Pregunta ${position} de 10`)).toBeAttached();
    await page.keyboard.type(String(await workOut(page)));
    await page.keyboard.press('Enter');
    await expect(page.getByText('¡Bien!')).toBeVisible();
    await page.keyboard.press('Enter');
  }

  const caught = page.getByRole('heading', { name: /^¡Has atrapado a .+!$/ });
  await expect(caught).toBeVisible();
  const name = /a (.+)!$/.exec((await caught.textContent()) ?? '')?.[1] ?? '';
  await expectAccessible(page);

  await page.getByRole('link', { name: 'Repasar las respuestas' }).click();
  await expect(page.getByText('Sumas, nivel 4: 10 de 10')).toBeVisible();
  await expect(page.getByText('A la primera')).toHaveCount(10);
  await expectAccessible(page);

  await page.getByRole('link', { name: 'Historial' }).click();
  await expect(page.getByRole('link', { name: /Sumas.*10 de 10/ })).toBeVisible();
  await expect(page.getByRole('img', { name: `Atrapado: ${name}` })).toBeVisible();
  await expectAccessible(page);

  await page.getByRole('link', { name: 'Peque' }).click();
  await page.getByRole('link', { name: 'Pokédex' }).click();
  // Second-year exercises lead to Kanto and to Johto.
  await expect(page.getByText(/^1 atrapado y 0 vistos, de (151|100)$/)).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: name })).toContainText('Atrapado');
  await expectAccessible(page);
  await page.getByRole('link', { name: 'Hoenn 0/135' }).click();
  await expect(page.getByText('Los de Hoenn aparecen con ejercicios de 3.º')).toBeVisible();
  await expect(page.getByText('Desconocido')).toHaveCount(135);
});

test('a wrong answer gets a second try, then the solution, and the Pokémon flees', async ({
  page,
}) => {
  await signUp(page);
  await addFirstChild(page, 'Peque', '2.º de Primaria');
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
  await expect(page.getByText('Has acertado 9 de 10')).toBeVisible();
  await page.getByRole('link', { name: 'Repasar las respuestas' }).click();
  await expect(page.getByText('Sin acertar')).toHaveCount(1);
  await expect(page.locator('s').first()).toHaveText(`${right + 10}`);
});

test('answers can be written from the units, and that is remembered', async ({ page }) => {
  await signUp(page);
  await addFirstChild(page, 'Peque', '5.º de Primaria');
  await page.getByRole('button', { name: 'Empezar: Divisiones', exact: true }).click();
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
