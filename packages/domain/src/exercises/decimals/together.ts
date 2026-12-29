import { z } from 'zod';

import { line, type Part, parts } from '../../content.js';
import { defineExercise } from '../../exercise.js';
import { compare, formatNumber, type Rational, rational, times } from '../../numbers.js';
import { sample, shuffle } from '../../random.js';
import { askOrder, askSign, type Shown } from '../comparing.js';
import { range } from '../written.js';

/** Numbers children meet as a fraction, with decimals and in words. */
const KNOWN: readonly (readonly [n: number, d: number, words: string])[] = [
  [1, 2, 'cinco décimas'],
  [1, 4, 'veinticinco centésimas'],
  [3, 4, 'setenta y cinco centésimas'],
  [1, 5, 'dos décimas'],
  [2, 5, 'cuatro décimas'],
  [3, 5, 'seis décimas'],
  [4, 5, 'ocho décimas'],
  [1, 10, 'una décima'],
  [3, 10, 'tres décimas'],
  [7, 10, 'siete décimas'],
  [9, 10, 'nueve décimas'],
  [1, 20, 'cinco centésimas'],
  [3, 20, 'quince centésimas'],
  [1, 25, 'cuatro centésimas'],
  [1, 50, 'dos centésimas'],
  [3, 100, 'tres centésimas'],
  [7, 100, 'siete centésimas'],
  [1, 8, 'ciento veinticinco milésimas'],
  [3, 8, 'trescientas setenta y cinco milésimas'],
  [5, 1000, 'cinco milésimas'],
];

/** The three ways of writing each. 5/1000 stays as it is, to be read. */
const waysOf = ([n, d, words]: (typeof KNOWN)[number]): readonly [string, string, string] => [
  `${n}/${d}`,
  formatNumber(rational(n, d)),
  words,
];

const FRACTION_LINE = 'Divide el de arriba entre el de abajo para saber su decimal.';

/** Each fraction with its decimal, or each decimal with its name. */
export const matchPairs = defineExercise({
  id: 'decimals.match-pairs',
  version: 1,
  params: z.object({ count: z.int().min(3).max(5), names: z.boolean() }),
  generate: ({ count, names }, rng) => {
    const chosen = sample(rng, KNOWN, count).map(waysOf);
    const slots = chosen.map(([fraction, decimal]) => (names ? decimal : fraction));
    const right = chosen.map(([, decimal, words]) => (names ? words : decimal));
    const items = shuffle(rng, right);
    return {
      key: slots.toSorted().join(' '),
      prompt: [line(names ? '¿Cómo se lee cada número?' : 'Une cada fracción con su decimal.')],
      response: {
        kind: 'place',
        relation: 'pairs',
        slots: slots.map(parts),
        items: items.map(parts),
      },
      solution: {
        kind: 'place',
        items: right.map((item) => items.indexOf(item)),
        mistakes: [],
        explanation: [
          line(
            names
              ? 'La primera cifra detrás de la coma son décimas; la segunda, centésimas, y la tercera, milésimas.'
              : FRACTION_LINE,
          ),
          ...slots.map((slot, index) => line(`${slot} ${names ? '→' : '='} ${right[index] ?? ''}`)),
        ],
      },
    };
  },
});

const LABELS = ['A', 'B', 'C', 'D'] as const;

/** Which number each point of the number line is, some written as fractions and some with decimals. */
export const numberLine = defineExercise({
  id: 'decimals.number-line',
  version: 1,
  params: z.object({ to: z.int().min(1).max(2), count: z.int().min(3).max(4) }),
  generate: ({ to, count }, rng) => {
    const divisions = rng.pick([10, 10, 5, 4] as const);
    const inside = range(1, to * divisions - 1).filter((step) => step % divisions !== 0);
    const steps = sample(rng, inside, Math.min(count, inside.length));
    const points = steps.map((step, index) => ({ label: LABELS[index] ?? '', step }));
    const right = steps.map((step, index) =>
      index % 2 === 0
        ? `${rational(step, divisions).n}/${rational(step, divisions).d}`
        : formatNumber(rational(step, divisions)),
    );
    const items = shuffle(rng, right);
    return {
      key: `${to}/${divisions} ${right.join(' ')}`,
      prompt: [
        line('¿Qué número es cada punto?'),
        { type: 'number-line', from: 0, to, divisions, points },
      ],
      response: {
        kind: 'place',
        relation: 'pairs',
        slots: points.map(({ label }): Part[] => [{ type: 'text', text: label }]),
        items: items.map(parts),
      },
      solution: {
        kind: 'place',
        items: right.map((item) => items.indexOf(item)),
        mistakes: [],
        explanation: [
          line(
            `Cada unidad está en ${divisions} partes iguales: cada una es 1/${divisions} = ${formatNumber(rational(1, divisions))}`,
          ),
          ...points.map(({ label, step }, index) => {
            const counted = `${step}/${divisions}`;
            const own = right[index] ?? '';
            return line(
              `${label} está ${step === 1 ? 'una parte' : `${step} partes`} después del 0: ${counted}${own === counted ? '' : ` = ${own}`}`,
            );
          }),
        ],
      },
    };
  },
});

const HEAD = ['Fracción', 'Decimal', 'Se lee'] as const;

/** A table of fraction, decimal and name with a gap in each row. */
export const completeTable = defineExercise({
  id: 'decimals.table',
  version: 1,
  params: z.object({ rows: z.int().min(3).max(4) }),
  generate: ({ rows: count }, rng) => {
    const rows = sample(rng, KNOWN, count).map(waysOf);
    // No two gaps of the same kind in a row, so the answers don't give themselves away by how they look.
    const first = rng.int(0, 2);
    const gaps = rows.map((_, index) => (first + index) % HEAD.length);
    const right = rows.map((row, index) => row[gaps[index] ?? 0] ?? '');
    const items = shuffle(rng, right);
    return {
      key: rows
        .map(([fraction], index) => `${fraction}?${gaps[index]}`)
        .toSorted()
        .join(' '),
      prompt: [
        line('Completa la tabla:'),
        {
          type: 'table',
          head: [...HEAD],
          rows: rows.map((row, index) =>
            row.map((cell, column): Part[] =>
              column === gaps[index] ? [{ type: 'gap', label: LABELS[index] ?? '' }] : parts(cell),
            ),
          ),
        },
      ],
      response: {
        kind: 'place',
        relation: 'pairs',
        slots: rows.map((_, index): Part[] => [{ type: 'text', text: LABELS[index] ?? '' }]),
        items: items.map(parts),
      },
      solution: {
        kind: 'place',
        items: right.map((item) => items.indexOf(item)),
        mistakes: [],
        explanation: rows.map((row) => line(row.join(' = ').replace(/ = (?=[a-z])/, ', '))),
      },
    };
  },
});

/** A number as one of the two ways it can be written, or as a decimal when its fraction says nothing new. */
const writtenAs = (value: Rational, asFraction: boolean): Shown => ({
  value,
  text: asFraction ? `${value.n}/${value.d}` : formatNumber(value),
});

const KNOWN_VALUES = KNOWN.map(([n, d]) => rational(n, d));

/** A number close enough to another to have to think: from 0,8 to 1,25 times it. */
const near = (value: Rational): Rational[] =>
  KNOWN_VALUES.filter((other) => {
    const [low, high] = [times(value, rational(1, 2)), times(value, rational(2))];
    return other !== value && compare(other, low) >= 0 && compare(other, high) <= 0;
  });

const toDecimals = (values: readonly Rational[]) =>
  values.map((value) => line(`${value.n}/${value.d} = ${formatNumber(value)}`));

/** A fraction and a decimal: greater, less or equal. */
export const compareTogether = defineExercise({
  id: 'decimals.compare',
  version: 1,
  params: z.object({}),
  generate: (_, rng) => {
    const a = rng.pick(KNOWN_VALUES.filter((value) => near(value).length > 0));
    const b = rng.int(0, 3) === 0 ? a : rng.pick(near(a));
    const isFirst = rng.int(0, 1) === 0;
    return askSign(writtenAs(a, isFirst), writtenAs(b, !isFirst), [
      line('Los dos con decimales se comparan mejor.'),
      ...toDecimals([isFirst ? a : b]),
    ]);
  },
});

export const orderTogether = defineExercise({
  id: 'decimals.order',
  version: 1,
  params: z.object({ count: z.int().min(3).max(5) }),
  generate: ({ count }, rng) => {
    const values = sample(rng, KNOWN_VALUES, count);
    return askOrder(
      rng,
      values.map((value, index) => writtenAs(value, index % 2 === 0)),
      [
        line('Todos con decimales se comparan mejor.'),
        ...toDecimals(values.filter((_, index) => index % 2 === 0)),
      ],
    );
  },
});
