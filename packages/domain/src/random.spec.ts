import { describe, expect, it } from 'vitest';

import { seededRng } from './random.js';

const draw = (seed: string, count: number): number[] => {
  const rng = seededRng(seed);
  return Array.from({ length: count }, () => rng.int(1, 6));
};

describe('seededRng', () => {
  it('gives the same numbers for the same seed, and others for the next one', () => {
    expect(draw('round/1', 20)).toEqual(draw('round/1', 20));
    expect(draw('round/1', 20)).not.toEqual(draw('round/2', 20));
  });

  // Questions in children's histories are generated again from their seeds: this must never change.
  it('is pinned', () => {
    expect(draw('mathemon', 12)).toMatchInlineSnapshot(`
      [
        5,
        2,
        4,
        1,
        3,
        3,
        1,
        4,
        2,
        2,
        5,
        4,
      ]
    `);
  });

  it('reaches both ends, about evenly', () => {
    const counts = new Map<number, number>();
    for (const value of draw('even', 6000)) {
      counts.set(value, (counts.get(value) ?? 0) + 1);
    }
    expect([...counts.keys()].toSorted((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6]);
    for (const count of counts.values()) {
      expect(count).toBeGreaterThan(850);
      expect(count).toBeLessThan(1150);
    }
  });

  it('refuses an empty range or list', () => {
    expect(() => seededRng('x').int(2, 1)).toThrow(RangeError);
    expect(() => seededRng('x').pick([])).toThrow(RangeError);
  });
});
