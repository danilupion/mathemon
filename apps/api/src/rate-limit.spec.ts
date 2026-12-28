import { expect, it } from 'vitest';

import { createRateLimiter } from './rate-limit.js';

it('allows so many in each window, per key', () => {
  let time = 0;
  const allow = createRateLimiter({ limit: 2, windowMs: 100, now: () => time });
  expect([allow('a'), allow('a'), allow('a'), allow('b')]).toEqual([true, true, false, true]);
  time = 100;
  expect(allow('a')).toBe(true);
});

it('keeps only so many keys', () => {
  const allow = createRateLimiter({ limit: 1, windowMs: 100, maxKeys: 2, now: () => 0 });
  expect([allow('a'), allow('b'), allow('c')]).toEqual([true, true, true]);
  // `a` was the oldest, so it was forgotten; `c` was not.
  expect([allow('c'), allow('a')]).toEqual([false, true]);
});
