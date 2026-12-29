import { describe, expect, it } from 'vitest';

import type { Answer, Solution } from '../grading.js';

import { type Block, blockSchema, partsText, plainText } from '../content.js';
import {
  answerSchema,
  fits,
  grade,
  hintFor,
  responseSchema,
  rightAnswer,
  solutionParts,
  solutionSchema,
} from '../grading.js';
import { compare, formatNumber, over, type Rational, rational, times } from '../numbers.js';
import { REACHED } from '../pokemon/reached.js';
import { isFrom } from '../pokemon/regions.js';
import { createRound, ROUND_SIZE } from '../round.js';
import { FIRST_YEAR, LAST_YEAR } from '../skills.js';
import { evaluate, statements } from '../testing/evaluate.js';
import { CATALOGUE, SKILLS } from './index.js';

const skills = CATALOGUE.flatMap((subject) => subject.topics).flatMap((topic) => topic.skills);
const levels = skills.flatMap((skill) =>
  skill.levels.map((level, index) => ({ title: `${skill.id} ${index + 1}: ${level.name}`, level })),
);

/** What a sum on the page comes to, worked out without the exercise's help; undefined when it's told in words. */
const workOut = (prompt: readonly Block[]): Rational | undefined => {
  const last = prompt.at(-1);
  if (last?.type === 'operation') {
    return evaluate(plainText([last]));
  }
  if (last?.type !== 'line' || !last.large) {
    return undefined;
  }
  const [left = '', right = ''] = plainText([last]).split(' = ');
  const value = evaluate(left.replace(/^(.*) de (.*)$/, '$1 × $2'));
  // `3/4 = …/20` asks for one of its two numbers.
  const [n, d] = right.split('/');
  if (value === undefined || d === undefined) {
    return right === '…' ? value : undefined;
  }
  return n === '…' ? times(value, rational(Number(d))) : over(rational(Number(n)), value);
};

/** The answers of who makes each of the mistakes a solution knows. */
const mistaken = (solution: Solution): { id: string; answer: Answer }[] => {
  switch (solution.kind) {
    case 'number':
      return solution.mistakes.map(({ id, value }) => ({
        id,
        answer: { kind: 'number', text: formatNumber(value) },
      }));
    case 'fraction':
      return solution.mistakes.map(({ id, value }) => ({
        id,
        answer: { kind: 'fraction', n: String(value.n), d: String(value.d) },
      }));
    case 'numbers':
      return solution.mistakes.map(({ id, values }) => ({
        id,
        answer: { kind: 'numbers', texts: values.map(formatNumber) },
      }));
    case 'choice':
      return solution.mistakes.map(({ id, option }) => ({
        id,
        answer: { kind: 'choice', option },
      }));
    case 'place':
      return solution.mistakes.map(({ id, items }) => ({ id, answer: { kind: 'place', items } }));
  }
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

  it('gives each skill a Pokémon of its own, from a region some exercise leads to', () => {
    const mascots = [...SKILLS.values()].map(({ mascot }) => mascot);
    expect(new Set(mascots).size).toBe(mascots.length);
    const all = [
      ...mascots,
      ...CATALOGUE.flatMap(({ topics }) => topics).map(({ mascot }) => mascot),
    ];
    // The app has the images of those regions only.
    expect(all.filter((mascot) => !REACHED.some((region) => isFrom(region, mascot)))).toEqual([]);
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
      "arithmetic.division@2 63:9",
      "arithmetic.division@2 684:9",
      "arithmetic.division@2 6903:9",
      "arithmetic.division@2 6916:91",
      "arithmetic.division@2 69797:91",
      "arithmetic.division-with-remainder@1 71:9",
      "arithmetic.division-with-remainder@1 692:9",
      "arithmetic.division-with-remainder@1 6911:9",
      "arithmetic.division-with-remainder@1 7003:91",
      "arithmetic.division-with-remainder@1 69884:91",
      "multiples.lcm-or-gcd@1 lcm 12 18",
      "multiples.lcm-or-gcd@1 gcd 38 57",
      "multiples.lcm-and-gcd@1 24 36",
      "multiples.lcm-or-gcd@1 lcm 8 12 20",
      "multiples.lcm-or-gcd@1 gcd 22 33 55",
      "multiples.lcm-and-gcd@1 8 12 20",
      "multiples.find-pair@1 lcm 48",
      "multiples.find-pair@1 gcd 20",
      "multiples.product-rule@1 gcd 24 36",
      "multiples.problem@1 runners 50 90",
      "multiples.problem@1 fruit 72 99",
      "multiples.which-one@1 fruit 72 99",
      "multiples.problem@1 fruit 72 99",
      "multiples.always-left-over@1 9 10 + 3",
      "fractions.complete-equivalent@1 1/6=5/30 n",
      "fractions.simplify@1 5/30",
      "fractions.complete-equivalent@1 10/11=100/110 n",
      "fractions.simplify@1 100/110",
      "fractions.common-denominator@1 10/11 2/5",
      "fractions.compare@1 9/12 ? 11/12",
      "fractions.compare@1 5/11 ? 5/12",
      "fractions.compare@1 10/11 ? 3/4",
      "fractions.order@1 < 1/12 3/4 11/12",
      "fractions.order@1 < 1/10 2/5 9/10 11/12",
      "fractions.mixed-to-fraction@1 5 5/7",
      "fractions.fraction-to-mixed@1 40/7",
      "fractions.mixed-to-fraction@1 11 3/11",
      "fractions.fraction-to-mixed@1 124/11",
      "fractions.add-subtract@1 10/11−4/11",
      "fractions.add-subtract@1 1/10+1/2",
      "fractions.multiply-divide@1 4/9×6/7",
      "fractions.multiply-divide@1 5/9:4/5",
      "fractions.combined@1 4/5:(5/6−1/4)",
      "fractions.combined@1 2/5+1/6:5/6",
      "fractions.of-amount@1 1/6 60",
      "fractions.of-amount@1 10/11 495",
      "fractions.total-from-part@1 7/9 161",
      "fractions.what-is-left@1 3/10 1/2",
      "fractions.fill@1 1/10 2",
      "fractions.of-fraction@1 7/8 5/6",
      "fractions.recipe@1 5/8 2 5",
      "fractions.what-is-left@1 3/10 1/2",
      "fractions.fill@1 1/10 2",
      "fractions.of-fraction@1 7/8 5/6",
      "fractions.recipe@1 5/8 2 5",
      "fractions.total-from-part@1 7/9 161",
      "decimals.shaded-fraction@1 7/10",
      "decimals.shaded-decimal@1 73/100",
      "decimals.from-decimal-fraction@1 145/100",
      "decimals.from-decimal-fraction@1 1443/1000",
      "decimals.to-decimal-fraction@1 31/50",
      "decimals.divide@1 7/4",
      "decimals.divide@1 5/12",
      "decimals.to-fraction@1 1,12",
      "decimals.to-fraction@1 1,125",
      "decimals.match-pairs@1 1/50 3/8 4/5 5/1000",
      "decimals.match-pairs@1 0,005 0,02 0,375 0,8",
      "decimals.number-line@1 1/4 3/4 0,5 1/4",
      "decimals.number-line@1 2/4 3/2 1,75 1/2 0,75",
      "decimals.table@1 1/50?2 3/8?1 4/5?1 5/1000?0",
      "decimals.compare@1 1/8 ? 0,07",
      "decimals.order@1 > 0,8 3/8 0,02 1/200",
      "decimals.true-false@1 1/8 = 4/11",
      "decimals.problem@1 Hay 6 trozos de cinta, de 3/5 de metro cada uno. ¿Cuántos metros son en total?",
      "decimals.problem@1 El litro de aceite cuesta 5,20 €. ¿Cuánto cuestan 3/5 de litro?",
      "decimals.problem@1 Hay 6 trozos de cinta, de 3/5 de metro cada uno. ¿Cuántos metros son en total?",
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
    for (const { prompt, response, solution } of questions) {
      const expected = workOut(prompt);
      if (expected !== undefined && (solution.kind === 'number' || solution.kind === 'fraction')) {
        const isRounded = plainText(prompt).includes('≈');
        expect(isRounded || solution.value, plainText(prompt)).toEqual(isRounded || expected);
      }
      const answer = answerSchema.parse(rightAnswer(solution));
      expect(fits(response, answer), plainText(prompt)).toBe(true);
      expect(grade(solution, answer), plainText(prompt)).toEqual({ verdict: 'correct' });
    }
  });

  it('can be answered with the keys there are', () => {
    for (const { response, solution } of questions) {
      const values =
        solution.kind === 'number'
          ? [solution.value]
          : solution.kind === 'numbers' && solution.rule.type === 'exactly'
            ? solution.rule.values
            : [];
      for (const value of values) {
        expect(value.n).toBeGreaterThanOrEqual(0);
        expect(formatNumber(value).length).toBeLessThanOrEqual(12);
        expect(value.d === 1 || ('decimals' in response && response.decimals)).toBe(true);
        expect(formatNumber(value)).not.toContain('/');
      }
    }
  });

  it('knows its mistakes: none is right, and each is told', () => {
    for (const { prompt, solution } of questions) {
      for (const { id, answer } of mistaken(solution)) {
        const { verdict, mistake } = grade(solution, answerSchema.parse(answer));
        expect(verdict, `${plainText(prompt)} ${id}`).toBe('incorrect');
        expect(mistake?.id).toBe(id);
        expect(hintFor(solution, id)).toBeDefined();
      }
    }
  });

  it('explains it with sums that are true, down to the answer', () => {
    for (const { prompt, response, solution } of questions) {
      const steps = solution.explanation.map((block) => plainText([block]));
      for (const { text, sign, left, right } of steps.flatMap(statements)) {
        const difference = Math.sign(compare(left, right));
        expect(difference, `${plainText(prompt)} ⇒ ${text}`).toBe(
          { '<': -1, '=': 0, '>': 1 }[sign],
        );
      }
      if (solution.kind === 'number' || solution.kind === 'fraction') {
        const answer = partsText(solutionParts(response, solution));
        const [value = ''] = answer.split(/ (?=[a-zñ€])/);
        // A shaded part is told as it's drawn, 2/6, and is right that way too.
        const isAsDrawn = solution.kind === 'fraction' && solution.form === 'any';
        expect(
          isAsDrawn || steps.join(' ').includes(value),
          `${answer} in ${steps.join(' ')}`,
        ).toBe(true);
      }
    }
  });

  it('is written without slips', () => {
    for (const { prompt, solution } of questions) {
      const texts = [
        plainText(prompt),
        ...solution.explanation.map((block) => plainText([block])),
        ...solution.mistakes.map(({ hint }) => hint),
      ];
      for (const written of texts) {
        expect(written).not.toMatch(
          /undefined|NaN|\.\.|\s\s(?!\s)|\s[.,;?!]|\b1 (?:partes|unidades|ceros)\b/,
        );
      }
    }
  });
});

describe.each(skills)('$id', (skill) => {
  it('has a round of different questions at every level', () => {
    for (const index of skill.levels.keys()) {
      for (const seed of ['a', 'b', 'c']) {
        const round = createRound({ skill, level: index + 1, size: ROUND_SIZE, seed });
        expect(new Set(round.map(({ key }) => key)).size, `${skill.id} ${index + 1}`).toBe(
          ROUND_SIZE,
        );
      }
    }
  });
});

it('gives every option of a choice its turn', () => {
  for (const { title, level } of levels) {
    for (const exercise of level.exercises) {
      const chosen = Array.from({ length: 300 }, (_, seed) => exercise.ask(`seed-${seed}`)).flatMap(
        ({ response, solution }) =>
          response.kind === 'choice' && solution.kind === 'choice'
            ? [{ options: response.options.length, option: solution.option }]
            : [],
      );
      for (const option of [0, 1]) {
        const share = chosen.filter((each) => each.option === option).length / chosen.length;
        expect(chosen.length === 0 || share > 0.25, `${title}: ${option}`).toBe(true);
      }
    }
  }
});
