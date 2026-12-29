import { z } from 'zod';

import { type Block, line, sum } from '../../content.js';
import { defineExercise, type Question } from '../../exercise.js';
import { distinctMistakes, type NumberMistake } from '../../grading.js';
import { gcd, lcm, minus, over, plus, type Rational, rational, times } from '../../numbers.js';
import { sample } from '../../random.js';
import { fraction, once, range } from '../written.js';
import { explainCommon } from './equivalent.js';
import { properFractions, withDenominator, write, type Written } from './values.js';

const simplified = (n: number, d: number): string =>
  gcd(n, d) === 1 ? `${n}/${d}` : `${n}/${d} = ${fraction(rational(n, d))}`;

const askResult = (
  key: string,
  expression: string,
  value: Rational,
  mistakes: readonly NumberMistake[],
  explanation: Block[],
): Question => ({
  key,
  prompt: [sum(`${expression} = □`)],
  response: { kind: 'fraction', mixed: false },
  solution: {
    kind: 'fraction',
    value,
    form: 'simplest',
    mistakes: distinctMistakes(value, mistakes, 'fraction'),
    explanation,
  },
});

/** Results worth writing as a fraction: above zero, not whole, and with a denominator that isn't a monster. */
const isTidy = ({ n, d }: Rational, largest: number): boolean => n > 0 && d > 1 && d <= largest;

const pickSum = once(({ same, denominators }: { same: boolean; denominators: number }) => {
  const pool = properFractions(range(2, denominators));
  return pool.flatMap((a) =>
    pool
      .filter((b) => (same ? a.d === b.d : a.d !== b.d) && lcm(a.d, b.d) <= 60)
      .flatMap((b) => [
        { sign: '+', a, b, value: plus(a, b) } as const,
        { sign: '−', a, b, value: minus(a, b) } as const,
      ])
      .filter(({ value }) => isTidy(value, 60)),
  );
});

/** Adding and taking away, with the same denominator or with different ones. */
export const addSubtractFractions = defineExercise({
  id: 'fractions.add-subtract',
  version: 1,
  params: z.object({ same: z.boolean(), denominators: z.int().min(6).max(12) }),
  generate: (params, rng) => {
    const { sign, a, b, value } = pickSum(params, rng);
    const common = lcm(a.d, b.d);
    const [first, second] = [withDenominator(a, common), withDenominator(b, common)];
    const [above, below] =
      sign === '+' ? [a.n + b.n, a.d + b.d] : [Math.abs(a.n - b.n), Math.abs(a.d - b.d)];
    const total = sign === '+' ? first.n + second.n : first.n - second.n;
    return askResult(
      `${write(a)}${sign}${write(b)}`,
      `${write(a)} ${sign} ${write(b)}`,
      value,
      [
        ...(below > 0
          ? [
              {
                id: 'operated-denominators',
                hint: `Los denominadores no se ${sign === '+' ? 'suman' : 'restan'}: dicen de qué tamaño son las partes.`,
                value: rational(above, below),
              },
            ]
          : []),
        ...(a.d === b.d
          ? []
          : [
              {
                id: 'kept-numerators',
                hint: 'Al cambiar el denominador cambia también el numerador.',
                value: rational(above, common),
              },
            ]),
      ],
      [
        ...(a.d === b.d ? [] : explainCommon(a, b)),
        line(`${write(first)} ${sign} ${write(second)} = ${simplified(total, common)}`),
      ],
    );
  },
});

const pickProduct = once(({ sign, denominators }: { sign: '×' | ':'; denominators: number }) => {
  const pool = properFractions(range(2, denominators));
  return pool.flatMap((a) =>
    pool
      .map((b) => ({ a, b, value: sign === '×' ? times(a, b) : over(a, b) }))
      .filter(({ value }) => isTidy(value, 72)),
  );
});

/** Multiplying and dividing. */
export const multiplyDivideFractions = defineExercise({
  id: 'fractions.multiply-divide',
  version: 1,
  params: z.object({ sign: z.enum(['×', ':']), denominators: z.int().min(4).max(12) }),
  generate: ({ sign, denominators }, rng) => {
    const { a, b, value } = pickProduct({ sign, denominators }, rng);
    const isProduct = sign === '×';
    const [n, d] = isProduct ? [a.n * b.n, a.d * b.d] : [a.n * b.d, a.d * b.n];
    return askResult(
      `${write(a)}${sign}${write(b)}`,
      `${write(a)} ${sign} ${write(b)}`,
      value,
      isProduct
        ? [
            {
              id: 'multiplied-crosswise',
              hint: 'En cruz se divide. Para multiplicar va cada uno con el de su altura.',
              value: over(a, b),
            },
          ]
        : [
            {
              id: 'divided-straight',
              hint: 'Así se multiplica. Para dividir se multiplica en cruz.',
              value: times(a, b),
            },
            {
              id: 'flipped-the-first',
              hint: 'Está al revés: el numerador del resultado empieza por el de la primera.',
              value: over(b, a),
            },
          ],
      isProduct
        ? [
            line(`Numerador por numerador: ${a.n} × ${b.n} = ${n}.`),
            line(`Denominador por denominador: ${a.d} × ${b.d} = ${d}.`),
            line(`${simplified(n, d)}`),
          ]
        : [
            line(`En cruz: ${a.n} × ${b.d} = ${n} arriba, y ${a.d} × ${b.n} = ${d} abajo.`),
            line(`${simplified(n, d)}`),
          ],
    );
  },
});

const OPERATE = { '+': plus, '−': minus, '×': times, ':': over } as const;
type Sign = keyof typeof OPERATE;

/** Two operations: `(a + b) × c`, `a : (b − c)` or, without brackets, `a + b × c`. */
const SHAPES = ['first', 'last', 'none'] as const;

const POOL = properFractions([2, 3, 4, 5, 6]);

/** Combined operations, with brackets or with the order that signs have. */
export const combinedFractions = defineExercise({
  id: 'fractions.combined',
  version: 1,
  params: z.object({ brackets: z.boolean() }),
  generate: ({ brackets }, rng) => {
    for (;;) {
      const shape = brackets ? rng.pick([SHAPES[0], SHAPES[1]]) : SHAPES[2];
      const [a, b, c] = sample(rng, POOL, 3) as [Written, Written, Written];
      const weak: Sign = rng.pick(['+', '−'] as const);
      const strong: Sign = rng.pick(['×', ':'] as const);
      const [one, two] = shape === 'last' ? [strong, weak] : [weak, strong];
      const inner = shape === 'first' ? OPERATE[one](a, b) : OPERATE[two](b, c);
      if (inner.n > 0) {
        const value = shape === 'first' ? OPERATE[two](inner, c) : OPERATE[one](a, inner);
        if (isTidy(value, 60) && inner.d <= 30 && value.n <= 60) {
          const [x, y, z_] = [write(a), write(b), write(c)];
          const expression =
            shape === 'first'
              ? `(${x} ${one} ${y}) ${two} ${z_}`
              : shape === 'last'
                ? `${x} ${one} (${y} ${two} ${z_})`
                : `${x} ${one} ${y} ${two} ${z_}`;
          const step = shape === 'first' ? `${x} ${one} ${y}` : `${y} ${two} ${z_}`;
          const rest =
            shape === 'first'
              ? `${fraction(inner)} ${two} ${z_}`
              : `${x} ${one} ${fraction(inner)}`;
          const leftFirst = OPERATE[one](a, b);
          return askResult(
            expression.replaceAll(' ', ''),
            expression,
            value,
            shape === 'none' && leftFirst.n > 0
              ? [
                  {
                    id: 'left-to-right',
                    hint: 'Sin paréntesis, primero se multiplica y se divide, y después se suma y se resta.',
                    value: OPERATE[two](leftFirst, c),
                  },
                ]
              : [],
            [
              line(
                `Primero ${shape === 'none' ? (two === '×' ? 'la multiplicación' : 'la división') : 'el paréntesis'}: ${step} = ${fraction(inner)}`,
              ),
              line(`Después: ${rest} = ${fraction(value)}`),
            ],
          );
        }
      }
    }
  },
});
