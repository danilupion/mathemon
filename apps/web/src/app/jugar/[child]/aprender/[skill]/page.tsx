import type { Metadata } from 'next';

import { SKILLS } from '@mathemon/domain/catalogue/index';
import { solutionParts } from '@mathemon/domain/grading';
import { exampleOf } from '@mathemon/domain/learn';
import { startingLevel } from '@mathemon/domain/skills';
import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { css, cx } from 'styled-system/css';

import { getChild } from '@/data';
import { Answered, Explanation } from '@/practice/Blocks';
import { Parts } from '@/practice/Parts';
import { StartRound } from '@/practice/StartRound';
import { Page } from '@/ui/Page';
import { button, card, row, stack, subtitle } from '@/ui/styles';

type Props = PageProps<'/jugar/[child]/aprender/[skill]'>;

const skillIn = async (params: Props['params']) => {
  const skill = SKILLS.get((await params).skill);
  if (!skill) {
    notFound();
  }
  return skill;
};

export const generateMetadata = async ({ params }: Props): Promise<Metadata> => ({
  title: (await skillIn(params)).name,
});

/** A whole number from 1 up in the page's address, if that's what's there. */
const numberIn = (value: string | string[] | undefined, most: number): number | undefined => {
  const number = typeof value === 'string' && /^\d{1,4}$/.test(value) ? Number(value) : 0;
  return number >= 1 && number <= most ? number : undefined;
};

/** How one thing is done, with an exercise of each level already solved. */
const HowToPage = async ({ params, searchParams }: Props) => {
  const skill = await skillIn(params);
  const child = await getChild((await params).child);
  const search = await searchParams;
  const level =
    numberIn(search.nivel, skill.levels.length) ?? startingLevel(skill, child.schoolYear) ?? 1;
  const number = numberIn(search.ejemplo, 9999) ?? 1;
  const { prompt, response, solution } = exampleOf(skill, level, number);
  const t = await getTranslations('learn');
  const address = (to: number, example = 1): string =>
    `/jugar/${child.id}/aprender/${skill.id}?nivel=${to}&ejemplo=${example}`;
  return (
    <Page
      title={skill.name}
      back={{ href: `/jugar/${child.id}/aprender`, label: t('title') }}
      actions={
        <StartRound child={child.id} skill={skill.id} level={level}>
          {t('practise')}
        </StartRound>
      }
    >
      <nav aria-label={t('levels')} className={row}>
        {skill.levels.map(({ name }, index) => (
          <Link
            key={name}
            href={address(index + 1)}
            aria-label={t('level', { level: index + 1, name })}
            aria-current={index + 1 === level ? 'page' : undefined}
            className={button({ look: index + 1 === level ? 'solid' : 'outline' })}
          >
            {index + 1}
          </Link>
        ))}
      </nav>
      <section className={cx(card, stack({ gap: 'lg' }))} aria-labelledby="example">
        <h2 id="example" className={subtitle}>
          {skill.levels[level - 1]?.name}
        </h2>
        <Answered blocks={prompt} answer={<Parts parts={solutionParts(response, solution)} />} />
        <div className={stack({ gap: 'sm' })}>
          <h3 className={css({ fontWeight: 'bold', fontSize: 'xl' })}>{t('how')}</h3>
          <Explanation blocks={solution.explanation} />
        </div>
        <div>
          <Link
            href={address(level, number + 1)}
            scroll={false}
            className={button({ look: 'outline' })}
          >
            {t('another')}
          </Link>
        </div>
      </section>
    </Page>
  );
};

export default HowToPage;
