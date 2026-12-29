import type { PokedexView } from '@mathemon/domain/views';

/** The numbers of those a child has caught. */
export const caughtOf = ({ pokemon }: Pick<PokedexView, 'pokemon'>): ReadonlySet<number> =>
  new Set(pokemon.filter(({ caught }) => caught > 0).map(({ species }) => species));
