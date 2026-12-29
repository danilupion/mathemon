import { type PokemonType, SPECIES_ROWS, type SpeciesRow } from './species-rows.js';

export interface Species {
  /** Its national Pokédex number: what the history keeps. */
  readonly number: number;
  readonly name: string;
  /** Its main type first. */
  readonly types: readonly [PokemonType, ...PokemonType[]];
  /** The number of the one it evolves from. */
  readonly evolvesFrom?: number;
  /** Legendary or mythical. */
  readonly legendary: boolean;
}

export const SPECIES: readonly Species[] = SPECIES_ROWS.map(
  ([number, name, types, evolvesFrom = 0, legendary]: SpeciesRow) => ({
    number,
    name,
    types,
    ...(evolvesFrom > 0 ? { evolvesFrom } : {}),
    legendary: legendary === true,
  }),
);

const BY_NUMBER: ReadonlyMap<number, Species> = new Map(
  SPECIES.map((species) => [species.number, species]),
);

export const speciesOf = (number: number): Species | undefined => BY_NUMBER.get(number);
