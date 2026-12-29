import { LAST_YEAR } from '../skills.js';
import { SPECIES, type Species } from './species.js';

/** A generation's Pokémon, by the region they come from. */
export interface Region {
  /** What the address of its Pokédex page says. */
  readonly id: string;
  readonly name: string;
  /** The first school year whose exercises lead to it. */
  readonly year: number;
  /** The first and the last of its Pokédex numbers. */
  readonly first: number;
  readonly last: number;
}

/**
 * One for each school year, in the order the games came out: the harder the exercise, the further it goes. Years with no
 * region of their own (there are more years than regions) stay in the last one.
 */
export const REGIONS: readonly [Region, ...Region[]] = [
  { id: 'kanto', name: 'Kanto', year: 1, first: 1, last: 151 },
  { id: 'johto', name: 'Johto', year: 2, first: 152, last: 251 },
  { id: 'hoenn', name: 'Hoenn', year: 3, first: 252, last: 386 },
  { id: 'sinnoh', name: 'Sinnoh', year: 4, first: 387, last: 493 },
  { id: 'teselia', name: 'Teselia', year: 5, first: 494, last: 649 },
  { id: 'kalos', name: 'Kalos', year: 6, first: 650, last: 721 },
  { id: 'alola', name: 'Alola', year: 7, first: 722, last: 809 },
  { id: 'galar', name: 'Galar', year: 8, first: 810, last: 905 },
  { id: 'paldea', name: 'Paldea', year: 9, first: 906, last: 1025 },
];

export const isFrom = ({ first, last }: Region, number: number): boolean =>
  number >= first && number <= last;

export const speciesFrom = (region: Region): Species[] =>
  SPECIES.filter(({ number }) => isFrom(region, number));

/** The regions an exercise of a school year leads to: its own, last, and every one before it. */
export const regionsUpTo = (year: number): Region[] =>
  REGIONS.filter((region) => region.year <= Math.min(year, LAST_YEAR));
