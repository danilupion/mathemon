import type { ReactNode } from 'react';

import { css, cx } from 'styled-system/css';

import { PokemonImage } from '@/pokedex/PokemonImage';

import { Meadow } from './Meadow';
import { title as titleStyle } from './styles';

/** The page's title and what to do on it, said by a Pokémon in the meadow. */
export const Greeting = ({
  species,
  title,
  text,
}: {
  species: number;
  title: string;
  text: ReactNode;
}) => (
  <Meadow
    className={css({ alignItems: 'flex-end', gap: '4', px: { base: '3', md: '6' }, pt: '8' })}
  >
    <PokemonImage
      species={species}
      alt=""
      className={css({
        flexShrink: '0',
        w: { base: '32', md: '44' },
        pb: '2',
        animation: 'arrive 0.5s ease-out',
      })}
    />
    <div
      className={css({
        position: 'relative',
        alignSelf: 'center',
        minW: '0',
        mb: '8',
        px: { base: '4', md: '6' },
        py: '4',
        bg: 'surface',
        borderRadius: '2xl',
        boxShadow: 'card',
        // The corner that points at who's talking.
        _before: {
          content: '""',
          position: 'absolute',
          left: '-9px',
          bottom: '7',
          boxSize: '5',
          bg: 'surface',
          borderRadius: 'sm',
          transform: 'rotate(45deg)',
        },
      })}
    >
      <h1 className={cx(titleStyle, css({ overflowWrap: 'anywhere' }))}>{title}</h1>
      <p className={css({ fontSize: { md: 'xl' } })}>{text}</p>
    </div>
  </Meadow>
);
