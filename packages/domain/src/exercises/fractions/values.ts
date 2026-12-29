import { gcd, type Rational } from '../../numbers.js';
import { range } from '../written.js';

/** A fraction as it's written, in lowest terms or not. */
export interface Written {
  readonly n: number;
  readonly d: number;
}

export const write = ({ n, d }: Written): string => `${n}/${d}`;

/** Every fraction in lowest terms between 0 and 1, with these denominators. */
export const properFractions = (denominators: readonly number[]): Rational[] =>
  denominators.flatMap((d) =>
    range(1, d - 1)
      .filter((n) => gcd(n, d) === 1)
      .map((n) => ({ n, d })),
  );

/** The same fraction with another denominator, a multiple of its own. */
export const withDenominator = ({ n, d }: Written, denominator: number): Written => ({
  n: (n * denominator) / d,
  d: denominator,
});
