import type { Metadata } from 'next';

import { CATALOGUE } from '@mathemon/domain/catalogue/index';
import { type Skill, startingLevel } from '@mathemon/domain/skills';
import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { css, cx } from 'styled-system/css';

import { getChild } from '@/data';
import { StartRound } from '@/practice/StartRound';
import { Page } from '@/ui/Page';
import { button, card, muted, row, stack, subtitle } from '@/ui/styles';

export const generateMetadata = async ({
  params,
}: PageProps<'/jugar/[child]'>): Promise<Metadata> => ({
  title: (await getChild((await params).child)).nickname,
});

const cards = css({
  display: 'grid',
  gap: '4',
  gridTemplateColumns: { base: '1fr', lg: '1fr 1fr' },
  alignItems: 'start',
});

const SkillCard = async ({
  skill,
  child,
  level,
}: {
  skill: Skill;
  child: string;
  level: number;
}) => {
  const t = await getTranslations('child');
  const choice = { child, skill: skill.id };
  return (
    <li className={cx(card, stack())}>
      <div className={cx(row, css({ justifyContent: 'space-between' }))}>
        <div>
          <h4 className={subtitle}>{skill.name}</h4>
          <p className={muted}>
            {t('level', { level })}. {skill.levels[level - 1]?.name}
          </p>
        </div>
        <StartRound {...choice} level={level} label={`${t('start')}: ${skill.name}`}>
          {t('start')}
        </StartRound>
      </div>
      <details>
        <summary
          className={css({ cursor: 'pointer', color: 'action', fontWeight: 'semibold', py: '2' })}
        >
          {t('levels')}
        </summary>
        <ol className={cx(stack({ gap: 'sm' }), css({ pt: '2' }))}>
          {skill.levels.map(({ name }, index) => (
            <li
              key={name}
              className={cx(row, css({ flexWrap: 'nowrap', justifyContent: 'space-between' }))}
            >
              <span>
                <b>{index + 1}.</b> {name}
              </span>
              <StartRound
                {...choice}
                level={index + 1}
                look="outline"
                label={t('startLevel', { level: index + 1, name })}
              >
                {t('start')}
              </StartRound>
            </li>
          ))}
        </ol>
      </details>
    </li>
  );
};

const ChildPage = async ({ params }: PageProps<'/jugar/[child]'>) => {
  const child = await getChild((await params).child);
  const t = await getTranslations('child');
  const topics = CATALOGUE.flatMap((subject) => subject.topics).map((topic) => ({
    ...topic,
    skills: topic.skills.map((skill) => ({ skill, level: startingLevel(skill, child.schoolYear) })),
  }));
  // What's most of this year comes first.
  const weight = ({ skills }: (typeof topics)[number]): number =>
    skills.flatMap(({ skill }) => skill.levels).filter(({ year }) => year === child.schoolYear)
      .length;
  const now = topics
    .map((topic) => ({ ...topic, skills: topic.skills.filter(({ level }) => level !== undefined) }))
    .filter(({ skills }) => skills.length > 0)
    .toSorted((a, b) => weight(b) - weight(a));
  const later = topics.flatMap(({ skills }) => skills.filter(({ level }) => level === undefined));
  return (
    <Page
      title={t('hello', { nickname: child.nickname })}
      back={{ href: '/', label: t('change') }}
      actions={
        <nav className={row}>
          <Link href={`/jugar/${child.id}/pokedex`} className={button({ look: 'outline' })}>
            {t('pokedex')}
          </Link>
          <Link href={`/jugar/${child.id}/historial`} className={button({ look: 'outline' })}>
            {t('history')}
          </Link>
        </nav>
      }
    >
      <h2 className={subtitle}>{t('choose')}</h2>
      {now.map(({ id, name, skills }) => (
        <section key={id} className={stack()} aria-labelledby={id}>
          <h3 id={id} className={css({ fontSize: 'xl', fontWeight: 'bold', color: 'muted' })}>
            {name}
          </h3>
          <ul className={cards}>
            {skills.map(({ skill, level = 1 }) => (
              <SkillCard key={skill.id} skill={skill} child={child.id} level={level} />
            ))}
          </ul>
        </section>
      ))}
      {later.length > 0 && (
        <details>
          <summary className={cx(subtitle, css({ cursor: 'pointer', color: 'action', py: '2' }))}>
            {t('later')}
          </summary>
          <p className={cx(muted, css({ py: '2' }))}>{t('laterText')}</p>
          <ul className={cards}>
            {later.map(({ skill }) => (
              <SkillCard key={skill.id} skill={skill} child={child.id} level={1} />
            ))}
          </ul>
        </details>
      )}
    </Page>
  );
};

export default ChildPage;
