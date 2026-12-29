import { describe, expect, it } from 'vitest';

import { SKILLS } from './catalogue/index.js';
import { exampleOf, levelOfTable, TABLES } from './learn.js';

describe('the times tables to learn', () => {
  it('lead each to the level that asks it, but for the one nobody is asked', () => {
    const levels = SKILLS.get('times-tables')?.levels ?? [];
    const named = TABLES.map((table) => levels[(levelOfTable(table) ?? 0) - 1]?.name);
    expect(named).toEqual([undefined, ...TABLES.slice(1).map((table) => `Tabla del ${table}`)]);
  });
});

describe('an example', () => {
  it('is explained, at every level of every skill', () => {
    for (const skill of SKILLS.values()) {
      for (const [index, { name }] of skill.levels.entries()) {
        const { solution } = exampleOf(skill, index + 1, 1);
        expect(solution.explanation.length, `${skill.id}: ${name}`).toBeGreaterThan(0);
      }
    }
  });

  it('is always the same for a number, and another for the next', () => {
    const skill = SKILLS.get('addition');
    if (!skill) {
      throw new Error('No additions');
    }
    expect(exampleOf(skill, 3, 1)).toEqual(exampleOf(skill, 3, 1));
    expect(exampleOf(skill, 3, 1).key).not.toBe(exampleOf(skill, 3, 2).key);
  });
});
