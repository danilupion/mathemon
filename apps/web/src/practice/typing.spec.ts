import { describe, expect, it } from 'vitest';

import { type Key, keyOf, press, type TypingRules } from './typing';

const type = (keys: readonly Key[], rules: Partial<TypingRules> = {}): string =>
  keys.reduce(
    (text, key) => press(text, key, { decimals: false, unitsFirst: false, ...rules }),
    '',
  );

describe('typing an answer', () => {
  it('goes left to right, or from the units', () => {
    expect(type(['1', '2', '3'])).toBe('123');
    expect(type(['3', '2', '1'], { unitsFirst: true })).toBe('123');
  });

  it('deletes the last one written, whichever side it is on', () => {
    expect(type(['1', '2', 'delete'])).toBe('1');
    expect(type(['2', '1', 'delete'], { unitsFirst: true })).toBe('2');
    expect(type(['delete'])).toBe('');
  });

  it('takes one comma, and only where there can be decimals', () => {
    expect(type(['1', ',', '5'])).toBe('15');
    expect(type(['1', ',', '5', ',', '2'], { decimals: true })).toBe('1,52');
  });

  it('stops somewhere', () => {
    expect(type(Array.from({ length: 30 }, () => '9'))).toHaveLength(12);
  });
});

it('knows its keys on a keyboard', () => {
  expect(['7', ',', '.', 'Backspace', 'Enter', 'a', 'F1'].map(keyOf)).toEqual([
    '7',
    ',',
    ',',
    'delete',
    undefined,
    undefined,
    undefined,
  ]);
});
