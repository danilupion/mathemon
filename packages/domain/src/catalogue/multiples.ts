import type { Topic } from '../skills.js';

import { findPair, lcmAndGcd, lcmOrGcd, productRule } from '../exercises/multiples/lcm-gcd.js';
import { alwaysLeftOver, lcmGcdProblem, lcmOrGcdChoice } from '../exercises/multiples/problems.js';

/** Least common multiple and greatest common divisor: the first block of the 6th-year brief. */
export const multiples: Topic = {
  id: 'multiples',
  name: 'Múltiplos y divisores',
  // Klinklang: gears.
  mascot: 601,
  skills: [
    {
      id: 'lcm-gcd',
      name: 'm.c.m. y m.c.d.',
      requires: ['multiplication', 'division'],
      pokemon: ['steel', 'psychic'],
      // Klink: gears, which meet again every so many turns.
      mascot: 599,
      seconds: [60, 120],
      levels: [
        {
          name: 'm.c.m. de dos números',
          year: 6,
          exercises: [lcmOrGcd({ ask: 'lcm', count: 2, max: 20 })],
        },
        {
          name: 'm.c.d. de dos números',
          year: 6,
          exercises: [lcmOrGcd({ ask: 'gcd', count: 2, max: 60 })],
        },
        {
          name: 'Los dos a la vez',
          year: 6,
          exercises: [lcmAndGcd({ count: 2, max: 40 })],
        },
        {
          name: 'De tres números',
          year: 6,
          exercises: [
            lcmOrGcd({ ask: 'lcm', count: 3, max: 24 }),
            lcmOrGcd({ ask: 'gcd', count: 3, max: 60 }),
            lcmAndGcd({ count: 3, max: 24 }),
          ],
        },
        {
          name: 'Números con un m.c.m. o un m.c.d.',
          year: 6,
          exercises: [findPair({ ask: 'lcm' }), findPair({ ask: 'gcd' })],
        },
        {
          name: 'a × b = m.c.m. × m.c.d.',
          year: 6,
          exercises: [productRule({ max: 40 })],
        },
      ],
    },
    {
      id: 'lcm-gcd-problems',
      name: 'Problemas de m.c.m. y m.c.d.',
      requires: ['lcm-gcd'],
      pokemon: ['bug', 'grass'],
      // Combee: cells that share their sides.
      mascot: 415,
      seconds: [120, 180],
      levels: [
        {
          name: 'Cuándo vuelven a coincidir',
          year: 6,
          exercises: [lcmGcdProblem({ ask: 'lcm' })],
        },
        {
          name: 'Repartir en partes iguales',
          year: 6,
          exercises: [lcmGcdProblem({ ask: 'gcd' })],
        },
        { name: '¿m.c.m. o m.c.d.?', year: 6, exercises: [lcmOrGcdChoice({})] },
        { name: 'De los dos', year: 6, exercises: [lcmGcdProblem({ ask: 'either' })] },
        { name: 'Reto: siempre sobran', year: 6, exercises: [alwaysLeftOver({})] },
      ],
    },
  ],
};
