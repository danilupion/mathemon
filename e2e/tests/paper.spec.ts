import { expect, type Locator } from '@playwright/test';
import decodeQR from 'qr/decode.js';

import {
  addFirstChild,
  answerBox,
  continueWithGoogle,
  expectAccessible,
  give,
  lookUp,
  print,
  signUp,
  startSkill,
  test,
} from './helpers.ts';

/** What a camera reads in the code on a sheet, from the pixels it's drawn with. */
const scan = async (code: Locator): Promise<string> => {
  const { width, height, data } = await code.evaluate(async (svg) => {
    const size = 400;
    const margin = 40;
    const copy = svg.cloneNode(true) as SVGElement;
    copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    copy.setAttribute('width', `${size}`);
    copy.setAttribute('height', `${size}`);
    const image = new Image();
    image.src = `data:image/svg+xml,${encodeURIComponent(copy.outerHTML)}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = size + 2 * margin;
    canvas.height = canvas.width;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Nothing to draw on');
    }
    context.fillStyle = 'white';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, margin, margin);
    const drawn = context.getImageData(0, 0, canvas.width, canvas.height);
    return { width: drawn.width, height: drawn.height, data: [...drawn.data] };
  });
  return decodeQR({ width, height, data: Uint8Array.from(data) });
};

test('a round done on paper goes on from its code, on another device', async ({
  page,
  browser,
}, info) => {
  const email = await signUp(page);
  await addFirstChild(page, 'Peque', '2.º de Primaria');
  await startSkill(page, 'Sumas');
  for (const position of [1, 2]) {
    await expect(page.getByText(`Pregunta ${position} de 10`)).toBeAttached();
    await give(page, await lookUp(page, position));
  }
  await expect(page.getByText('Pregunta 3 de 10')).toBeAttached();
  const address = page.url();
  const screen = page.viewportSize();

  // Only what's left, with the numbers it has on the screen, and not whose it is.
  const paper = await print(page);
  await expect(paper).toBeVisible();
  await expect(paper).toContainText('Sumas');
  await expect(paper).not.toContainText('Peque');
  await expect(paper.getByText(/^\d+\.$/)).toHaveText(
    [3, 4, 5, 6, 7, 8, 9, 10].map((number) => `${number}.`),
  );
  await expect(page.getByRole('main')).toBeHidden();
  await expect(page.getByRole('banner')).toBeHidden();
  await page.screenshot({ path: info.outputPath('paper.png'), fullPage: true });
  const code = paper.getByRole('img', { name: 'Código para volver a estos ejercicios' });
  expect(await scan(code)).toBe(address);

  await page.emulateMedia({ media: null });
  if (screen) {
    await page.setViewportSize(screen);
  }
  await expect(paper).toBeHidden();
  await expectAccessible(page);

  // Whoever scans it and isn't signed in gets to the round once they are.
  const elsewhere = await browser.newContext({
    extraHTTPHeaders: { 'x-e2e-client': '2001:db8:aaaa::1' },
  });
  const phone = await elsewhere.newPage();
  await phone.goto(address);
  await expect(phone.getByRole('heading', { name: 'Entrar' })).toBeVisible();
  await continueWithGoogle(phone, email);
  for (let position = 3; position <= 10; position += 1) {
    await expect(phone.getByText(`Pregunta ${position} de 10`)).toBeAttached();
    await give(phone, await lookUp(phone, position));
  }
  await expect(phone.getByRole('heading', { name: /^¡Has atrapado a / })).toBeVisible();

  // The page it was printed from finds out as soon as it's used.
  await answerBox(page).click();
  await give(page, { kind: 'number', text: '1' });
  await expect(page.getByText('Sumas, nivel 4: 10 de 10')).toBeVisible();

  // And the code is no use to anyone else.
  await elsewhere.clearCookies();
  await phone.goto(address);
  await continueWithGoogle(phone, `otra-${email}`);
  await expect(phone.getByRole('heading', { name: 'Aquí no hay nada' })).toBeVisible();
  await elsewhere.close();
});

test("the browser's own menu prints the round too", async ({ page }) => {
  await signUp(page);
  await addFirstChild(page, 'Peque', '2.º de Primaria');
  await startSkill(page, 'Sumas');
  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('[data-paper]').getByText(/^\d+\.$/)).toHaveCount(10);
  await expect(page.getByRole('main')).toBeHidden();
});
