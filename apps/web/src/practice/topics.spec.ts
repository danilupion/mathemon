import { SKILLS } from '@mathemon/domain/catalogue/index';
import { describe, expect, it } from 'vitest';

import { topicFor, topicsFor } from './topics';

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
});
