import { describe, expect, it } from 'vitest';

import type { Response } from './grading.js';

import { ballsFrom, neededForAPart } from './balls.js';

describe('the Poké Balls', () => {
  it('are made of three parts each', () => {
    expect([0, 1, 2, 3, 4, 7].map((earned) => ballsFrom({ earned, thrown: 0 }))).toEqual([
      { balls: 0, parts: 0 },
      { balls: 0, parts: 1 },
      { balls: 0, parts: 2 },
      { balls: 1, parts: 0 },
      { balls: 1, parts: 1 },
      { balls: 2, parts: 1 },
    ]);
  });

  it('take half of a round for each part, and more when tapping anything would do', () => {
    const typed: Response = { kind: 'number', decimals: false };
    const picked: Response = { kind: 'choice', options: [[], []] };
    expect(neededForAPart(Array.from({ length: 10 }, () => typed))).toBe(5);
    expect(neededForAPart(Array.from({ length: 10 }, () => picked))).toBe(8);
  });

  it('are spent whole when they are thrown', () => {
    expect(ballsFrom({ earned: 8, thrown: 1 })).toEqual({ balls: 1, parts: 2 });
    expect(ballsFrom({ earned: 8, thrown: 2 })).toEqual({ balls: 0, parts: 2 });
  });
});
