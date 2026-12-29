import type { Metadata } from 'next';

import { REACHED } from '@mathemon/domain/pokemon/reached';
import { isFrom, type Region, speciesFrom } from '@mathemon/domain/pokemon/regions';
import { FIRST_YEAR, yearName } from '@mathemon/domain/skills';
import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { css, cx } from 'styled-system/css';

import { getChild, getPokedex } from '@/data';
import { PokemonImage } from '@/pokedex/PokemonImage';
import { toneOf } from '@/pokedex/tone';
import { Page } from '@/ui/Page';
import { button, card, muted, row, subtitle } from '@/ui/styles';

export const generateMetadata = async (): Promise<Metadata> => ({
  title: (await getTranslations('pokedex'))('title'),
});

/** The one asked for or, without one, where most have been met. */
const regionShown = (asked: unknown, met: readonly number[]): Region | undefined =>
  REACHED.find(({ id }) => id === asked) ??
  REACHED.toSorted((a, b) => {
    const metIn = (region: Region): number => met.filter((number) => isFrom(region, number)).length;
    return metIn(b) - metIn(a);
  })[0];

const PokedexPage = async ({ params, searchParams }: PageProps<'/jugar/[child]/pokedex'>) => {
  const child = await getChild((await params).child);
  const entries = new Map(
    (await getPokedex(child.id)).map((entry) => [entry.species, entry] as const),
  );
  const t = await getTranslations('pokedex');
  const region = regionShown((await searchParams).region, [...entries.keys()]);
  if (!region) {
    notFound();
  }
  const caughtIn = (one: Region): number =>
    speciesFrom(one).filter(({ number }) => (entries.get(number)?.caught ?? 0) > 0).length;
  const species = speciesFrom(region);
  const caught = caughtIn(region);
  const seen = species.filter(({ number }) => entries.has(number)).length - caught;
  return (
    <Page title={t('title')} back={{ href: `/jugar/${child.id}`, label: child.nickname }}>
      <nav aria-label={t('regions')} className={row}>
        {REACHED.map((one) => {
          const count = { caught: caughtIn(one), total: speciesFrom(one).length };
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
                {count.caught}/{count.total}
              </span>
            </Link>
          );
        })}
      </nav>
      <div>
        <h2 className={subtitle}>{region.name}</h2>
        <p>{t('stats', { caught, seen, total: species.length })}</p>
        <p className={muted}>
          {region.year > FIRST_YEAR &&
            `${t('regionYear', { name: region.name, year: yearName(region.year) })} `}
          {t('families')}
        </p>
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
                css({ p: '3!', textAlign: 'center' }),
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
                {entry ? name : <span className={muted}>{t('unknown')}</span>}
              </span>
              {entry && (
                <span className={cx(!have && muted, css({ fontSize: 'sm' }))}>
                  {have ? t('caughtTimes', { count: entry.caught }) : t('seenLabel')}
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
