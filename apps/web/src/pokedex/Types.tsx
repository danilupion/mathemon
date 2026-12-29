import type { PokemonType } from '@mathemon/domain/pokemon/species-rows';

import { TYPE_NAMES } from '@mathemon/domain/pokemon/types';
import { css, cx } from 'styled-system/css';

import { toneOfType } from './tone';

/** Types of Pokémon by their names, each with its colour. */
export const Types = ({ types }: { types: readonly PokemonType[] }) => (
  <ul className={css({ display: 'flex', flexWrap: 'wrap', gap: '1', justifyContent: 'center' })}>
    {types.map((type) => (
      <li
        key={type}
        className={cx(
          toneOfType(type),
          css({
            display: 'inline-flex',
            alignItems: 'center',
            gap: '1',
            px: '2',
            py: '0.5',
            bg: 'surface',
            borderRadius: 'full',
            fontSize: 'sm',
            fontWeight: 'bold',
            _before: {
              content: '""',
              boxSize: '3',
              borderRadius: 'full',
              bg: 'var(--tone)',
              boxShadow: 'inset 0 0 0 1px token(colors.edge)',
            },
          }),
        )}
      >
        {TYPE_NAMES[type]}
      </li>
    ))}
  </ul>
);
