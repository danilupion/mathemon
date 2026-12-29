import { yearName } from '@mathemon/domain/skills';
import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { css, cx } from 'styled-system/css';

import { GoogleForm } from '@/auth/forms';
import { getChildren, getSession } from '@/data';
import { ChildForm } from '@/family/ChildForm';
import { OtherAccount } from '@/family/OtherAccount';
import { PokemonImage } from '@/pokedex/PokemonImage';
import { toneOf } from '@/pokedex/tone';
import { Ball } from '@/ui/Ball';
import { linkTo } from '@/ui/linkTo';
import { Meadow } from '@/ui/Meadow';
import { NarrowPage, Page } from '@/ui/Page';
import { muted, stack, subtitle, title } from '@/ui/styles';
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
        <div className={css({ alignSelf: 'flex-start' })}>
          <GoogleForm reason="signIn" error={undefined} />
        </div>
        <p className={cx(muted, css({ maxW: '2xl' }))}>
          {t.rich('adults', { link: linkTo('/privacidad') })}
        </p>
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
  const session = await getSession();
  if (session === undefined) {
    return <Landing />;
  }
  const children = await getChildren();
  const t = await getTranslations('family');
  if (children.length === 0) {
    return (
      <NarrowPage title={t('first')}>
        <p>{t('firstText')}</p>
        <ChildForm first />
        <OtherAccount email={session.email} />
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
