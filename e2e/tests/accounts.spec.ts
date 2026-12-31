import { expect } from '@playwright/test';

import {
  addFirstChild,
  continueWithGoogle,
  expectAccessible,
  newEmail,
  signedInAnHourAgo,
  signUp,
  test,
} from './helpers.ts';

test('a family changes who plays, and deletes everything', async ({ page }) => {
  const email = await signUp(page);
  await expectAccessible(page);
  await addFirstChild(page, 'Peque', '1.º de Primaria');

  await page.getByRole('link', { name: 'Familia y cuenta' }).click();
  await expect(page.getByText(`Has entrado con ${email}.`)).toBeVisible();
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Añadir a alguien' }).click();
  const add = page.getByRole('dialog', { name: 'Añadir a alguien' });
  await expectAccessible(page);
  await add.getByLabel('Apodo').fill('Peque');
  await add.getByLabel('Curso').selectOption({ label: '1.º de ESO' });
  await add.getByRole('button', { name: 'Añadir' }).click();
  await expect(add.getByRole('alert')).toHaveText('Ya hay alguien con ese apodo.');
  await add.getByLabel('Apodo').fill('Mayor');
  await add.getByRole('button', { name: 'Añadir' }).click();
  await expect(page.getByRole('heading', { name: 'Mayor' })).toBeVisible();

  const mayor = page.getByRole('listitem').filter({ hasText: 'Mayor' });
  await mayor.getByRole('button', { name: 'Borrar' }).click();
  await mayor.getByRole('button', { name: 'Borrar todo' }).click();
  await expect(mayor).toHaveCount(0);

  await signedInAnHourAgo(email);
  await page.getByRole('link', { name: 'Borrar la cuenta' }).click();
  await expect(page.getByText('entra otra vez con Google')).toBeVisible();
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Continuar con Google' }).click();
  await page.getByRole('button', { name: 'Cancelar' }).click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText('No has terminado');
  await page.getByRole('button', { name: 'Continuar con Google' }).click();
  // Google is told which account it's about.
  await expect(page.getByLabel('Correo')).toHaveValue(email);
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expectAccessible(page);
  const word = page.getByLabel('Para confirmar, escribe «borrar»');
  await word.fill('no');
  await page.getByRole('button', { name: 'Borrar la cuenta' }).click();
  await expect(word).toHaveJSProperty('validity.valid', false);
  await word.fill('borrar');
  await page.getByRole('button', { name: 'Borrar la cuenta' }).click();
  await expect(page.getByRole('heading', { name: 'Practica las mates del cole' })).toBeVisible();
});

test('a family comes in the same way the first time and any other', async ({ page }) => {
  await page.goto('/entrar');
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Continuar con Google' }).click();
  await page.getByRole('button', { name: 'Cancelar' }).click();
  await expect(page.getByRole('main').getByRole('alert')).toHaveText(
    'No has terminado de entrar con Google. Prueba otra vez cuando quieras.',
  );
  await expectAccessible(page);

  // From the front page, straight to Google.
  await page.goto('/');
  const email = newEmail();
  await continueWithGoogle(page, email);
  await page.getByLabel('Apodo').fill('Peque');
  await page.getByLabel('Curso').selectOption({ label: '1.º de Primaria' });
  await page.getByRole('button', { name: 'Añadir' }).click();
  // Not without saying they're an adult.
  await expect(page.getByLabel('Soy mayor de edad')).toHaveJSProperty('validity.valid', false);
  await addFirstChild(page, 'Peque', '1.º de Primaria');

  await page.goto('/familia');
  await page.getByRole('button', { name: 'Cerrar sesión' }).click();
  await expect(page.getByRole('heading', { name: 'Practica las mates del cole' })).toBeVisible();

  // With the wrong Google there's an empty family, and a way back to theirs.
  const other = await signUp(page);
  await expect(page.getByText(`Has entrado con ${other}.`)).toBeVisible();
  await page.getByRole('button', { name: 'Entrar con otra cuenta' }).click();
  await expect(page).toHaveURL('/entrar');
  await continueWithGoogle(page, email);
  await expect(page.getByRole('link', { name: 'Peque' })).toBeVisible();
});

test('nothing is shown to someone who is not signed in, or is in another family', async ({
  page,
  browser,
}) => {
  await page.goto('/familia');
  await expect(page).toHaveURL('/entrar');
  await signUp(page);
  await addFirstChild(page, 'Peque', '1.º de Primaria');
  const child = page.url();

  const context = await browser.newContext({
    extraHTTPHeaders: { 'x-e2e-client': '2001:db8:ffff:1::1' },
  });
  const stranger = await context.newPage();
  await stranger.goto(child);
  await expect(stranger).toHaveURL('/entrar');
  await signUp(stranger);
  for (const path of ['', '/historial', '/pokedex']) {
    await stranger.goto(`${child}${path}`);
    await expect(stranger.getByRole('heading', { name: 'Aquí no hay nada' })).toBeVisible();
  }
  await context.close();
});

test('a nickname is never sent by the browser itself, before the page is ready', async ({
  page,
}) => {
  await signUp(page);
  await page.route(/\/_next\/static\/.*\.js/, async (route) => route.abort());
  await page.reload();
  await page.getByLabel('Apodo').fill('Peque');
  await page.getByLabel('Curso').selectOption({ label: '2.º de Primaria' });
  await expect(page.getByRole('button', { name: 'Añadir' })).toBeDisabled();
  await page.getByLabel('Apodo').press('Enter');
  await expect(page.getByLabel('Apodo')).toHaveValue('Peque');
  expect(new URL(page.url()).search).toBe('');
  await page.unrouteAll();
  await page.reload();
  await addFirstChild(page, 'Peque', '2.º de Primaria');
});

test('browser tabs and home screens have their icon', async ({ page }) => {
  await page.goto('/');
  const icons = await page
    .locator('link[rel="icon"], link[rel="apple-touch-icon"], link[rel="manifest"]')
    .evaluateAll((links) => links.map((link) => (link as HTMLLinkElement).href));
  const manifest = await page.request.get('/manifest.webmanifest');
  const { icons: installed } = (await manifest.json()) as { icons: { src: string }[] };
  expect(icons.length).toBeGreaterThanOrEqual(4);
  for (const url of ['/favicon.ico', ...icons, ...installed.map(({ src }) => src)]) {
    expect((await page.request.get(url)).status(), url).toBe(200);
  }
});

test('the privacy page says who answers for the site', async ({ page }) => {
  await page.goto('/privacidad');
  await expect(page.getByText('Nombre de ejemplo. Escribe a hola@example.test.')).toBeVisible();
  await expectAccessible(page);
});
