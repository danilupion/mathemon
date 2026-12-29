import { css, cx } from 'styled-system/css';

/** A Pokémon's image, as only its outline when it was seen but not caught. */
export const PokemonImage = ({
  species,
  alt,
  outline = false,
  className,
}: {
  species: number;
  alt: string;
  outline?: boolean;
  /** With its width, which is all there is otherwise. */
  className?: string;
}) => (
  // eslint-disable-next-line @next/next/no-img-element -- already the size it's shown at
  <img
    src={`/pokemon/${species}.webp`}
    alt={alt}
    width={320}
    height={320}
    loading="lazy"
    decoding="async"
    className={cx(
      css({ h: 'auto', aspectRatio: '1', objectFit: 'contain' }),
      outline &&
        css({
          filter: 'brightness(0) opacity(0.45)',
          _dark: { filter: 'brightness(0) invert(1) opacity(0.35)' },
        }),
      className ?? css({ w: 'full' }),
    )}
  />
);
