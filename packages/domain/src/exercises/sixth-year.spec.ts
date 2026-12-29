import { describe, expect, it } from 'vitest';

import type { AskedQuestion, ConfiguredExercise } from '../exercise.js';
import type { Response, Solution } from '../grading.js';

import { partsText, plainText } from '../content.js';
import { grade } from '../grading.js';
import { compare, minus, over, plus, type Rational, rational, times } from '../numbers.js';
import { evaluate } from '../testing/evaluate.js';
import { decimalFractionToDecimal, divideToDecimal } from './decimals/convert.js';
import { decimalProblem } from './decimals/problems.js';
import {
  compareTogether,
  completeTable,
  matchPairs,
  numberLine,
  orderTogether,
} from './decimals/together.js';
import { trueOrFalse } from './decimals/true-false.js';
import {
  fillGlasses,
  fractionOfFraction,
  recipe,
  totalFromPart,
  whatIsLeft,
} from './fractions/amounts.js';
import { compareFractions, orderFractions } from './fractions/compare.js';
import { findPair, lcmAndGcd, lcmOrGcd, productRule } from './multiples/lcm-gcd.js';
import { alwaysLeftOver, lcmGcdProblem, lcmOrGcdChoice } from './multiples/problems.js';

/** Each question is solved again here from what the child reads, by trying numbers or by another way. */

const many = (exercise: ConfiguredExercise, count = 400): AskedQuestion[] =>
  Array.from({ length: count }, (_, seed) => exercise.ask(`again-${seed}`));

type Kind = Solution['kind'];
const as = <K extends Kind>(solution: Solution, kind: K): Extract<Solution, { kind: K }> => {
  if (solution.kind !== kind) {
    throw new Error(`${solution.kind} is not ${kind}`);
  }
  return solution as Extract<Solution, { kind: K }>;
};
const responseAs = <K extends Kind>(response: Response, kind: K) => {
  if (response.kind !== kind) {
    throw new Error(`${response.kind} is not ${kind}`);
  }
  return response as Extract<Response, { kind: K }>;
};

/** The numbers and fractions of a text, in order. */
const numbersIn = (text: string): Rational[] =>
  [...text.matchAll(/\d+ \d+\/\d+|\d+\/\d+|\d+(?:,\d+)?/g)].map(([found]) => {
    const value = evaluate(found);
    if (!value) {
      throw new Error(`Not a number: ${found}`);
    }
    return value;
  });
const wholesIn = (text: string): number[] => numbersIn(text).map(({ n }) => n);

const divides = (a: number, b: number): boolean => b % a === 0;
const firstFrom = (from: number, test: (value: number) => boolean): number => {
  let value = from;
  while (!test(value)) {
    value += 1;
  }
  return value;
};
const leastMultiple = (numbers: readonly number[]): number =>
  firstFrom(1, (value) => numbers.every((each) => divides(each, value)));
const greatestDivisor = (numbers: readonly number[]): number => {
  const [first = 1] = numbers;
  return (
    first + 1 - firstFrom(1, (less) => numbers.every((each) => divides(first + 1 - less, each)))
  );
};

describe('LCM and GCD', () => {
  it('of two or three numbers', () => {
    for (const count of [2, 3]) {
      for (const { prompt, solution } of many(lcmOrGcd({ ask: 'lcm', count, max: 24 }))) {
        const numbers = wholesIn(plainText(prompt));
        expect(numbers).toHaveLength(count);
        expect(as(solution, 'number').value.n).toBe(leastMultiple(numbers));
      }
      for (const { prompt, solution } of many(lcmOrGcd({ ask: 'gcd', count, max: 60 }))) {
        expect(as(solution, 'number').value.n).toBe(greatestDivisor(wholesIn(plainText(prompt))));
      }
      for (const { prompt, solution } of many(lcmAndGcd({ count, max: 24 }))) {
        const numbers = wholesIn(plainText(prompt));
        expect(as(solution, 'numbers').rule).toEqual({
          type: 'exactly',
          values: [rational(leastMultiple(numbers)), rational(greatestDivisor(numbers))],
        });
      }
    }
  });

  it('is not 2 nearly always', () => {
    const answers = many(lcmOrGcd({ ask: 'gcd', count: 2, max: 60 })).map(
      ({ solution }) => as(solution, 'number').value.n,
    );
    expect(answers.filter((value) => value === 2).length / answers.length).toBeLessThan(0.15);
  });

  it('takes any pair that works, and only those', () => {
    for (const ask of ['lcm', 'gcd'] as const) {
      for (const { prompt, solution } of many(findPair({ ask }), 60)) {
        const [value = 0] = wholesIn(plainText(prompt));
        for (let a = 1; a <= 40; a += 3) {
          for (let b = 1; b <= 40; b += 1) {
            const found = ask === 'lcm' ? leastMultiple([a, b]) : greatestDivisor([a, b]);
            const { verdict } = grade(solution, { kind: 'numbers', texts: [String(a), String(b)] });
            const isRight = found === value && a !== b && a !== value && b !== value;
            expect(verdict === 'correct', `${ask} ${value}: ${a}, ${b}`).toBe(isRight);
          }
        }
      }
    }
  });

  it('gives a number back from the other three', () => {
    for (const { prompt, solution } of many(productRule({ max: 40 }))) {
      const text = plainText(prompt);
      const { value } = as(solution, 'number');
      if (text.startsWith('El m.c.m.')) {
        const [multiple = 0, divisor = 0, known = 0] = wholesIn(text);
        expect(leastMultiple([known, value.n])).toBe(multiple);
        expect(greatestDivisor([known, value.n])).toBe(divisor);
      } else {
        const [product = 0, known = 0] = wholesIn(text);
        expect(value.n * known).toBe(product);
      }
    }
  });

  it('solves its problems', () => {
    for (const { prompt, solution } of many(lcmGcdProblem({ ask: 'lcm' }))) {
      expect(as(solution, 'number').value.n).toBe(leastMultiple(wholesIn(plainText(prompt))));
    }
    for (const { prompt, solution } of many(lcmGcdProblem({ ask: 'gcd' }))) {
      expect(as(solution, 'number').value.n).toBe(greatestDivisor(wholesIn(plainText(prompt))));
    }
    for (const { prompt, solution } of many(lcmOrGcdChoice({}))) {
      const isSharing = /iguales/.test(plainText(prompt));
      expect(as(solution, 'choice').option).toBe(isSharing ? 1 : 0);
    }
  });

  it('counts what always leaves some over', () => {
    for (const { prompt, solution } of many(alwaysLeftOver({}))) {
      const text = plainText(prompt);
      const sizes = [...text.matchAll(/de (\d+) en \1/g)].map(([, size]) => Number(size));
      const left = Number(/siempre sobran? (\d)/.exec(text)?.[1]);
      const least = Number(/Son más de (\d+)/.exec(text)?.[1]);
      expect(sizes.length).toBeGreaterThan(1);
      expect(as(solution, 'number').value.n, text).toBe(
        firstFrom(least + 1, (value) => sizes.every((size) => value % size === left)),
      );
    }
  });
});

describe('comparing', () => {
  const exercises = [
    compareFractions({ same: 'denominator', denominators: 12 }),
    compareFractions({ same: 'numerator', denominators: 12 }),
    compareFractions({ same: 'neither', denominators: 12 }),
    compareTogether({}),
  ];

  it('puts the right sign', () => {
    for (const { prompt, response, solution } of exercises.flatMap((each) => many(each))) {
      const [a, b] = numbersIn(plainText(prompt)) as [Rational, Rational];
      const { option } = as(solution, 'choice');
      const sign = partsText(responseAs(response, 'choice').options[option] ?? []);
      expect(Math.sign(compare(a, b)), plainText(prompt)).toBe({ '>': 1, '<': -1, '=': 0 }[sign]);
    }
  });

  it('orders', () => {
    for (const { prompt, response, solution } of [
      ...many(orderFractions({ count: 4, common: [12, 24, 30, 60] })),
      ...many(orderTogether({ count: 4 })),
    ]) {
      const { items } = responseAs(response, 'place');
      const values = as(solution, 'place').items.map(
        (item) => evaluate(partsText(items[item] ?? [])) as Rational,
      );
      const direction = plainText(prompt).includes('de menor a mayor') ? -1 : 1;
      for (const [index, value] of values.slice(1).entries()) {
        expect(Math.sign(compare(values[index] as Rational, value))).toBe(direction);
      }
    }
  });

  it('knows what is true', () => {
    for (const { prompt, solution } of many(trueOrFalse({}))) {
      const [, left = '', sign = '', right = ''] =
        /\? (.+) ([=<>]) (.+)$/.exec(plainText(prompt)) ?? [];
      const difference = compare(evaluate(left) as Rational, evaluate(right) as Rational);
      const isTrue =
        sign === '=' ? difference === 0 : sign === '>' ? difference > 0 : difference < 0;
      expect(as(solution, 'choice').option, plainText(prompt)).toBe(isTrue ? 0 : 1);
    }
  });
});

describe('matching', () => {
  const placed = ({ response, solution }: AskedQuestion): [string, string][] => {
    const { slots, items } = responseAs(response, 'place');
    return as(solution, 'place').items.map((item, slot) => [
      partsText(slots[slot] ?? []),
      partsText(items[item] ?? []),
    ]);
  };

  it('pairs what is worth the same', () => {
    for (const question of many(matchPairs({ count: 4, names: false }))) {
      for (const [fraction, decimal] of placed(question)) {
        expect(evaluate(fraction)).toEqual(evaluate(decimal));
      }
    }
  });

  it('reads the number line', () => {
    for (const question of [
      ...many(numberLine({ to: 1, count: 3 })),
      ...many(numberLine({ to: 2, count: 4 })),
    ]) {
      const drawn = question.prompt.find((block) => block.type === 'number-line');
      for (const [label, item] of placed(question)) {
        const step = drawn?.points.find((point) => point.label === label)?.step ?? 0;
        expect(evaluate(item)).toEqual(rational(step, drawn?.divisions));
      }
    }
  });

  it('fills the table with what its row says', () => {
    const names = new Map(
      many(matchPairs({ count: 4, names: true }))
        .flatMap(placed)
        .map(([decimal, name]) => [name, decimal]),
    );
    for (const question of many(completeTable({ rows: 4 }))) {
      const table = question.prompt.find((block) => block.type === 'table');
      const filled = new Map(placed(question));
      for (const row of table?.rows ?? []) {
        const cells = row.map((cell) =>
          partsText(cell).replace(/^… \((.)\)$/, (_, label: string) => filled.get(label) ?? ''),
        );
        const [fraction = '', decimal = '', name = ''] = cells;
        expect(evaluate(fraction)).toEqual(evaluate(decimal));
        expect(names.get(name)).toBe(decimal);
      }
    }
  });
});

describe('fraction problems', () => {
  const ONE = rational(1);
  /** What the text says, and the answer. */
  const solved = (exercise: ConfiguredExercise): [string, Rational[], Rational][] =>
    many(exercise).map(({ prompt, solution }) => {
      if (solution.kind !== 'number' && solution.kind !== 'fraction') {
        throw new Error(solution.kind);
      }
      return [plainText(prompt), numbersIn(plainText(prompt)), solution.value];
    });

  it('come out', () => {
    for (const [text, [a = ONE, b = ONE], value] of solved(whatIsLeft({}))) {
      expect(plus(plus(a, b), value), text).toEqual(ONE);
    }
    for (const [text, [total = ONE, size = ONE], value] of solved(fillGlasses({}))) {
      expect(times(size, value), text).toEqual(total);
    }
    for (const [text, [a = ONE, b = ONE], value] of solved(fractionOfFraction({}))) {
      expect(value, text).toEqual(times(a, b));
    }
    for (const [text, [people = ONE, amount = ONE, others = ONE], value] of solved(recipe({}))) {
      expect(times(over(value, others), people), text).toEqual(amount);
    }
    for (const [text, numbers, value] of solved(totalFromPart({ denominators: 9, part: 30 }))) {
      const [part = ONE, fraction = ONE] = numbers.toSorted((a, b) => compare(b, a));
      expect(times(value, fraction), text).toEqual(part);
    }
  });

  it('with decimals come out', () => {
    const about = (kind: 'price' | 'cut' | 'trip' | 'several') =>
      solved(decimalProblem({ about: [kind] }));
    for (const [text, [cost = ONE, part = ONE], value] of about('price')) {
      expect(value, text).toEqual(times(cost, part));
    }
    for (const [text, [total = ONE, part = ONE], value] of about('cut')) {
      expect(value, text).toEqual(minus(total, part));
    }
    for (const [text, [part = ONE, other = ONE], value] of about('trip')) {
      expect(value, text).toEqual(plus(part, other));
    }
    for (const [text, [count = ONE, part = ONE], value] of about('several')) {
      expect(value, text).toEqual(times(count, part));
    }
  });
});

describe('decimals', () => {
  it('are rounded as in class', () => {
    for (const { prompt, solution } of many(divideToDecimal({ ends: false }))) {
      const [asked = rational(1)] = numbersIn(plainText(prompt).split(': ')[1] ?? '');
      expect(as(solution, 'number').value).toEqual(
        rational(Math.round((asked.n / asked.d) * 100), 100),
      );
    }
  });

  it('knows a comma written for the line of the fraction', () => {
    const question = many(decimalFractionToDecimal({ powers: [10] })).find(
      ({ key }) => key === '7/10',
    );
    expect(question && grade(question.solution, { kind: 'number', text: '7,10' }).mistake?.id).toBe(
      'joined-with-a-comma',
    );
  });
});
