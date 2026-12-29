import type { Skill, Subject } from '../skills.js';

import { decimals } from './decimals.js';
import { fractions } from './fractions.js';
import { multiples } from './multiples.js';
import { operations } from './operations.js';

/** Everything Mathemon can ask. A new subject, topic or skill is an entry here; nothing else needs to know. */
export const CATALOGUE: readonly Subject[] = [
  { id: 'maths', name: 'Matemáticas', topics: [operations, multiples, fractions, decimals] },
];

export const SKILLS: ReadonlyMap<string, Skill> = new Map(
  CATALOGUE.flatMap((subject) => subject.topics)
    .flatMap((topic) => topic.skills)
    .map((skill) => [skill.id, skill]),
);
