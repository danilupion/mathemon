import type { PokemonType } from '@mathemon/domain/pokemon/species-rows';

import { speciesOf } from '@mathemon/domain/pokemon/species';
import { cva } from 'styled-system/css';

/** The colour of a Pokémon's type, as `--tone`, for whatever is drawn around it. */
const byType = cva({
  variants: {
    type: {
      normal: { '--tone': 'token(colors.type.normal)' },
      fire: { '--tone': 'token(colors.type.fire)' },
      water: { '--tone': 'token(colors.type.water)' },
      grass: { '--tone': 'token(colors.type.grass)' },
      electric: { '--tone': 'token(colors.type.electric)' },
      ice: { '--tone': 'token(colors.type.ice)' },
      fighting: { '--tone': 'token(colors.type.fighting)' },
      poison: { '--tone': 'token(colors.type.poison)' },
      ground: { '--tone': 'token(colors.type.ground)' },
      flying: { '--tone': 'token(colors.type.flying)' },
      psychic: { '--tone': 'token(colors.type.psychic)' },
      bug: { '--tone': 'token(colors.type.bug)' },
      rock: { '--tone': 'token(colors.type.rock)' },
      ghost: { '--tone': 'token(colors.type.ghost)' },
      dragon: { '--tone': 'token(colors.type.dragon)' },
      dark: { '--tone': 'token(colors.type.dark)' },
      steel: { '--tone': 'token(colors.type.steel)' },
      fairy: { '--tone': 'token(colors.type.fairy)' },
    } satisfies Record<PokemonType, object>,
  },
});

export const toneOfType = (type: PokemonType): string => byType({ type });

export const toneOf = (species: number): string =>
  toneOfType(speciesOf(species)?.types[0] ?? 'normal');
