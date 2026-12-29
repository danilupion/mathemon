import { z } from 'zod';

import { type Block, line } from '../../content.js';
import { defineExercise } from '../../exercise.js';
import { lcm, type Rational, rational } from '../../numbers.js';
import { sample } from '../../random.js';
import { askOrder, askSign, type Shown } from '../comparing.js';
import { once, range } from '../written.js';
import { explainCommon } from './equivalent.js';
import { properFractions, withDenominator, write, type Written } from './values.js';

const shown = (value: Written): Shown => ({
  value: rational(value.n, value.d),
  text: write(value),
});

/** Two fractions close enough to have to work it out: neither is twice the other. */
const pickClose = once((denominators: number) => {
  const pool = properFractions(range(2, denominators));
  return pool.flatMap((a) =>
    pool
      .filter(({ n, d }) => {
        const [one, other] = [a.n * d, n * a.d];
        return d !== a.d && lcm(a.d, d) <= 60 && 2 * one > other && 2 * other > one;
      })
      .map((b): readonly [Rational, Rational] => [a, b]),
  );
});

/** Two fractions, with the same number below, the same above, or neither, which are sometimes equal. */
export const compareFractions = defineExercise({
  id: 'fractions.compare',
  version: 1,
  params: z.object({
    same: z.enum(['denominator', 'numerator', 'neither']),
    denominators: z.int().min(6).max(15),
  }),
  generate: ({ same, denominators }, rng) => {
    if (same === 'denominator') {
      const d = rng.int(4, denominators);
      const [a = 1, b = 2] = sample(rng, range(1, d - 1), 2);
      return askSign(shown({ n: a, d }), shown({ n: b, d }), [
        line(`Son partes iguales, ${d} en cada unidad: es mayor la que tiene más.`),
      ]);
    }
    if (same === 'numerator') {
      const n = rng.int(1, 5);
      const [a = 6, b = 7] = sample(rng, range(n + 1, denominators), 2);
      return askSign(
        shown({ n, d: a }),
        shown({ n, d: b }),
        [
          line(
            `Las dos tienen ${n === 1 ? 'una parte' : `${n} partes`}. Cuantas más se hacen de una unidad, más pequeña es cada una.`,
          ),
        ],
        {
          id: 'larger-denominator-is-larger',
          hint: 'Un denominador mayor hace partes más pequeñas, no más grandes.',
        },
      );
    }
    const [a, b] = pickClose(denominators, rng);
    // Sometimes the same one, written in another way.
    const other = rng.int(0, 4) === 0 ? withDenominator(a, a.d * rng.int(2, 4)) : b;
    return askSign(shown(a), shown(other), explainCommon(a, other));
  },
});

const toCommon = (values: readonly Rational[]): Block[] => {
  const common = values.reduce((total, { d }) => lcm(total, d), 1);
  return [
    line(`Con el mismo denominador se ven mejor. El m.c.m. de todos es ${common}.`),
    ...values
      .filter(({ d }) => d !== common)
      .map((value) => line(`${write(value)} = ${write(withDenominator(value, common))}`)),
  ];
};

export const orderFractions = defineExercise({
  id: 'fractions.order',
  version: 1,
  params: z.object({
    count: z.int().min(3).max(5),
    common: z.array(z.int().min(6).max(60)).min(1),
  }),
  generate: ({ count, common }, rng) => {
    // Denominators that share a multiple small enough to work with.
    const top = rng.pick(common);
    const pool = properFractions(range(2, 12).filter((d) => top % d === 0));
    const values = sample(rng, pool, count);
    return askOrder(rng, values.map(shown), toCommon(values));
  },
});
