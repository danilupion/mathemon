import decodeQR from 'qr/decode.js';
import { describe, expect, it } from 'vitest';

import { squaresOf } from './squares';

/** As a camera sees it: each square some pixels wide, on white paper. */
const photo = (squares: readonly (readonly boolean[])[]) => {
  const scale = 4;
  const margin = 4;
  const size = (squares.length + 2 * margin) * scale;
  const data = new Uint8Array(size * size * 4).fill(255);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const at = (pixel: number): number => Math.floor(pixel / scale) - margin;
      if (squares[at(y)]?.[at(x)]) {
        data.fill(0, (y * size + x) * 4, (y * size + x) * 4 + 3);
      }
    }
  }
  return { width: size, height: size, data };
};

describe('the code of a printed round', () => {
  it('reads as the address it was made from', () => {
    const address = 'https://mathemon.example.test/ronda/01a2c75e-35c8-771c-83d2-6628a110b69c';
    expect(decodeQR(photo(squaresOf(address)))).toBe(address);
  });
});
