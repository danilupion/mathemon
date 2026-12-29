import { z } from 'zod';

import { line, sum } from '../../content.js';
import { defineExercise } from '../../exercise.js';
import { distinctMistakes } from '../../grading.js';
import { rational } from '../../numbers.js';
import { range } from '../written.js';
import { properFractions } from './values.js';

const mixedParams = z.object({
  whole: z.int().min(2).max(12),
  denominators: z.int().min(4).max(12),
});

/** `2 3/4` as one fraction. */
export const mixedToFraction = defineExercise({
  id: 'fractions.mixed-to-fraction',
  version: 1,
  params: mixedParams,
  generate: ({ whole: most, denominators }, rng) => {
    const whole = rng.int(1, most);
    const { n, d } = rng.pick(properFractions(range(2, denominators)));
    const value = rational(whole * d + n, d);
    return {
      key: `${whole} ${n}/${d}`,
      prompt: [line('Escríbelo como una sola fracción:'), sum(`${whole}_${n}/${d} = □`)],
      response: { kind: 'fraction', mixed: false },
      solution: {
        kind: 'fraction',
        value,
        form: 'any',
        mistakes: distinctMistakes(
          value,
          [
            {
              id: 'whole-added-to-numerator',
              hint: `Cada unidad son ${d} partes: multiplica ${whole} por ${d} antes de sumar.`,
              value: rational(whole + n, d),
            },
            {
              id: 'whole-times-numerator',
              hint: `El ${whole} se multiplica por el denominador, no por el numerador.`,
              value: rational(whole * n, d),
            },
          ],
          'fraction',
        ),
        explanation: [
          line(
            `${whole} ${whole === 1 ? 'unidad tiene' : 'unidades tienen'} ${whole} × ${d} = ${whole * d} partes.`,
          ),
          line(
            `Con ${n === 1 ? 'la otra' : `las otras ${n}`}: ${whole * d} + ${n} = ${value.n}. Son ${value.n}/${d}`,
          ),
        ],
      },
    };
  },
});

/** An improper fraction as a mixed number. */
export const fractionToMixed = defineExercise({
  id: 'fractions.fraction-to-mixed',
  version: 1,
  params: mixedParams,
  generate: ({ whole: most, denominators }, rng) => {
    const whole = rng.int(1, most);
    const { n, d } = rng.pick(properFractions(range(2, denominators)));
    const value = rational(whole * d + n, d);
    return {
      key: `${value.n}/${d}`,
      prompt: [line('Escríbela como número mixto:'), sum(`${value.n}/${d} = □`)],
      response: { kind: 'fraction', mixed: true },
      solution: {
        kind: 'fraction',
        value,
        form: 'mixed',
        mistakes: distinctMistakes(
          value,
          [
            {
              id: 'swapped-quotient-remainder',
              hint: 'El cociente son las unidades enteras, y el resto, las partes que sobran.',
              value: rational(n * d + whole, d),
            },
          ],
          'fraction',
        ),
        explanation: [
          line(`${value.n} entre ${d} cabe a ${whole} y ${n === 1 ? 'sobra' : 'sobran'} ${n}.`),
          line(`Las unidades enteras son ${whole} y queda ${n}/${d}: ${whole}_${n}/${d}`),
        ],
      },
    };
  },
});
