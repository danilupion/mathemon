import type { Metadata } from 'next';

import { levelOfTable, TABLES } from '@mathemon/domain/learn';
import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { getChild } from '@/data';
import { TimesTable } from '@/learn/TimesTable';
import { StartRound } from '@/practice/StartRound';
import { Page } from '@/ui/Page';
import { button, row } from '@/ui/styles';

type Props = PageProps<'/jugar/[child]/aprender/tablas/[table]'>;

const read = async (params: Props['params']) => {
  const { child, table: asked } = await params;
  const table = TABLES.find((candidate) => String(candidate) === asked);
  if (table === undefined) {
    notFound();
  }
  return { child: await getChild(child), table };
};

export const generateMetadata = async ({ params }: Props): Promise<Metadata> => ({
  title: (await getTranslations('learn'))('table', { table: (await read(params)).table }),
});

/** One times table, whole. */
const TablePage = async ({ params }: Props) => {
  const { child, table } = await read(params);
  const t = await getTranslations('learn');
  const level = levelOfTable(table);
  return (
    <Page
      title={t('table', { table })}
      back={{ href: `/jugar/${child.id}/aprender/tablas`, label: t('tables') }}
      actions={
        level !== undefined && (
          <StartRound child={child.id} skill="times-tables" level={level}>
            {t('practise')}
          </StartRound>
        )
      }
    >
      <TimesTable key={table} table={table} />
      <nav aria-label={t('otherTables')} className={row}>
        {[table - 1, table + 1]
          .filter((other) => TABLES.includes(other))
          .map((other) => (
            <Link
              key={other}
              href={`/jugar/${child.id}/aprender/tablas/${other}`}
              className={button({ look: 'outline' })}
            >
              {t('table', { table: other })}
            </Link>
          ))}
      </nav>
    </Page>
  );
};

export default TablePage;
