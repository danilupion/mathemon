import type { Metadata } from 'next';

import { isFrom, REGIONS } from '@mathemon/domain/pokemon/regions';
import { speciesOf } from '@mathemon/domain/pokemon/species';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { css, cx } from 'styled-system/css';

import { getChild, getPokedex } from '@/data';
import { ChoosePokemon } from '@/pokedex/ChoosePokemon';
import { PokemonImage } from '@/pokedex/PokemonImage';
import { Types } from '@/pokedex/Types';
import { Meadow } from '@/ui/Meadow';
import { Page } from '@/ui/Page';
import { card, muted, stack } from '@/ui/styles';

type Props = PageProps<'/jugar/[child]/pokedex/[number]'>;

/** One the child has met: what they haven't seen is still a secret. */
const read = async (params: Props['params']) => {
  const { child: id, number } = await params;
  const child = await getChild(id);
  const species = speciesOf(Number(number));
  const entry = (await getPokedex(child.id)).pokemon.find(
    (candidate) => candidate.species === species?.number,
  );
  const region = REGIONS.find((candidate) => isFrom(candidate, Number(number)));
  if (!species || !entry || !region) {
    notFound();
  }
  return { child, species, entry, region };
};

export const generateMetadata = async ({ params }: Props): Promise<Metadata> => ({
  title: (await read(params)).species.name,
});

const PokemonPage = async ({ params }: Props) => {
  const { child, species, entry, region } = await read(params);
  const t = await getTranslations('pokedex');
  const { number, name, types } = species;
  const have = entry.caught > 0;
  return (
    <Page
      title={name}
      back={{ href: `/jugar/${child.id}/pokedex?region=${region.id}`, label: t('title') }}
    >
      <div className={cx(card, stack(), css({ alignItems: 'center', textAlign: 'center' }))}>
        <Meadow className={css({ w: 'full', justifyContent: 'center', pt: '8', pb: '3' })}>
          <PokemonImage
            species={number}
            alt=""
            outline={!have}
            className={css({ w: { base: '52', md: '72' } })}
          />
        </Meadow>
        <Types types={types} />
        <p>
          <span className={muted}>
            {t('number', { number: String(number).padStart(3, '0'), region: region.name })}
          </span>
          <br />
          {have ? t('caughtTimes', { count: entry.caught }) : t('notYet')}
        </p>
        {have &&
          (child.companion === number ? (
            <p role="status" className={css({ fontWeight: 'bold', fontSize: 'xl' })}>
              {t('accompanies', { nickname: child.nickname })}
            </p>
          ) : (
            <ChoosePokemon child={child.id} species={number} as="companion">
              {t('accompany')}
            </ChoosePokemon>
          ))}
      </div>
    </Page>
  );
};

export default PokemonPage;
