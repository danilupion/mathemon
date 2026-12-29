import type { Block, Part } from '../content.js';
import type { Question } from '../exercise.js';

import { line, parts, sum } from '../content.js';
import { compare, type Rational } from '../numbers.js';
import { type Rng, shuffle } from '../random.js';

/** What comparing and ordering ask for, whatever way the numbers are written. */

/** A number and how the question writes it: `3/4`, `0,75`. */
export interface Shown {
  readonly value: Rational;
  readonly text: string;
}

const SIGNS = ['>', '<', '='] as const;
const OPTIONS: readonly Part[][] = SIGNS.map((sign) => [{ type: 'text', text: sign }]);

const signOf = (a: Rational, b: Rational): (typeof SIGNS)[number] => {
  const difference = compare(a, b);
  return difference > 0 ? '>' : difference < 0 ? '<' : '=';
};

/** `a □ b`: greater, less or equal. `trap` is what to say to who takes the other sign, when there's a known reason. */
export const askSign = (
  a: Shown,
  b: Shown,
  steps: readonly Block[],
  trap?: { id: string; hint: string },
): Question => {
  const sign = signOf(a.value, b.value);
  const reversed = sign === '>' ? '<' : '>';
  return {
    key: `${a.text} ? ${b.text}`,
    prompt: [line('¿Qué signo va en medio?'), sum(`${a.text} □ ${b.text}`)],
    response: { kind: 'choice', options: [...OPTIONS] },
    solution: {
      kind: 'choice',
      option: SIGNS.indexOf(sign),
      mistakes:
        trap === undefined || sign === '=' ? [] : [{ ...trap, option: SIGNS.indexOf(reversed) }],
      explanation: [...steps, line(`${a.text} ${sign} ${b.text}`)],
    },
  };
};

/** Several numbers, all different, to put from the smallest to the largest, or the other way round. */
export const askOrder = (
  rng: Rng,
  numbers: readonly Shown[],
  steps: readonly Block[],
): Question => {
  const items = shuffle(rng, numbers);
  const isAscending = rng.int(0, 2) > 0;
  const ascending = items
    .map((_, index) => index)
    .toSorted((a, b) => compare(items[a]?.value as Rational, items[b]?.value as Rational));
  const order = isAscending ? ascending : ascending.toReversed();
  const written = order.map((index) => items[index]?.text ?? '');
  return {
    key: `${isAscending ? '<' : '>'} ${written.join(' ')}`,
    prompt: [line(isAscending ? 'Ordena de menor a mayor.' : 'Ordena de mayor a menor.')],
    response: {
      kind: 'place',
      relation: 'order',
      slots: items.map((_, index) => parts(`${index + 1}.º`)),
      items: items.map(({ text }) => parts(text)),
    },
    solution: {
      kind: 'place',
      items: order,
      mistakes: [
        {
          id: 'reversed-order',
          hint: isAscending
            ? 'Está justo al revés: hay que empezar por el menor.'
            : 'Está justo al revés: hay que empezar por el mayor.',
          items: order.toReversed(),
        },
      ],
      explanation: [...steps, line(written.join(isAscending ? ' < ' : ' > '))],
    },
  };
};
