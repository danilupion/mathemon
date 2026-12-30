import { describe, expect, it } from 'vitest';

import { createPass, hashPin, isPass, isPin, OPEN_SECONDS } from './pin.js';

describe('a PIN', () => {
  it('is kept so that it can be checked and not read', async () => {
    const kept = await hashPin('2580');
    expect(kept).not.toContain('2580');
    expect(await isPin('2580', kept)).toBe(true);
    for (const wrong of ['2581', '', '25800', '02580']) {
      expect(await isPin(wrong, kept), wrong).toBe(false);
    }
  });

  it('is kept another way each time, and matches nothing else', async () => {
    expect(await hashPin('2580')).not.toBe(await hashPin('2580'));
    for (const broken of ['', '.', 'salt', 'salt.']) {
      expect(await isPin('2580', broken), broken).toBe(false);
    }
  });
});

describe('the pass it gives', () => {
  const SECRET = 'a-test-secret-of-at-least-thirty-two-characters';
  const whom = { account: 'ana', pin: 'salt.hash' };
  const now = 1_800_000_000_000;
  const pass = createPass(SECRET, whom, now);

  it('lasts ten minutes', () => {
    expect(isPass(SECRET, whom, pass, now)).toBe(true);
    expect(isPass(SECRET, whom, pass, now + OPEN_SECONDS * 1000 - 1)).toBe(true);
    expect(isPass(SECRET, whom, pass, now + OPEN_SECONDS * 1000)).toBe(false);
  });

  it('is for that account, that PIN and this server', () => {
    expect(isPass(SECRET, { ...whom, account: 'leo' }, pass, now)).toBe(false);
    expect(isPass(SECRET, { ...whom, pin: 'other.hash' }, pass, now)).toBe(false);
    expect(isPass(`${SECRET}!`, whom, pass, now)).toBe(false);
  });

  it('cannot be written by hand, nor made to last', () => {
    const [until = '', signature = ''] = pass.split('.');
    const later = `${Number(until) + 1000}`;
    for (const made of [
      '',
      '.',
      until,
      `${later}.${signature}`,
      `${until}.`,
      `9e14.${signature}`,
    ]) {
      expect(isPass(SECRET, whom, made, now), made).toBe(false);
    }
  });
});
