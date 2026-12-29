import { type Block, line } from '../../content.js';
import { gcd, lcm } from '../../numbers.js';
import { list, whole } from '../written.js';

export const lcmOf = (numbers: readonly number[]): number => numbers.reduce((a, b) => lcm(a, b));
export const gcdOf = (numbers: readonly number[]): number => numbers.reduce((a, b) => gcd(a, b));

type Powers = ReadonlyMap<number, number>;

/** The prime factors of a number, each with how many times it's there. */
export const factorsOf = (value: number): Powers => {
  const powers = new Map<number, number>();
  let left = value;
  for (let prime = 2; left > 1; prime += 1) {
    while (left % prime === 0) {
      powers.set(prime, (powers.get(prime) ?? 0) + 1);
      left /= prime;
    }
  }
  return powers;
};

const SUPERSCRIPTS = '⁰¹²³⁴⁵⁶⁷⁸⁹';

/** `2² × 3`. */
export const writeFactors = (powers: Powers): string =>
  [...powers]
    .filter(([, power]) => power > 0)
    .toSorted(([a], [b]) => a - b)
    .map(([prime, power]) => `${prime}${power === 1 ? '' : (SUPERSCRIPTS[power] ?? '')}`)
    .join(' × ') || '1';

const primesIn = (numbers: readonly number[]): number[] => [
  ...new Set(numbers.flatMap((value) => [...factorsOf(value).keys()])),
];

const combine = (numbers: readonly number[], choose: (...powers: number[]) => number): Powers =>
  new Map(
    primesIn(numbers).map((prime) => [
      prime,
      choose(...numbers.map((value) => factorsOf(value).get(prime) ?? 0)),
    ]),
  );

/** A product and what it comes to, unless it's the same thing. */
const worth = (product: string, value: number): string =>
  product === String(value) ? product : `${product} = ${whole(value)}`;

const sentence = (product: string, value: number): string => `Sale ${worth(product, value)}`;

const factorLines = (numbers: readonly number[]): Block[] =>
  numbers.map((value) => line(`${value} = ${writeFactors(factorsOf(value))}`));

const lcmLine = (numbers: readonly number[]): Block =>
  line(
    `m.c.m.: todos los factores, cada uno con su mayor exponente. ${sentence(writeFactors(combine(numbers, Math.max)), lcmOf(numbers))}.`,
  );

const gcdLine = (numbers: readonly number[]): Block =>
  line(
    `m.c.d.: solo los factores que se repiten en todos, con su menor exponente. ${sentence(writeFactors(combine(numbers, Math.min)), gcdOf(numbers))}.`,
  );

/** How to work out the LCM, the GCD or both, by factors, as it's taught in the sixth year. */
export const explainFactors = (
  numbers: readonly number[],
  ask: 'lcm' | 'gcd' | 'both',
): Block[] => [
  line(`Descompón en factores ${list(numbers)}:`),
  ...factorLines(numbers),
  ...(ask === 'gcd' ? [] : [lcmLine(numbers)]),
  ...(ask === 'lcm' ? [] : [gcdLine(numbers)]),
];
