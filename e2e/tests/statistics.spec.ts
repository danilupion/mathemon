import { expect } from '@playwright/test';
import { randomInt } from 'node:crypto';

import type { Received } from '../plausible.ts';

import { ORIGIN, PORTS } from '../env.ts';
import { addFirstChild, expectAccessible, playRound, signUp, startSkill, test } from './helpers.ts';

test('visits are counted without saying whose they are, and answers are not', async ({
  page,
  context,
  request,
}) => {
  const address = `2001:db8:${randomInt(0x10000).toString(16)}::${randomInt(0x10000).toString(16)}`;
  await context.setExtraHTTPHeaders({ 'x-e2e-client': address });
  const hosts = new Set<string>();
  page.on('request', (sent) => hosts.add(new URL(sent.url()).origin));

  await signUp(page);
  await addFirstChild(page, 'Peque', '2.º de Primaria');
  await startSkill(page, 'Sumas');
  await playRound(page);
  await page.getByRole('link', { name: 'Repasar las respuestas' }).click();
  await expect(page.getByText('Sumas, nivel 4: 10 de 10')).toBeVisible();
  await page.goto('/privacidad?de=Peque');
  await expect(page.getByRole('heading', { name: 'Cuántas visitas hay' })).toBeVisible();
  await expectAccessible(page);

  const mine = async (): Promise<Received[]> =>
    (
      (await (
        await request.get(`http://127.0.0.1:${PORTS.plausible}/received`)
      ).json()) as Received[]
    ).filter((each) => each.address === address);
  await expect
    .poll(async () => (await mine()).map(({ event }) => event.u))
    .toEqual(
      [
        '/entrar',
        // Back from the page that stands in for Google's.
        '/',
        '/jugar/:id',
        '/ronda/:id',
        '/ronda/:id/repaso',
        '/privacidad',
      ].map((path) => ORIGIN + path),
    );
  for (const { event, cookie } of await mine()) {
    expect(cookie).toBeUndefined();
    expect(event).toMatchObject({ n: 'pageview', d: 'localhost' });
  }
  expect([...hosts].filter((host) => host !== ORIGIN)).toEqual([
    `http://127.0.0.1:${PORTS.google}`,
  ]);
});
