import { describe, expect, it } from 'vitest';

import {
  battleAfter,
  GRACE_MS,
  isLate,
  levelFor,
  type Move,
  type Outcome,
  outcomeOf,
  secondsFor,
  type Turn,
} from './battle.js';
import { SKILLS } from './catalogue/index.js';

const turn = (move: Move, outcome: Outcome = 'right'): Turn => ({ move, outcome });
const [attack, strong, dodge, hurt] = [
  turn('attack'),
  turn('strong'),
  turn('defend'),
  turn('defend', 'wrong'),
];

describe('a battle', () => {
  it('starts with the child, both unharmed', () => {
    expect(battleAfter([])).toEqual({
      child: 3,
      rival: 5,
      moves: ['attack', 'strong'],
      winner: undefined,
    });
  });

  it('goes in turns, whatever comes of them', () => {
    expect(battleAfter([attack]).moves).toEqual(['defend']);
    expect(battleAfter([turn('attack', 'late')]).moves).toEqual(['defend']);
    expect(battleAfter([attack, hurt]).moves).toEqual(['attack', 'strong']);
  });

  it('takes a hit from the rival for a right attack, and from the child for a failed defence', () => {
    expect(battleAfter([attack, dodge])).toMatchObject({ child: 3, rival: 4 });
    expect(battleAfter([turn('attack', 'wrong'), hurt])).toMatchObject({
      child: 2,
      rival: 5,
    });
    expect(battleAfter([attack, turn('defend', 'late')])).toMatchObject({ child: 2 });
  });

  it('has one strong attack, which hits twice, and is spent even when it fails', () => {
    expect(battleAfter([strong, dodge])).toMatchObject({ rival: 3, moves: ['attack'] });
    expect(battleAfter([turn('strong', 'wrong'), dodge])).toMatchObject({
      rival: 5,
      moves: ['attack'],
    });
  });

  it('ends when one side has taken all its hits, and no lower', () => {
    expect(
      battleAfter([attack, dodge, attack, dodge, attack, dodge, attack, dodge, strong]),
    ).toEqual({
      child: 3,
      rival: 0,
      moves: [],
      winner: 'child',
    });
    const missed = turn('attack', 'wrong');
    expect(battleAfter([missed, hurt, missed, hurt, missed, hurt])).toEqual({
      child: 0,
      rival: 5,
      moves: [],
      winner: 'rival',
    });
  });
});

describe('the clock of a battle', () => {
  it('gives each skill its time, longer for what is longer', () => {
    for (const skill of SKILLS.values()) {
      const times = skill.levels.map((_, index) => secondsFor(skill, index + 1));
      expect(times.toSorted((a, b) => a - b)).toEqual(times);
      expect([times[0], times.at(-1)]).toEqual([...skill.seconds]);
      expect(times[0]).toBeGreaterThanOrEqual(15);
    }
  });

  it('counts an answer that was on its way when the time ran out', () => {
    expect(isLate(10_000 + GRACE_MS, 10)).toBe(false);
    expect(isLate(10_001 + GRACE_MS, 10)).toBe(true);
    expect(isLate(3_600_000, null)).toBe(false);
  });

  it('makes what came late as good as wrong, and waits for what can still come', () => {
    const late = 11_000 + GRACE_MS;
    expect(outcomeOf({ verdict: 'correct', elapsedMs: 5000, seconds: 10 })).toBe('right');
    expect(outcomeOf({ verdict: 'almost', elapsedMs: 5000, seconds: 10 })).toBe('wrong');
    expect(outcomeOf({ verdict: 'correct', elapsedMs: late, seconds: 10 })).toBe('late');
    expect(outcomeOf({ verdict: undefined, elapsedMs: late, seconds: 10 })).toBe('late');
    expect(outcomeOf({ verdict: undefined, elapsedMs: 5000, seconds: 10 })).toBeUndefined();
    expect(outcomeOf({ verdict: undefined, elapsedMs: late, seconds: null })).toBeUndefined();
  });
});

describe('the level of a move', () => {
  it('is the next one for a strong attack, while there is one', () => {
    const [skill] = SKILLS.values();
    if (!skill) {
      throw new Error('No skills');
    }
    expect(levelFor('attack', skill, 3)).toBe(3);
    expect(levelFor('defend', skill, 3)).toBe(3);
    expect(levelFor('strong', skill, 3)).toBe(4);
    expect(levelFor('strong', skill, skill.levels.length)).toBe(skill.levels.length);
  });
});
