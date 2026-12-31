import { expect } from '@playwright/test';

import { addFirstChild, expectAccessible, signedInAnHourAgo, signUp, test } from './helpers.ts';

test("a PIN keeps the children out of the adults' pages", async ({ page }) => {
  test.slow();
  const email = await signUp(page);
  await addFirstChild(page, 'Peque', '6.º de Primaria');
  const lobby = page.url();
  const family = page.getByRole('link', { name: 'Familia y cuenta' });
  await family.click();
  await expect(page.getByText('Ahora cualquiera que use este dispositivo')).toBeVisible();
  await page.getByRole('link', { name: 'Poner un PIN' }).click();
  await expect(page.getByRole('heading', { name: 'Pon un PIN' })).toBeVisible();
  await expectAccessible(page);
  const newPin = page.getByLabel('PIN nuevo');
  await newPin.fill('123');
  await page.getByRole('button', { name: 'Guardar el PIN' }).click();
  await expect(newPin).toHaveJSProperty('validity.valid', false);
  await newPin.fill('2580');
  await page.getByRole('button', { name: 'Guardar el PIN' }).click();
  await expect(page.getByText('Esta página se abre con tu PIN')).toBeVisible();
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Cerrar ahora' }).click();
  await expect(page).toHaveURL('/');
  await expect(page.getByRole('link', { name: 'Peque' })).toBeVisible();

  // The child plays as always, and none of the adults' pages open.
  await page.goto(lobby);
  await expect(page.getByText('¿Qué practicamos?')).toBeVisible();
  const child = new URL(lobby).pathname.split('/').at(-1) ?? '';
  for (const path of ['/familia', `/familia/${child}`, '/familia/borrar']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { name: 'Solo para adultos' })).toBeVisible();
    await expect(page.getByText(email)).toHaveCount(0);
  }
  await page.goto('/familia');
  await expectAccessible(page);
  await page.getByLabel('PIN', { exact: true }).fill('0000');
  await page.getByRole('button', { name: 'Abrir' }).click();
  await expect(page.getByRole('main').getByRole('alert')).toHaveText('Ese no es el PIN.');
  await expectAccessible(page);
  await page.getByLabel('PIN', { exact: true }).fill('2580');
  await page.getByRole('button', { name: 'Abrir' }).click();
  await expect(page.getByText(`Has entrado con ${email}.`)).toBeVisible();
  await page.getByRole('button', { name: 'Cerrar ahora' }).click();
  await expect(page).toHaveURL('/');
  await expect(page.getByRole('link', { name: 'Peque' })).toBeVisible();

  // Whoever forgot it is asked for Google again.
  await signedInAnHourAgo(email);
  await family.click();
  await page.getByRole('link', { name: 'He olvidado el PIN' }).click();
  await expect(page.getByText('Para saber que eres tú')).toBeVisible();
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Continuar con Google' }).click();
  await expect(page.getByLabel('Correo')).toHaveValue(email);
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('button', { name: 'Quitar el PIN' }).click();
  await expect(page.getByRole('link', { name: 'Poner un PIN' })).toBeVisible();
});

test('a lost tablet is signed out from another device', async ({ page, browser }) => {
  const email = await signUp(page);
  await addFirstChild(page, 'Peque', '2.º de Primaria');
  const context = await browser.newContext({
    extraHTTPHeaders: { 'x-e2e-client': '2001:db8:ffff:2::1' },
  });
  const tablet = await context.newPage();
  await tablet.goto('/entrar');
  await tablet.getByRole('button', { name: 'Continuar con Google' }).click();
  await tablet.getByLabel('Correo').fill(email);
  await tablet.getByRole('button', { name: 'Continuar' }).click();
  await expect(tablet.getByRole('link', { name: 'Peque' })).toBeVisible();

  await page.goto('/familia');
  await page.getByRole('button', { name: 'Cerrarla en todos los dispositivos' }).click();
  await expect(page.getByRole('heading', { name: 'Practica las mates del cole' })).toBeVisible();
  await tablet.goto('/familia');
  await expect(tablet).toHaveURL('/entrar');
  await context.close();
});
