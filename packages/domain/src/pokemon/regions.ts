import { SPECIES, type Species } from './species.js';

/** A generation's Pokémon, by the region they come from. */
export interface Region {
  /** Kept with each child's starter, and in the address of its Pokédex page: never changed or reused. */
  readonly id: string;
  readonly name: string;
  /** The first and the last of its Pokédex numbers. */
  readonly first: number;
  readonly last: number;
  /** The three to choose from on arriving. */
  readonly starters: readonly [number, number, number];
}

/** In the order they're travelled, which is the one the games came out in. */
export const REGIONS: readonly [Region, ...Region[]] = [
  { id: 'kanto', name: 'Kanto', first: 1, last: 151, starters: [1, 4, 7] },
  { id: 'johto', name: 'Johto', first: 152, last: 251, starters: [152, 155, 158] },
  { id: 'hoenn', name: 'Hoenn', first: 252, last: 386, starters: [252, 255, 258] },
  { id: 'sinnoh', name: 'Sinnoh', first: 387, last: 493, starters: [387, 390, 393] },
  { id: 'teselia', name: 'Teselia', first: 494, last: 649, starters: [495, 498, 501] },
  { id: 'kalos', name: 'Kalos', first: 650, last: 721, starters: [650, 653, 656] },
  { id: 'alola', name: 'Alola', first: 722, last: 809, starters: [722, 725, 728] },
  { id: 'galar', name: 'Galar', first: 810, last: 905, starters: [810, 813, 816] },
  { id: 'paldea', name: 'Paldea', first: 906, last: 1025, starters: [906, 909, 912] },
];

export const isFrom = ({ first, last }: Region, number: number): boolean =>
  number >= first && number <= last;

export const speciesFrom = (region: Region): Species[] =>
  SPECIES.filter(({ number }) => isFrom(region, number));

export const caughtFrom = (region: Region, caught: ReadonlySet<number>): number =>
  speciesFrom(region).filter(({ number }) => caught.has(number)).length;

/** The part of a region to have caught for the next one to open. */
const OPENS_AFTER = 1 / 3;

/** How far a child has travelled. */
export interface Journey {
  /** The regions open to them, in order: the last one is where they are. */
  readonly open: readonly [Region, ...Region[]];
  readonly here: Region;
  /** The one that comes after, and how many are left to catch here for it to open. */
  readonly next: { readonly region: Region; readonly left: number } | undefined;
}

/** Works out how far a child is from what they've caught, which is never taken back: neither is a region. */
export const journeyOf = (caught: ReadonlySet<number>): Journey => {
  const [start, ...others] = REGIONS;
  const open: [Region, ...Region[]] = [start];
  let here = start;
  for (const region of others) {
    const needed = Math.ceil(speciesFrom(here).length * OPENS_AFTER);
    const left = needed - caughtFrom(here, caught);
    if (left > 0) {
      return { open, here, next: { region, left } };
    }
    open.push(region);
    here = region;
  }
  return { open, here, next: undefined };
};
