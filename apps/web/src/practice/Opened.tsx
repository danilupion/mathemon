import type { OpenedView } from '@mathemon/domain/views';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { css, cx } from 'styled-system/css';

import { PokemonImage } from '@/pokedex/PokemonImage';
import { button, stack, subtitle } from '@/ui/styles';

/** The region that has just opened, and the three who wait there. */
export const Opened = ({ opened, child }: { opened: OpenedView; child: string }) => {
  const t = useTranslations('round');
  return (
    <section
      aria-labelledby="opened"
      className={cx(
        stack(),
        css({
          w: 'full',
          alignItems: 'center',
          p: '5',
          borderRadius: '2xl',
          bg: 'sunken',
          animation: 'arrive 0.6s 0.8s ease-out backwards',
        }),
      )}
    >
      <h2 id="opened" className={subtitle}>
        {t('opened', { region: opened.name })}
      </h2>
      <div className={css({ display: 'flex', w: 'full', justifyContent: 'center', gap: '2' })}>
        {opened.starters.map((starter) => (
          <PokemonImage
            key={starter}
            species={starter}
            alt=""
            className={css({ minW: '0', flex: '1', maxW: '32' })}
          />
        ))}
      </div>
      <p>{t('openedText')}</p>
      <Link href={`/jugar/${child}`} className={button({ size: 'lg' })}>
        {t('chooseStarter')}
      </Link>
    </section>
  );
};
