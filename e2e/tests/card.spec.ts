import { expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';

import { ORIGIN } from '../env.ts';
import { test } from './helpers.ts';

test('a shared link shows a card, the same whatever is shared', async ({ page }) => {
  const said = async (property: string) =>
    page.locator(`meta[property="${property}"]`).getAttribute('content');
  const round = randomUUID();
  const cards: (string | null)[][] = [];
  for (const path of ['/', '/privacidad', `/ronda/${round}`]) {
    await page.goto(path);
    cards.push([await said('og:title'), await said('og:description'), await said('og:image')]);
  }
  const [card = []] = cards;
  expect(cards).toEqual([card, card, card]);
  expect(card[0]).toBe('Mathemon');
  expect(card[2]).toContain(`${ORIGIN}/opengraph-image`);

  const image = await page.request.get(card[2] ?? '');
  expect(image.headers()['content-type']).toBe('image/jpeg');
  // More than the empty meadow, and less than what WhatsApp leaves out.
  const { length } = await image.body();
  expect(length).toBeGreaterThan(60_000);
  expect(length).toBeLessThan(300_000);
});
