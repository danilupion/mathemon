import { describe, expect, it } from 'vitest';

import { formatNumber, parseNumber, rational } from './numbers.js';

describe('rational', () => {
  it('keeps lowest terms and a positive denominator', () => {
    expect(rational(6, 8)).toEqual({ n: 3, d: 4 });
    expect(rational(3, -6)).toEqual({ n: -1, d: 2 });
    expect(rational(0, -5)).toEqual({ n: 0, d: 1 });
  });

  it('refuses what it cannot hold exactly', () => {
    expect(() => rational(1, 0)).toThrow(RangeError);
    expect(() => rational(0.5)).toThrow(RangeError);
    expect(() => rational(2 ** 53)).toThrow(RangeError);
  });
});

describe('parseNumber', () => {
  it.each([
    ['85', 85, 1],
    [' 007 ', 7, 1],
    ['3,5', 7, 2],
    ['3.5', 7, 2],
    ['0,125', 1, 8],
    ['0.125', 1, 8],
    ['1.138', 1138, 1],
    ['1.138,07', 113_807, 100],
    ['13 212,50', 26_425, 2],
    ['13\u00A0212', 13_212, 1],
    ['-4', -4, 1],
    ['−4', -4, 1],
  ])('reads %j', (text, n, d) => {
    expect(parseNumber(text)).toEqual({ n, d });
  });

  it.each(['', ' ', 'ocho', '1,2,3', '3,', ',', '1.23.4', '12 34', '1.2,3', '1/2', '--3', '1e3'])(
    'does not read %j',
    (text) => {
      expect(parseNumber(text)).toBeUndefined();
    },
  );

  it('does not read more digits than it can hold exactly', () => {
    expect(parseNumber('9'.repeat(15))).toEqual({ n: 999_999_999_999_999, d: 1 });
    expect(parseNumber('9'.repeat(16))).toBeUndefined();
  });
});

describe('formatNumber', () => {
  it.each([
    [rational(1138), '1138'],
    [rational(13_212), '13\u00A0212'],
    [rational(1_234_567), '1\u00A0234\u00A0567'],
    [rational(26_425, 2), '13\u00A0212,5'],
    [rational(1, 8), '0,125'],
    [rational(-1, 20), '−0,05'],
    [rational(1, 3), '1/3'],
    [rational(0), '0'],
  ])('writes %j as %s', (value, text) => {
    expect(formatNumber(value)).toBe(text);
  });

  it('is read back as the same number', () => {
    for (const value of [rational(13_212), rational(-7, 4), rational(3, 1000), rational(99_999)]) {
      expect(parseNumber(formatNumber(value))).toEqual(value);
    }
  });
});
