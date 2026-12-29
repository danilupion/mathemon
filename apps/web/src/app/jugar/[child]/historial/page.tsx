import type { RoundSummary } from '@mathemon/domain/views';
import type { Metadata } from 'next';

import { getFormatter, getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { css, cx } from 'styled-system/css';

import { getChild, getHistory } from '@/data';
import { PokemonImage } from '@/pokedex/PokemonImage';
import { namesOf } from '@/practice/names';
import { Page } from '@/ui/Page';
import { button, card, muted, row, stack } from '@/ui/styles';

export const generateMetadata = async (): Promise<Metadata> => ({
  title: (await getTranslations('history'))('title'),
});

const Summary = async ({ round }: { round: RoundSummary }) => {
  const t = await getTranslations('history');
  const format = await getFormatter();
  const names = namesOf(round);
  const { encounter } = round;
  const name = encounter ? encounter.name : '';
  return (
    <li>
      <Link
        href={round.finishedAt === null ? `/ronda/${round.id}` : `/ronda/${round.id}/repaso`}
        className={cx(
          card,
          css({
            display: 'grid',
            gridTemplateColumns: '4rem 1fr auto',
            alignItems: 'center',
            gap: '4',
            py: '3!',
            borderWidth: '3px',
            borderColor: 'transparent',
            _hover: { borderColor: 'action' },
          }),
        )}
      >
        {encounter ? (
          <PokemonImage
            species={encounter.species}
            outline={!encounter.caught}
            alt={t(encounter.caught ? 'caught' : 'fled', { name })}
          />
        ) : (
          <span />
        )}
        <span>
          <b>{names.skill}</b> <span className={muted}>{names.level}</span>
          <span className={cx(muted, css({ display: 'block', fontSize: 'md' }))}>
            {format.dateTime(new Date(round.startedAt), { dateStyle: 'full', timeStyle: 'short' })}
          </span>
        </span>
        <span className={css({ fontWeight: 'bold', textAlign: 'right' })}>
          {round.finishedAt === null
            ? t('unfinished')
            : t('result', { solved: round.solved, total: round.questions })}
          {round.firstTry < round.solved && (
            <span className={cx(muted, css({ display: 'block', fontSize: 'sm' }))}>
              {t('firstTry', { count: round.firstTry })}
            </span>
          )}
        </span>
      </Link>
    </li>
  );
};

const HistoryPage = async ({ params, searchParams }: PageProps<'/jugar/[child]/historial'>) => {
  const child = await getChild((await params).child);
  const { antes } = await searchParams;
  const before = typeof antes === 'string' ? antes : undefined;
  const { rounds, next } = await getHistory(child.id, before);
  const t = await getTranslations('history');
  const here = `/jugar/${child.id}/historial`;
  return (
    <Page title={t('title')} back={{ href: `/jugar/${child.id}`, label: child.nickname }}>
      {rounds.length === 0 ? (
        <p>{t('empty')}</p>
      ) : (
        <ol className={stack({ gap: 'sm' })}>
          {rounds.map((round) => (
            <Summary key={round.id} round={round} />
          ))}
        </ol>
      )}
      <nav className={row}>
        {before !== undefined && (
          <Link href={here} className={button({ look: 'outline' })}>
            {t('newest')}
          </Link>
        )}
        {next !== null && (
          <Link href={`${here}?antes=${next}`} className={button({ look: 'outline' })}>
            {t('older')}
          </Link>
        )}
      </nav>
    </Page>
  );
};

export default HistoryPage;
