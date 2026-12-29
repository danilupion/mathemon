import type { Metadata } from 'next';

import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { cx } from 'styled-system/css';

import { getChild } from '@/data';
import { TEACHER } from '@/learn/teacher';
import { PokemonImage } from '@/pokedex/PokemonImage';
import { toneOf } from '@/pokedex/tone';
import { topicsFor } from '@/practice/topics';
import { Page } from '@/ui/Page';
import { stack, subtitle } from '@/ui/styles';
import { face, tile, tileName, tiles } from '@/ui/tiles';

export const generateMetadata = async (): Promise<Metadata> => ({
  title: (await getTranslations('learn'))('title'),
});

/** Dugtrio, who stands for the times tables where they're practised too. */
const TABLES = { id: 'tablas', mascot: 51 };

/** What there is to read and look at, without being asked anything: the times tables, and how each thing is done. */
const LearnPage = async ({ params }: PageProps<'/jugar/[child]/aprender'>) => {
  const child = await getChild((await params).child);
  const t = await getTranslations('learn');
  const lesson = (id: string, mascot: number, name: string) => (
    <li key={id} className={cx(tile, toneOf(mascot))}>
      <Link href={`/jugar/${child.id}/aprender/${id}`} data-face className={face}>
        <PokemonImage species={mascot} alt="" />
        <span className={tileName}>{name}</span>
      </Link>
    </li>
  );
  return (
    <Page
      title={t('title')}
      back={{ href: `/jugar/${child.id}`, label: child.nickname }}
      greeting={{ species: TEACHER, text: t('text') }}
    >
      <ul className={tiles}>{lesson(TABLES.id, TABLES.mascot, t('tables'))}</ul>
      {topicsFor(child.schoolYear)
        .filter(({ now }) => now.length > 0)
        .map(({ topic, now }) => (
          <section key={topic.id} className={stack()} aria-labelledby={topic.id}>
            <h2 id={topic.id} className={subtitle}>
              {t('howTo', { topic: topic.name })}
            </h2>
            <ul className={tiles}>
              {now
                .filter(({ skill }) => skill.id !== 'times-tables')
                .map(({ skill }) => lesson(skill.id, skill.mascot, skill.name))}
            </ul>
          </section>
        ))}
    </Page>
  );
};

export default LearnPage;
