import { z } from 'zod';

import { line } from '../../content.js';
import { defineExercise } from '../../exercise.js';
import { distinctMistakes } from '../../grading.js';
import { formatNumber, rational } from '../../numbers.js';

/** The shaded part of a figure, as a fraction. */
export const shadedFraction = defineExercise({
  id: 'decimals.shaded-fraction',
  version: 1,
  params: z.object({ parts: z.int().min(4).max(12) }),
  generate: ({ parts: most }, rng) => {
    const parts = rng.int(3, most);
    const shaded = rng.int(1, parts - 1);
    const value = rational(shaded, parts);
    const left = parts - shaded;
    return {
      key: `${shaded}/${parts}`,
      prompt: [
        line('¿Qué fracción está coloreada?'),
        { type: 'shaded', figure: 'bar', parts, shaded },
      ],
      response: { kind: 'fraction', mixed: false },
      solution: {
        kind: 'fraction',
        value,
        form: 'any',
        mistakes: distinctMistakes(
          value,
          [
            {
              id: 'the-part-not-shaded',
              hint: 'Esa es la parte sin colorear.',
              value: rational(left, parts),
            },
            {
              id: 'shaded-over-not-shaded',
              hint: 'Abajo va el total de partes, no las que quedan sin colorear.',
              value: rational(shaded, left),
            },
          ],
          'fraction',
        ),
        explanation: [
          line(`En total hay ${parts} partes iguales: es el denominador.`),
          line(`Coloreadas hay ${shaded}: es el numerador. ${shaded}/${parts}`),
        ],
      },
    };
  },
});

/** The shaded part of a bar in tenths or of a square in hundredths, as a decimal. */
export const shadedDecimal = defineExercise({
  id: 'decimals.shaded-decimal',
  version: 1,
  params: z.object({}),
  generate: (_, rng) => {
    const parts = rng.pick([10, 100, 100] as const);
    const shaded = parts === 10 ? rng.int(1, 9) : rng.int(3, 97);
    const value = rational(shaded, parts);
    const name = parts === 10 ? 'décima' : 'centésima';
    return {
      key: `${shaded}/${parts}`,
      prompt: [
        line('¿Qué parte está coloreada? Escríbela con decimales.'),
        { type: 'shaded', figure: parts === 10 ? 'bar' : 'square', parts, shaded },
      ],
      response: { kind: 'number', decimals: true },
      solution: {
        kind: 'number',
        value,
        mistakes: distinctMistakes(value, [
          {
            id: 'the-part-not-shaded',
            hint: 'Esa es la parte sin colorear.',
            value: rational(parts - shaded, parts),
          },
          {
            id: 'wrong-place',
            hint: `Hay ${parts} partes: cada una es una ${name}, con ${parts === 10 ? 'una cifra' : 'dos cifras'} detrás de la coma.`,
            value: rational(shaded, parts === 10 ? 100 : 10),
          },
          {
            id: 'without-the-comma',
            hint: 'Es menos que la figura entera, así que tiene que ser menor que 1.',
            value: rational(shaded),
          },
        ]),
        explanation: [
          line(`Hay ${parts} partes iguales: cada una es una ${name}, 1/${parts}.`),
          line(`Coloreadas hay ${shaded}: ${shaded}/${parts} = ${formatNumber(value)}`),
        ],
      },
    };
  },
});
