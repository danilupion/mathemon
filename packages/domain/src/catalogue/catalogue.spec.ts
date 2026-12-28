import { describe, expect, it } from 'vitest';

import type { Block, Operator } from '../content.js';

import { blockSchema } from '../content.js';
import { grade, responseSchema, solutionSchema } from '../grading.js';
import { formatNumber } from '../numbers.js';
import { FIRST_YEAR, LAST_YEAR } from '../skills.js';
import { CATALOGUE, SKILLS } from './index.js';

const skills = CATALOGUE.flatMap((subject) => subject.topics).flatMap((topic) => topic.skills);
const levels = skills.flatMap((skill) =>
  skill.levels.map((level, index) => ({ title: `${skill.id} ${index + 1}: ${level.name}`, level })),
);

const OPERATIONS: Readonly<Record<Operator, (a: number, b: number) => number>> = {
  add: (a, b) => a + b,
  subtract: (a, b) => a - b,
  multiply: (a, b) => a * b,
  divide: (a, b) => a / b,
};

/** Works out a prompt that is one operation on whole numbers, without the exercise's help. */
const workOut = (prompt: readonly Block[]): number | undefined => {
  const [block, ...rest] = prompt;
  return rest.length === 0 && block?.type === 'operation'
    ? block.operands.map(({ n }) => n).reduce(OPERATIONS[block.operator])
    : undefined;
};

describe('the catalogue', () => {
  it('never repeats a skill id', () => {
    expect(SKILLS.size).toBe(skills.length);
  });

  it('requires only skills it has, and never in a circle', () => {
    const visit = (id: string, path: readonly string[]): void => {
      expect(path).not.toContain(id);
      const skill = SKILLS.get(id);
      expect(skill, `${id}, required by ${path.at(-1)}`).toBeDefined();
      for (const required of skill?.requires ?? []) {
        visit(required, [...path, id]);
      }
    };
    for (const id of SKILLS.keys()) {
      visit(id, []);
    }
  });

  it('orders the levels of a skill by school year', () => {
    for (const { id, levels: own } of skills) {
      const years = own.map((level) => level.year);
      expect(years.length, id).toBeGreaterThan(0);
      expect(years, id).toEqual(years.toSorted((a, b) => a - b));
      expect(
        years.every((year) => year >= FIRST_YEAR && year <= LAST_YEAR),
        id,
      ).toBe(true);
    }
  });
});

// Children's histories name an exercise, its version and a seed. If this changes, the exercise now asks something else
// for old seeds: raise its version, then update the snapshot.
it('asks for old seeds what it always did', () => {
  expect(
    levels.flatMap(({ level }) =>
      level.exercises.map((exercise) => {
        const { exercise: id, version, key } = exercise.ask('pinned');
        return `${id}@${version} ${key}`;
      }),
    ),
  ).toMatchInlineSnapshot(`
    [
      "arithmetic.addition@1 8+1",
      "arithmetic.addition@1 7+9",
      "arithmetic.addition@1 89+10",
      "arithmetic.addition@1 47+89",
      "arithmetic.addition@1 699+200",
      "arithmetic.addition@1 537+969",
      "arithmetic.addition@1 79537+81869",
      "arithmetic.subtraction@1 9-7",
      "arithmetic.subtraction@1 99-47",
      "arithmetic.subtraction@1 56-39",
      "arithmetic.subtraction@1 699-437",
      "arithmetic.subtraction@1 637-579",
      "arithmetic.subtraction@1 88537-69869",
      "arithmetic.times-table@1 2x8",
      "arithmetic.times-table@1 10x8",
      "arithmetic.times-table@1 5x8",
      "arithmetic.times-table@1 3x8",
      "arithmetic.times-table@1 4x8",
      "arithmetic.times-table@1 6x8",
      "arithmetic.times-table@1 7x8",
      "arithmetic.times-table@1 8x8",
      "arithmetic.times-table@1 9x8",
      "arithmetic.times-table@1 10x8",
      "arithmetic.multiplication@1 91x7",
      "arithmetic.multiplication@1 912x7",
      "arithmetic.multiplication@1 91x76",
      "arithmetic.multiplication@1 912x76",
      "arithmetic.multiplication@1 912x767",
      "arithmetic.division@1 63:9",
      "arithmetic.division@1 684:9",
      "arithmetic.division@1 6903:9",
      "arithmetic.division@1 6916:91",
      "arithmetic.division@1 69797:91",
    ]
  `);
});

describe.each(levels)('$title', ({ level }) => {
  const questions = level.exercises.flatMap((exercise) =>
    Array.from({ length: 300 }, (_, seed) => exercise.ask(`seed-${seed}`)),
  );

  it('asks questions that can be kept and read back', () => {
    for (const { prompt, response, solution } of questions) {
      expect(prompt.map((block) => blockSchema.parse(block))).toEqual(prompt);
      expect(responseSchema.parse(response)).toEqual(response);
      expect(solutionSchema.parse(JSON.parse(JSON.stringify(solution)))).toEqual(solution);
    }
  });

  it('asks the same question for the same seed', () => {
    for (const exercise of level.exercises) {
      expect(exercise.ask('again')).toEqual(exercise.ask('again'));
    }
  });

  it('has the right solution, and takes it as an answer', () => {
    for (const { prompt, solution } of questions) {
      const expected = workOut(prompt);
      if (expected !== undefined) {
        expect(solution.value).toEqual({ n: expected, d: 1 });
      }
      expect(grade(solution, { kind: 'number', text: formatNumber(solution.value) })).toEqual({
        verdict: 'correct',
      });
    }
  });

  it('never takes a known mistake for the right answer', () => {
    for (const { solution } of questions) {
      for (const mistake of solution.mistakes) {
        expect(grade(solution, { kind: 'number', text: formatNumber(mistake.value) }).verdict).toBe(
          'incorrect',
        );
      }
    }
  });
});
