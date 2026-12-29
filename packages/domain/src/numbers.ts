import { z } from 'zod';

/**
 * Exact numbers. Everything an exercise shows, expects or receives is a fraction in lowest terms with a positive
 * denominator, never a float: 0,1 + 0,2 is 0,3, and 1/3 is 1/3.
 */
export interface Rational {
  readonly n: number;
  readonly d: number;
}

/** The greatest common divisor of two whole numbers. */
export const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));

/** The least common multiple of two whole numbers above zero. */
export const lcm = (a: number, b: number): number => (a / gcd(a, b)) * b;

export const rational = (n: number, d = 1): Rational => {
  if (!Number.isSafeInteger(n) || !Number.isSafeInteger(d) || d === 0) {
    throw new RangeError(`Not an exact fraction: ${n}/${d}`);
  }
  const divisor = gcd(n, d) * (d < 0 ? -1 : 1);
  // `+ 0` turns the -0 that 0 / -1 gives into 0.
  return { n: n / divisor + 0, d: d / divisor };
};

export const rationalSchema = z
  .object({ n: z.int(), d: z.int().positive() })
  .refine(({ n, d }) => gcd(n, d) === 1, 'Not in lowest terms');

export const equals = (a: Rational, b: Rational): boolean => a.n === b.n && a.d === b.d;

export const plus = (a: Rational, b: Rational): Rational =>
  rational(a.n * b.d + b.n * a.d, a.d * b.d);

export const minus = (a: Rational, b: Rational): Rational =>
  rational(a.n * b.d - b.n * a.d, a.d * b.d);

export const times = (a: Rational, b: Rational): Rational => rational(a.n * b.n, a.d * b.d);

/** Throws when dividing by zero. */
export const over = (a: Rational, b: Rational): Rational => rational(a.n * b.d, a.d * b.n);

/** Below zero when `a` is the smaller one, above when it's the larger one, 0 when they're the same. */
export const compare = (a: Rational, b: Rational): number => a.n * b.d - b.n * a.d;

const MAX_DIGITS = 15;
const PLAIN = /^\d+$/;
const GROUPED = /^[1-9]\d{0,2}(?:\.\d{3})+$|^[1-9]\d{0,2}(?: \d{3})+$/;
const POINT_DECIMAL = /^(\d+)\.(\d+)$/;

/**
 * Reads a number as a child in Spain writes it: decimal comma, thousands apart by a space or a point ("13 212,50",
 * "1.138"). A single point that can't be a thousands separator is read as a decimal one ("3.5", "0.125"), since that
 * is what many keyboards offer. Undefined when it isn't a number.
 */
export const parseNumber = (text: string): Rational | undefined => {
  const clean = text.trim().replaceAll(/\s+/g, ' ').replace(/^[−–]/, '-');
  const negative = clean.startsWith('-');
  const [whole = '', decimals, ...rest] = clean.replace(/^[-+] ?/, '').split(',');
  if (rest.length > 0 || (decimals !== undefined && !PLAIN.test(decimals))) {
    return undefined;
  }

  let digits: string;
  let scale = decimals?.length ?? 0;
  const pointed = decimals === undefined && !GROUPED.test(whole) ? POINT_DECIMAL.exec(whole) : null;
  if (pointed) {
    const [, integer = '', fraction = ''] = pointed;
    digits = integer + fraction;
    scale = fraction.length;
  } else if (PLAIN.test(whole) || GROUPED.test(whole)) {
    digits = whole.replaceAll(/[. ]/g, '') + (decimals ?? '');
  } else {
    return undefined;
  }
  if (digits.length > MAX_DIGITS) {
    return undefined;
  }
  return rational(Number(digits) * (negative ? -1 : 1), 10 ** scale);
};

/** Four digits stay together and longer numbers are grouped, as Spanish schoolbooks do: 1138, 13 212. */
const group = (digits: string): string =>
  digits.length > 4 ? digits.replaceAll(/\B(?=(?:\d{3})+$)/g, '\u00A0') : digits;

/** Writes a number for a child in Spain; one with no finite decimal form is written as a fraction. */
export const formatNumber = ({ n, d }: Rational): string => {
  const sign = n < 0 ? '−' : '';
  const size = Math.abs(n);
  for (let scale = 0, power = 1; power <= 10 ** MAX_DIGITS; scale += 1, power *= 10) {
    if (power % d === 0) {
      const scaled = String(size * (power / d)).padStart(scale + 1, '0');
      const whole = group(scaled.slice(0, scaled.length - scale));
      return scale === 0 ? sign + whole : `${sign}${whole},${scaled.slice(-scale)}`;
    }
  }
  return `${sign}${size}/${d}`;
};

/** An amount in euros, always with its cents: 10,80. */
export const formatMoney = (value: Rational): string => {
  const [whole = '', cents = ''] = formatNumber(value).split(',');
  return `${whole},${cents.padEnd(2, '0')}`;
};
