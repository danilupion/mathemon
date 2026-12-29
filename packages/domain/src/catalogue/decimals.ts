import type { Topic } from '../skills.js';

import {
  decimalFractionToDecimal,
  decimalToFraction,
  divideToDecimal,
  toDecimalFraction,
} from '../exercises/decimals/convert.js';
import { decimalProblem } from '../exercises/decimals/problems.js';
import { shadedDecimal, shadedFraction } from '../exercises/decimals/shaded.js';
import {
  compareTogether,
  completeTable,
  matchPairs,
  numberLine,
  orderTogether,
} from '../exercises/decimals/together.js';
import { trueOrFalse } from '../exercises/decimals/true-false.js';

/** The third block of the 6th-year brief: the same number as a fraction and with decimals. */
export const decimals: Topic = {
  id: 'decimals',
  name: 'Fracciones y decimales',
  // Alakazam: it never forgets a figure.
  mascot: 65,
  skills: [
    {
      id: 'shaded-part',
      name: 'La parte coloreada',
      requires: [],
      pokemon: ['normal', 'fairy'],
      // Smeargle: it paints.
      mascot: 235,
      seconds: [30, 45],
      levels: [
        { name: 'Como fracción', year: 4, exercises: [shadedFraction({ parts: 10 })] },
        { name: 'Con decimales', year: 5, exercises: [shadedDecimal({})] },
      ],
    },
    {
      id: 'fractions-to-decimals',
      name: 'De fracción a decimal',
      requires: ['shaded-part', 'division'],
      pokemon: ['bug', 'flying'],
      // Caterpie, which turns into Butterfree.
      mascot: 10,
      seconds: [30, 120],
      levels: [
        {
          name: 'Entre 10 y entre 100',
          year: 5,
          exercises: [decimalFractionToDecimal({ powers: [10, 100] })],
        },
        {
          name: 'Entre 10, 100 y 1000',
          year: 6,
          exercises: [decimalFractionToDecimal({ powers: [10, 100, 1000] })],
        },
        {
          name: 'Buscar un denominador de 10, 100 o 1000',
          year: 6,
          exercises: [toDecimalFraction({ denominators: 50 })],
        },
        { name: 'Dividir', year: 6, exercises: [divideToDecimal({ ends: true })] },
        {
          name: 'Dividir y redondear los que no se acaban',
          year: 6,
          exercises: [divideToDecimal({ ends: false })],
        },
      ],
    },
    {
      id: 'decimals-to-fractions',
      name: 'De decimal a fracción',
      requires: ['fractions-to-decimals', 'equivalent-fractions'],
      pokemon: ['bug', 'flying'],
      // Butterfree, which was Caterpie.
      mascot: 12,
      seconds: [40, 60],
      levels: [
        {
          name: 'Décimas y centésimas',
          year: 6,
          exercises: [decimalToFraction({ powers: [10, 100] })],
        },
        {
          name: 'Hasta las milésimas',
          year: 6,
          exercises: [decimalToFraction({ powers: [100, 1000] })],
        },
      ],
    },
    {
      id: 'matching-decimals',
      name: 'Parejas, recta y tabla',
      requires: ['fractions-to-decimals'],
      pokemon: ['electric', 'fairy'],
      // Plusle: always in a pair.
      mascot: 311,
      seconds: [90, 120],
      levels: [
        {
          name: 'Parejas',
          year: 6,
          exercises: [
            matchPairs({ count: 4, names: false }),
            matchPairs({ count: 4, names: true }),
          ],
        },
        { name: 'En la recta', year: 6, exercises: [numberLine({ to: 1, count: 3 })] },
        { name: 'En una recta más larga', year: 6, exercises: [numberLine({ to: 2, count: 4 })] },
        { name: 'La tabla', year: 6, exercises: [completeTable({ rows: 4 })] },
      ],
    },
    {
      id: 'comparing-decimals',
      name: 'Comparar fracciones y decimales',
      requires: ['fractions-to-decimals', 'comparing-fractions'],
      pokemon: ['fighting', 'psychic'],
      // Meditite: balance.
      mascot: 307,
      seconds: [30, 45],
      levels: [
        { name: '¿Cuál es mayor?', year: 6, exercises: [compareTogether({})] },
        { name: 'Ordenar', year: 6, exercises: [orderTogether({ count: 4 })] },
        { name: 'Verdadero o falso', year: 6, exercises: [trueOrFalse({})] },
      ],
    },
    {
      id: 'decimal-problems',
      name: 'Problemas con fracciones y decimales',
      requires: ['fractions-to-decimals'],
      pokemon: ['normal', 'dark'],
      // Meowth: coins.
      mascot: 52,
      seconds: [120, 150],
      levels: [
        {
          name: 'Medidas y distancias',
          year: 6,
          exercises: [decimalProblem({ about: ['cut', 'trip', 'several'] })],
        },
        { name: 'Precios', year: 6, exercises: [decimalProblem({ about: ['price'] })] },
        {
          name: 'De todo un poco',
          year: 6,
          exercises: [decimalProblem({ about: ['price', 'cut', 'trip', 'several'] })],
        },
      ],
    },
  ],
};
