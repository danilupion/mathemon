import type { Metadata } from 'next';

import { SPECIES } from '@mathemon/domain/pokemon/species';
import { getTranslations } from 'next-intl/server';
import { css, cx } from 'styled-system/css';

import { getChild, getPokedex } from '@/data';
import { PokemonImage } from '@/pokedex/PokemonImage';
import { Page } from '@/ui/Page';
import { card, muted } from '@/ui/styles';

export const generateMetadata = async (): Promise<Metadata> => ({
  title: (await getTranslations('pokedex'))('title'),
});

const PokedexPage = async ({ params }: PageProps<'/jugar/[child]/pokedex'>) => {
  const child = await getChild((await params).child);
  const entries = new Map(
    (await getPokedex(child.id)).map((entry) => [entry.species, entry] as const),
  );
  const t = await getTranslations('pokedex');
  const caught = [...entries.values()].filter((entry) => entry.caught > 0).length;
  return (
    <Page title={t('title')} back={{ href: `/jugar/${child.id}`, label: child.nickname }}>
      <p>{t('stats', { caught, seen: entries.size - caught, total: SPECIES.length })}</p>
      <ol
        className={css({
          display: 'grid',
          gap: '3',
          gridTemplateColumns: 'repeat(auto-fill, minmax(8.5rem, 1fr))',
        })}
      >
        {SPECIES.map(({ number, name }) => {
          const entry = entries.get(number);
          const have = entry !== undefined && entry.caught > 0;
          return (
            <li
              key={number}
              className={cx(
                card,
                css({ p: '3!', textAlign: 'center', bg: entry ? 'surface' : 'sunken' }),
              )}
            >
              <span
                className={cx(muted, css({ display: 'block', fontSize: 'sm', textAlign: 'left' }))}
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
                <span className={cx(muted, css({ fontSize: 'sm' }))}>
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
