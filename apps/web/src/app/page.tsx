import { yearName } from '@mathemon/domain/skills';
import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { css, cx } from 'styled-system/css';

import { getChildren, getSession } from '@/data';
import { ChildForm } from '@/family/ChildForm';
import { PokemonImage } from '@/pokedex/PokemonImage';
import { NarrowPage, Page } from '@/ui/Page';
import { button, card, muted, row, stack, title } from '@/ui/styles';

const SHOWN = [1, 4, 7, 25];
const REASONS = ['hints', 'keeps', 'years'] as const;

const Landing = async () => {
  const t = await getTranslations('landing');
  return (
    <div className={stack({ gap: 'lg' })}>
      <section className={stack()}>
        <div className={css({ display: 'flex', gap: '2', maxW: 'md' })}>
          {SHOWN.map((species) => (
            <PokemonImage
              key={species}
              species={species}
              alt=""
              className={css({ minW: '0', flex: '1' })}
            />
          ))}
        </div>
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
            <h2 className={css({ fontSize: 'xl', fontWeight: 'bold' })}>{t(`${reason}Title`)}</h2>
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
      <ul
        className={css({
          display: 'grid',
          gap: '4',
          gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 14rem), 1fr))',
        })}
      >
        {children.map(({ id, nickname, schoolYear }) => (
          <li key={id}>
            <Link
              href={`/jugar/${id}`}
              className={cx(
                card,
                css({
                  display: 'block',
                  borderWidth: '3px',
                  borderColor: 'transparent',
                  _hover: { borderColor: 'action' },
                }),
              )}
            >
              <span
                className={css({
                  display: 'block',
                  fontSize: '2xl',
                  fontWeight: 'bold',
                  overflowWrap: 'anywhere',
                })}
              >
                {nickname}
              </span>
              <span className={muted}>{yearName(schoolYear)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </Page>
  );
};

export default HomePage;
