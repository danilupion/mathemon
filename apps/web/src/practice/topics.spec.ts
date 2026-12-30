import type { SkillStateView } from '@mathemon/domain/views';

import { SKILLS } from '@mathemon/domain/catalogue/index';
import { describe, expect, it } from 'vitest';

import { pinnedFor, topicFor, topicsFor } from './topics';

const state = (skill: string, change: Partial<SkillStateView> = {}) =>
  [skill, { skill, level: 2, due: false, mastered: [], choice: null, ...change }] as const;

describe('the topics for a school year', () => {
  it('start with what is most of that year', () => {
    expect(topicsFor(6)[0]?.topic.id).toBe('fractions');
    expect(topicsFor(1)[0]?.topic.id).toBe('operations');
  });

  it('are only operations for the youngest, with the rest for later', () => {
    const [first, ...rest] = topicsFor(1);
    expect(first?.now.map(({ skill }) => skill.id)).toContain('addition');
    expect(rest.every(({ now }) => now.length === 0)).toBe(true);
  });

  it('leave no skill out', () => {
    for (const year of [1, 4, 10]) {
      const skills = topicsFor(year).flatMap(({ now, later }) => [...now, ...later]);
      expect(new Set(skills.map(({ skill }) => skill.id))).toEqual(new Set(SKILLS.keys()));
    }
  });

  it('are found by their id', () => {
    expect(topicFor('fractions', 6)?.later).toEqual([]);
    expect(topicFor('cooking', 6)).toBeUndefined();
  });

  it('have each skill at the level where the child is', () => {
    const [operations] = topicsFor(2, new Map([state('addition', { level: 6, due: true })]));
    expect(operations?.now.find(({ skill }) => skill.id === 'addition')).toMatchObject({
      level: 6,
      due: true,
    });
  });

  it('leave out what the family has hidden, and a topic with nothing else', () => {
    const hidden = ['lcm-gcd', 'lcm-gcd-problems', 'addition'];
    const states = new Map(hidden.map((skill) => state(skill, { choice: 'hidden' })));
    const topics = topicsFor(6, states);
    expect(topics.map(({ topic }) => topic.id)).not.toContain('multiples');
    expect(
      topicFor('operations', 6, states)?.now.some(({ skill }) => skill.id === 'addition'),
    ).toBe(false);
  });

  it('say what the family wants first, also from later years', () => {
    const states = new Map(['subtraction', 'lcm-gcd'].map((id) => state(id, { choice: 'pinned' })));
    expect(pinnedFor(2, states).map(({ skill }) => skill.id)).toEqual(['subtraction', 'lcm-gcd']);
  });
});
