/** The digits of a whole number, as it is read. */
export const digitsOf = (value: number): number[] => Array.from(String(value), Number);

/** Its digits as columns, units first, which is how they are worked out on paper. */
export const toColumns = (value: number): number[] => digitsOf(value).reverse();

export const fromColumns = (columns: readonly number[]): number =>
  columns.reduce((total, digit, index) => total + digit * 10 ** index, 0);

const PLACES = [
  'Unidades',
  'Decenas',
  'Centenas',
  'Unidades de millar',
  'Decenas de millar',
  'Centenas de millar',
];

export const MAX_COLUMNS = PLACES.length;

export const placeName = (index: number): string => {
  const name = PLACES[index];
  if (name === undefined) {
    throw new RangeError(`No name for column ${index}`);
  }
  return name;
};
