import type { Topic } from '../skills.js';

import {
  fillGlasses,
  fractionOfAmount,
  fractionOfFraction,
  recipe,
  totalFromPart,
  whatIsLeft,
} from '../exercises/fractions/amounts.js';
import { compareFractions, orderFractions } from '../exercises/fractions/compare.js';
import {
  commonDenominator,
  completeEquivalent,
  simplify,
} from '../exercises/fractions/equivalent.js';
import { fractionToMixed, mixedToFraction } from '../exercises/fractions/mixed.js';
import {
  addSubtractFractions,
  combinedFractions,
  multiplyDivideFractions,
} from '../exercises/fractions/operate.js';

/** The second block of the 6th-year brief, and what comes before it in the fourth and fifth years. */
export const fractions: Topic = {
  id: 'fractions',
  name: 'Fracciones',
  // Slurpuff: a cake.
  mascot: 685,
  skills: [
    {
      id: 'equivalent-fractions',
      name: 'Fracciones equivalentes',
      requires: ['times-tables'],
      pokemon: ['grass', 'bug', 'fairy'],
      // Ditto: the same, looking different.
      mascot: 132,
      levels: [
        {
          name: 'Completar',
          year: 5,
          exercises: [completeEquivalent({ denominators: 6, factor: 6 })],
        },
        { name: 'Simplificar', year: 5, exercises: [simplify({ denominators: 6, factor: 6 })] },
        {
          name: 'Completar y simplificar, con números mayores',
          year: 6,
          exercises: [
            completeEquivalent({ denominators: 12, factor: 12 }),
            simplify({ denominators: 12, factor: 12 }),
          ],
        },
        {
          name: 'El mismo denominador',
          year: 6,
          exercises: [commonDenominator({ denominators: 12 })],
        },
      ],
    },
    {
      id: 'comparing-fractions',
      name: 'Comparar fracciones',
      requires: ['equivalent-fractions'],
      pokemon: ['ice', 'flying', 'water'],
      // Machop: who is stronger.
      mascot: 66,
      levels: [
        {
          name: 'Con el mismo denominador o numerador',
          year: 5,
          exercises: [
            compareFractions({ same: 'denominator', denominators: 12 }),
            compareFractions({ same: 'numerator', denominators: 12 }),
          ],
        },
        {
          name: 'Con distinto denominador',
          year: 6,
          exercises: [compareFractions({ same: 'neither', denominators: 12 })],
        },
        {
          name: 'Ordenar tres',
          year: 6,
          exercises: [orderFractions({ count: 3, common: [12, 20, 24] })],
        },
        {
          name: 'Ordenar cuatro',
          year: 6,
          exercises: [orderFractions({ count: 4, common: [12, 24, 30, 60] })],
        },
      ],
    },
    {
      id: 'mixed-numbers',
      name: 'Números mixtos',
      requires: ['equivalent-fractions'],
      pokemon: ['poison', 'fighting', 'normal'],
      // Slowbro: one whole and a bit more.
      mascot: 80,
      levels: [
        {
          name: 'De número mixto a fracción',
          year: 6,
          exercises: [mixedToFraction({ whole: 5, denominators: 8 })],
        },
        {
          name: 'De fracción a número mixto',
          year: 6,
          exercises: [fractionToMixed({ whole: 5, denominators: 8 })],
        },
        {
          name: 'De uno a otro, con números mayores',
          year: 6,
          exercises: [
            mixedToFraction({ whole: 12, denominators: 12 }),
            fractionToMixed({ whole: 12, denominators: 12 }),
          ],
        },
      ],
    },
    {
      id: 'fraction-operations',
      name: 'Operaciones con fracciones',
      requires: ['equivalent-fractions'],
      pokemon: ['fire', 'dragon', 'rock'],
      // Eevee: it can become anything.
      mascot: 133,
      levels: [
        {
          name: 'Sumar y restar con el mismo denominador',
          year: 5,
          exercises: [addSubtractFractions({ same: true, denominators: 12 })],
        },
        {
          name: 'Sumar y restar con distinto denominador',
          year: 6,
          exercises: [addSubtractFractions({ same: false, denominators: 10 })],
        },
        {
          name: 'Multiplicar',
          year: 6,
          exercises: [multiplyDivideFractions({ sign: '×', denominators: 9 })],
        },
        {
          name: 'Dividir',
          year: 6,
          exercises: [multiplyDivideFractions({ sign: ':', denominators: 9 })],
        },
        {
          name: 'Combinadas con paréntesis',
          year: 6,
          exercises: [combinedFractions({ brackets: true })],
        },
        {
          name: 'Combinadas sin paréntesis',
          year: 6,
          exercises: [combinedFractions({ brackets: false })],
        },
      ],
    },
    {
      id: 'fraction-of-amount',
      name: 'Fracción de una cantidad',
      requires: ['multiplication', 'division'],
      pokemon: ['ground', 'grass', 'water'],
      // Swirlix: a sweet to share out.
      mascot: 684,
      levels: [
        {
          name: 'Calcular la parte',
          year: 5,
          exercises: [fractionOfAmount({ denominators: 6, part: 12 })],
        },
        {
          name: 'Calcular la parte, con números mayores',
          year: 6,
          exercises: [fractionOfAmount({ denominators: 12, part: 60 })],
        },
        {
          name: 'Encontrar el total',
          year: 6,
          exercises: [totalFromPart({ denominators: 9, part: 30 })],
        },
      ],
    },
    {
      id: 'fraction-problems',
      name: 'Problemas de fracciones',
      requires: ['fraction-operations', 'fraction-of-amount'],
      pokemon: ['ghost', 'psychic', 'dragon'],
      // Psyduck: problems give it a headache.
      mascot: 54,
      levels: [
        { name: 'Lo que queda', year: 6, exercises: [whatIsLeft({})] },
        { name: 'Llenar vasos y botellas', year: 6, exercises: [fillGlasses({})] },
        { name: 'La fracción de una fracción', year: 6, exercises: [fractionOfFraction({})] },
        { name: 'Recetas', year: 6, exercises: [recipe({})] },
        {
          name: 'De todo un poco',
          year: 6,
          exercises: [
            whatIsLeft({}),
            fillGlasses({}),
            fractionOfFraction({}),
            recipe({}),
            totalFromPart({ denominators: 9, part: 30 }),
          ],
        },
      ],
    },
  ],
};
