import type { Metadata } from 'next';

import {
  caughtFrom,
  isFrom,
  journeyOf,
  REGIONS,
  speciesFrom,
} from '@mathemon/domain/pokemon/regions';
import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { css, cx } from 'styled-system/css';

import { getChild, getPokedex } from '@/data';
import { caughtOf } from '@/pokedex/caught';
import { PokemonImage } from '@/pokedex/PokemonImage';
import { toneOf } from '@/pokedex/tone';
import { Page } from '@/ui/Page';
import { button, card, muted, row, subtitle } from '@/ui/styles';

export const generateMetadata = async (): Promise<Metadata> => ({
  title: (await getTranslations('pokedex'))('title'),
});

const PokedexPage = async ({ params, searchParams }: PageProps<'/jugar/[child]/pokedex'>) => {
  const child = await getChild((await params).child);
  const pokedex = await getPokedex(child.id);
  const entries = new Map(pokedex.pokemon.map((entry) => [entry.species, entry] as const));
  const all = caughtOf(pokedex);
  const { open, here, next } = journeyOf(all);
  // Those met before their region opened are the child's all the same.
  const regions = REGIONS.filter(
    (one) => open.includes(one) || [...entries.keys()].some((number) => isFrom(one, number)),
  );
  const asked = (await searchParams).region;
  const region = regions.find(({ id }) => id === asked) ?? here;
  const t = await getTranslations('pokedex');
  const species = speciesFrom(region);
  const caught = caughtFrom(region, all);
  const seen = species.filter(({ number }) => entries.has(number)).length - caught;
  return (
    <Page title={t('title')} back={{ href: `/jugar/${child.id}`, label: child.nickname }}>
      <nav aria-label={t('regions')} className={row}>
        {regions.map((one) => {
          const isShown = one === region;
          return (
            <Link
              key={one.id}
              href={`/jugar/${child.id}/pokedex?region=${one.id}`}
              aria-current={isShown ? 'page' : undefined}
              className={button({ look: isShown ? 'solid' : 'outline' })}
            >
              {one.name}
              <span className={css({ fontWeight: 'normal' })}>
                {caughtFrom(one, all)}/{speciesFrom(one).length}
              </span>
            </Link>
          );
        })}
      </nav>
      <div>
        <h2 className={subtitle}>{region.name}</h2>
        <p>{t('stats', { caught, seen, total: species.length })}</p>
        {next && <p>{t('next', { left: next.left, here: here.name, region: next.region.name })}</p>}
        <p className={muted}>{t('families')}</p>
      </div>
      <ol
        className={css({
          display: 'grid',
          gap: '3',
          gridTemplateColumns: 'repeat(auto-fill, minmax(8.5rem, 1fr))',
        })}
      >
        {species.map(({ number, name }) => {
          const entry = entries.get(number);
          const have = entry !== undefined && entry.caught > 0;
          return (
            <li
              key={number}
              className={cx(
                card,
                css({ position: 'relative', p: '3!', textAlign: 'center' }),
                // In the colour of its type, once it's caught.
                have
                  ? cx(toneOf(number), css({ bg: 'var(--tone)' }))
                  : css({ bg: entry ? 'surface' : 'sunken' }),
              )}
            >
              <span
                className={cx(
                  !have && muted,
                  css({ display: 'block', fontSize: 'sm', textAlign: 'left' }),
                )}
              >
                {String(number).padStart(3, '0')}
              </span>
              {entry ? (
                <PokemonImage species={number} alt="" outline={!have} />
              ) : (
                <span
                  aria-hidden
                  className={css({
                    display: 'grid',
                    placeItems: 'center',
                    aspectRatio: '1',
                    fontSize: '5xl',
                    color: 'line',
                    fontWeight: 'bold',
                  })}
                >
                  ?
                </span>
              )}
              <span className={css({ display: 'block', fontWeight: 'bold' })}>
                {entry ? (
                  <Link
                    href={`/jugar/${child.id}/pokedex/${number}`}
                    // The whole card is pressed.
                    className={css({ _after: { content: '""', position: 'absolute', inset: '0' } })}
                  >
                    {name}
                  </Link>
                ) : (
                  <span className={muted}>{t('unknown')}</span>
                )}
              </span>
              {entry && (
                <span className={cx(!have && muted, css({ fontSize: 'sm' }))}>
                  {number === child.companion
                    ? t('companion')
                    : have
                      ? t('caughtTimes', { count: entry.caught })
                      : t('seenLabel')}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </Page>
  );
};

export default PokedexPage;
