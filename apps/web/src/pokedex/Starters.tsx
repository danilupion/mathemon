import type { Region } from '@mathemon/domain/pokemon/regions';
import type { ChildView } from '@mathemon/domain/views';

import { speciesOf } from '@mathemon/domain/pokemon/species';
import { getTranslations } from 'next-intl/server';
import { css, cx } from 'styled-system/css';

import { Page } from '@/ui/Page';
import { face, tile, tileName } from '@/ui/tiles';

import { ChoosePokemon } from './ChoosePokemon';
import { GUIDE } from './guide';
import { PokemonImage } from './PokemonImage';
import { toneOf } from './tone';
import { Types } from './Types';

/** On arriving in a region: which of its three starters comes along. */
export const Starters = async ({ child, region }: { child: ChildView; region: Region }) => {
  const t = await getTranslations();
  return (
    <Page
      title={t('child.hello', { nickname: child.nickname })}
      back={{ href: '/', label: t('child.change') }}
      greeting={{
        species: child.companion ?? GUIDE,
        text: t('starters.choose', { region: region.name }),
      }}
    >
      <ul
        className={css({
          display: 'grid',
          gap: { base: '4', md: '5' },
          gridTemplateColumns: { base: '1fr 1fr', sm: 'repeat(3, 1fr)' },
        })}
      >
        {region.starters.map((number) => {
          const species = speciesOf(number);
          return (
            <li key={number} className={cx(tile, toneOf(number))}>
              <ChoosePokemon child={child.id} species={number} as="starter" className={face}>
                <PokemonImage species={number} alt="" />
                <span className={tileName}>{species?.name}</span>
              </ChoosePokemon>
              <div className={css({ pb: '4' })}>
                <Types types={species?.types ?? []} />
              </div>
            </li>
          );
        })}
      </ul>
    </Page>
  );
};
