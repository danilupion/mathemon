import type { Rng } from '../random.js';

import { formatNumber, type Rational, rational } from '../numbers.js';

/** How exercises write numbers in their texts. */

export const whole = (value: number): string => formatNumber(rational(value));

/** `3/4`, or `3` when it's a whole number: what `line` and `sum` read as a fraction. */
export const fraction = ({ n, d }: Rational): string => (d === 1 ? String(n) : `${n}/${d}`);

/** "4 y 6", "4, 6 y 9". Before a number that sounds like "i" there's none in the ones used here. */
export const list = (items: readonly (number | string)[]): string =>
  items.length < 2
    ? items.join('')
    : `${items.slice(0, -1).join(', ')} y ${String(items.at(-1) ?? '')}`;

/** Something to pick from that takes a while to work out, worked out once. */
export const once = <Params, Item>(
  work: (params: Params) => readonly Item[],
): ((params: Params, rng: Rng) => Item) => {
  const known = new Map<string, readonly Item[]>();
  return (params, rng) => {
    const key = JSON.stringify(params);
    const items = known.get(key) ?? work(params);
    known.set(key, items);
    return rng.pick(items);
  };
};

/** The whole numbers from `first` to `last`. */
export const range = (first: number, last: number): number[] =>
  Array.from({ length: last - first + 1 }, (_, index) => first + index);

/** `1/2 litro`, but `3/4 de litro`. */
export const measure = ({ n, d }: Rational, unit: string): string =>
  d === 2 && n === 1 ? `1/2 ${unit}` : `${n}/${d} de ${unit}`;
