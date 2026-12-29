import type { Metadata } from 'next';

import { TABLES } from '@mathemon/domain/learn';
import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { css, cx } from 'styled-system/css';

import { getChild } from '@/data';
import { toneOfType } from '@/pokedex/tone';
import { Page } from '@/ui/Page';
import { face, tile, tileName } from '@/ui/tiles';

export const generateMetadata = async (): Promise<Metadata> => ({
  title: (await getTranslations('learn'))('tables'),
});

/** The times tables, from 1 to 10. */
const TablesPage = async ({ params }: PageProps<'/jugar/[child]/aprender/tablas'>) => {
  const child = await getChild((await params).child);
  const t = await getTranslations('learn');
  return (
    <Page
      title={t('tables')}
      back={{ href: `/jugar/${child.id}/aprender`, label: t('title') }}
      greeting={{ species: 51, text: t('chooseTable') }}
    >
      <ul
        className={css({
          display: 'grid',
          gap: { base: '4', md: '5' },
          gridTemplateColumns: { base: 'repeat(2, 1fr)', sm: 'repeat(5, 1fr)' },
        })}
      >
        {TABLES.map((table) => (
          <li key={table} className={cx(tile, toneOfType('ground'))}>
            <Link href={`/jugar/${child.id}/aprender/tablas/${table}`} data-face className={face}>
              <span className={css({ fontSize: 'sm' })}>{t('tableOf')}</span>{' '}
              <span className={cx(tileName, css({ fontSize: '6xl!' }))}>{table}</span>
            </Link>
          </li>
        ))}
      </ul>
    </Page>
  );
};

export default TablesPage;
