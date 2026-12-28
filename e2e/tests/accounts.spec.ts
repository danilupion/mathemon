import { expect } from '@playwright/test';

import { addFirstChild, expectAccessible, linkSentTo, PASSWORD, signUp, test } from './helpers.ts';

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

  await page.getByRole('button', { name: 'Borrar la cuenta' }).first().click();
  const remove = page.getByRole('dialog', { name: '¿Borrar la cuenta?' });
  await remove.getByLabel('Contraseña').fill('no es esta frase');
  await remove.getByRole('button', { name: 'Borrar la cuenta' }).click();
  await expect(remove.getByRole('alert')).toHaveText('La contraseña no es correcta.');
  await remove.getByLabel('Contraseña').fill(PASSWORD);
  await remove.getByRole('button', { name: 'Borrar la cuenta' }).click();
  await expect(page.getByRole('link', { name: 'Crear una cuenta' })).toBeVisible();

  await page.goto('/entrar');
  await page.getByLabel('Correo electrónico').fill(email);
  await page.getByLabel('Contraseña').fill(PASSWORD);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByRole('main').getByRole('alert')).toHaveText(
    'El correo o la contraseña no son correctos.',
  );
});

test('a forgotten password is changed from an email', async ({ page }) => {
  const email = await signUp(page);
  await page.goto('/familia');
  await page.getByRole('button', { name: 'Cerrar sesión' }).click();
  await page.getByRole('main').getByRole('link', { name: 'Ya tengo cuenta' }).click();
  await expectAccessible(page);
  await page.getByRole('link', { name: 'He olvidado la contraseña' }).click();
  await expectAccessible(page);
  await page.getByLabel('Correo electrónico').fill(email);
  await page.getByRole('button', { name: 'Enviar el enlace' }).click();
  await expect(page.getByRole('heading', { name: 'Mira tu correo' })).toBeVisible();

  await expect(async () => {
    expect(await linkSentTo(email)).toContain('/nueva-contrasena');
  }).toPass({ timeout: 5000 });
  await page.goto(await linkSentTo(email));
  await expectAccessible(page);
  await page.getByLabel('Contraseña nueva').fill('otra frase de ejemplo');
  await page.getByRole('button', { name: 'Guardar la contraseña' }).click();
  await expect(page.getByRole('heading', { name: 'Contraseña cambiada' })).toBeVisible();
  await page.getByRole('main').getByRole('link', { name: 'Entrar' }).click();
  await page.getByLabel('Correo electrónico').fill(email);
  await page.getByLabel('Contraseña').fill('otra frase de ejemplo');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByRole('heading', { name: 'Añade a quien va a jugar' })).toBeVisible();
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

test('the privacy page says who answers for the site', async ({ page }) => {
  await page.goto('/privacidad');
  await expect(page.getByText('Nombre de ejemplo. Escribe a hola@example.test.')).toBeVisible();
  await expectAccessible(page);
});
