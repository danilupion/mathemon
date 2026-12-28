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
          <h3 className={subtitle}>{skill.name}</h3>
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
  const topics = CATALOGUE.flatMap((subject) => subject.topics);
  const skills = topics
    .flatMap((topic) => topic.skills)
    .map((skill) => ({ skill, level: startingLevel(skill, child.schoolYear) }));
  const later = skills.filter(({ level }) => level === undefined);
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
      <section className={stack()} aria-labelledby="now">
        <h2 id="now" className={subtitle}>
          {t('choose')}
        </h2>
        <ul className={stack()}>
          {skills.map(
            ({ skill, level }) =>
              level !== undefined && (
                <SkillCard key={skill.id} skill={skill} child={child.id} level={level} />
              ),
          )}
        </ul>
      </section>
      {later.length > 0 && (
        <section className={stack()} aria-labelledby="later">
          <h2 id="later" className={subtitle}>
            {t('later')}
          </h2>
          <p className={muted}>{t('laterText')}</p>
          <ul className={stack()}>
            {later.map(({ skill }) => (
              <SkillCard key={skill.id} skill={skill} child={child.id} level={1} />
            ))}
          </ul>
        </section>
      )}
    </Page>
  );
};

export default ChildPage;
