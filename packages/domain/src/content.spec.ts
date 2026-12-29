import { describe, expect, it } from 'vitest';

import { blockSchema, line, parts, partsText, plainText } from './content.js';

describe('a line', () => {
  it('finds fractions, mixed numbers and gaps in the text', () => {
    expect(parts('2_3/4 y □/20 = □.')).toEqual([
      { type: 'fraction', whole: 2, n: 3, d: 4 },
      { type: 'text', text: ' y ' },
      { type: 'fraction', n: null, d: 20 },
      { type: 'text', text: ' = ' },
      { type: 'gap' },
      { type: 'text', text: '.' },
    ]);
    expect(partsText(parts('2_3/4 y □/20 = □.'))).toBe('2 3/4 y …/20 = ….');
  });

  it('is kept as it is', () => {
    expect(blockSchema.parse(line('Los 3/4 de 12'))).toEqual(line('Los 3/4 de 12'));
  });
});

it('says what a figure shows, never what it comes to', () => {
  expect(plainText([{ type: 'shaded', figure: 'bar', parts: 8, shaded: 1 }])).toBe(
    '[Una barra en 8 partes iguales, una de ellas coloreada]',
  );
  expect(
    plainText([
      { type: 'number-line', from: 0, to: 1, divisions: 4, points: [{ label: 'A', step: 3 }] },
    ]),
  ).toBe(
    '[Una recta del 0 al 1, con cada unidad en 4 partes iguales. A está 3 partes después del 0]',
  );
});
