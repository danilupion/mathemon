import encodeQR from 'qr';

/** The dark squares of a QR code, as rows of a grid. The paper around it is the rest of the margin it needs. */
export const squaresOf = (address: string): boolean[][] =>
  encodeQR(address, 'raw', { ecc: 'medium', border: 1 });
