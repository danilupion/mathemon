import { yearName } from '@mathemon/domain/skills';
import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { css, cx } from 'styled-system/css';

import { getChildren, getSession } from '@/data';
import { ChildForm } from '@/family/ChildForm';
import { PokemonImage } from '@/pokedex/PokemonImage';
import { toneOf } from '@/pokedex/tone';
import { Ball } from '@/ui/Ball';
import { Meadow } from '@/ui/Meadow';
import { NarrowPage, Page } from '@/ui/Page';
import { button, muted, row, stack, subtitle, title } from '@/ui/styles';
import { face, tile, tileName, tiles } from '@/ui/tiles';

const SHOWN = [1, 4, 7, 25];
const REASONS = ['hints', 'keeps', 'years'] as const;

const Landing = async () => {
  const t = await getTranslations('landing');
  return (
    <div className={stack({ gap: 'lg' })}>
      <section className={stack()}>
        <Meadow
          className={css({
            justifyContent: 'center',
            gap: { md: '4' },
            px: '3',
            pt: '14',
            pb: '2',
          })}
        >
          {SHOWN.map((species) => (
            <PokemonImage
              key={species}
              species={species}
              alt=""
              className={css({ minW: '0', flex: '1', maxW: '40' })}
            />
          ))}
        </Meadow>
        <h1 className={cx(title, css({ fontSize: { base: '4xl', md: '6xl' } }))}>{t('title')}</h1>
        <p className={css({ fontSize: 'xl', maxW: '2xl' })}>{t('text')}</p>
        <div className={row}>
          <Link href="/registro" className={button({ size: 'lg' })}>
            {t('signUp')}
          </Link>
          <Link href="/entrar" className={button({ size: 'lg', look: 'outline' })}>
            {t('signIn')}
          </Link>
        </div>
        <p className={cx(muted, css({ maxW: '2xl' }))}>{t('adults')}</p>
      </section>
      <ul
        className={css({
          display: 'grid',
          gap: '6',
          md: { gridTemplateColumns: 'repeat(3, 1fr)' },
        })}
      >
        {REASONS.map((reason) => (
          <li key={reason}>
            <h2 className={subtitle}>{t(`${reason}Title`)}</h2>
            <p>{t(reason)}</p>
          </li>
        ))}
      </ul>
    </div>
  );
};

/** Who plays; before signing in, what this is. */
const HomePage = async () => {
  if ((await getSession()) === undefined) {
    return <Landing />;
  }
  const children = await getChildren();
  const t = await getTranslations('family');
  if (children.length === 0) {
    return (
      <NarrowPage title={t('first')}>
        <p>{t('firstText')}</p>
        <ChildForm />
      </NarrowPage>
    );
  }
  return (
    <Page title={t('who')}>
      <ul className={tiles}>
        {children.map(({ id, nickname, schoolYear, companion }) => (
          <li
            key={id}
            className={cx(
              tile,
              companion === null ? css({ '--tone': 'token(colors.surface)' }) : toneOf(companion),
            )}
          >
            <Link href={`/jugar/${id}`} data-face className={face}>
              {companion === null ? <Ball /> : <PokemonImage species={companion} alt="" />}
              <span className={tileName}>{nickname}</span>
              <span>{yearName(schoolYear)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </Page>
  );
};

export default HomePage;
