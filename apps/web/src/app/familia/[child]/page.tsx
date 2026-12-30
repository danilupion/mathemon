import type { SkillProgressView } from '@mathemon/domain/views';
import type { Metadata } from 'next';

import { SKILLS } from '@mathemon/domain/catalogue/index';
import { MAX_TRIES } from '@mathemon/domain/round';
import { getFormatter, getTranslations } from 'next-intl/server';
import { css, cx } from 'styled-system/css';

import { getChild, getFamily, getProgress, getSkills } from '@/data';
import { EnterPin } from '@/family/Pin';
import { PokemonImage } from '@/pokedex/PokemonImage';
import { toneOf } from '@/pokedex/tone';
import { topicsFor } from '@/practice/topics';
import { Mistake } from '@/progress/Mistake';
import { SaveSelect } from '@/progress/SaveSelect';
import { Page } from '@/ui/Page';
import { card, muted, stack, subtitle } from '@/ui/styles';

type Props = PageProps<'/familia/[child]'>;

export const generateMetadata = async ({ params }: Props): Promise<Metadata> => ({
  title: (await getTranslations('progress'))('title', {
    nickname: (await getChild((await params).child)).nickname,
  }),
});

/** Less than this, out of a hundred, is the same as before. */
const NOTICEABLE = 5;

const trendOf = (recent: number, before: number): 'better' | 'worse' | 'same' => {
  if (Math.abs(recent - before) < NOTICEABLE) {
    return 'same';
  }
  return recent > before ? 'better' : 'worse';
};

/** One skill: where the child is, how it's going and whether that's better than it was. */
const SkillProgress = async ({ progress }: { progress: SkillProgressView }) => {
  const t = await getTranslations('progress');
  const format = await getFormatter();
  const { level, recent, before, rounds, lastAt } = progress;
  const skill = SKILLS.get(progress.skill);
  if (!skill) {
    return null;
  }
  return (
    <li
      className={cx(
        card,
        toneOf(skill.mascot),
        css({ display: 'grid', gridTemplateColumns: 'auto 1fr', columnGap: '4', p: '4!' }),
      )}
    >
      <div
        className={css({ bg: 'var(--tone)', borderRadius: 'xl', p: '1', alignSelf: 'flex-start' })}
      >
        <PokemonImage species={skill.mascot} alt="" className={css({ w: '14' })} />
      </div>
      <div className={stack({ gap: 'sm' })}>
        <div>
          <h3 className={css({ fontWeight: 'bold', fontSize: 'lg', lineHeight: '1.3' })}>
            {skill.name}
          </h3>
          <p className={muted}>
            {t('level', {
              level,
              total: skill.levels.length,
              name: skill.levels[level - 1]?.name ?? '',
            })}
          </p>
        </div>
        <div aria-hidden className={css({ h: '3', borderRadius: 'full', bg: 'line' })}>
          <div
            className={css({ h: 'full', borderRadius: 'full', bg: 'action' })}
            style={{ width: `${recent}%` }}
          />
        </div>
        <p>
          {t('recent', { percent: recent })}
          {before !== null && (
            <span className={muted}> · {t(trendOf(recent, before), { percent: before })}</span>
          )}
        </p>
        <p className={cx(muted, css({ fontSize: 'sm' }))}>
          {t('rounds', { rounds, when: format.relativeTime(new Date(lastAt), new Date()) })}
        </p>
      </div>
    </li>
  );
};

const grid = css({
  display: 'grid',
  gap: '4',
  md: { gridTemplateColumns: '1fr 1fr', alignItems: 'start' },
});

/** For the adult: how a child is doing, what keeps going wrong, and how they practise. */
const ProgressPage = async ({ params }: Props) => {
  const child = await getChild((await params).child);
  if (!(await getFamily()).isOpen) {
    return <EnterPin />;
  }
  const [{ skills, mistakes }, states] = await Promise.all([
    getProgress(child.id),
    getSkills(child.id),
  ]);
  const t = await getTranslations();
  return (
    <Page
      title={t('progress.title', { nickname: child.nickname })}
      back={{ href: '/familia', label: t('family.title') }}
    >
      {skills.length === 0 ? (
        <p>{t('progress.empty')}</p>
      ) : (
        <>
          <section className={stack()} aria-labelledby="mistakes">
            <div>
              <h2 id="mistakes" className={subtitle}>
                {t('progress.mistakes')}
              </h2>
              <p className={muted}>
                {t(mistakes.length > 0 ? 'progress.mistakesText' : 'progress.noMistakes')}
              </p>
            </div>
            {mistakes.length > 0 && (
              <ul className={grid}>
                {mistakes.map((repeated) => (
                  <Mistake key={`${repeated.skill} ${repeated.mistake}`} repeated={repeated} />
                ))}
              </ul>
            )}
          </section>
          <section className={stack()} aria-labelledby="skills">
            <h2 id="skills" className={subtitle}>
              {t('progress.skills')}
            </h2>
            <ul className={grid}>
              {skills.map((progress) => (
                <SkillProgress key={progress.skill} progress={progress} />
              ))}
            </ul>
          </section>
        </>
      )}
      <section className={stack()} aria-labelledby="settings">
        <h2 id="settings" className={subtitle}>
          {t('progress.settings')}
        </h2>
        <div className={cx(card, stack())}>
          <SaveSelect
            label={t('progress.correction')}
            hint={t('progress.correctionText')}
            path={`/children/${child.id}/correction`}
            field="correction"
            value={child.correction}
            options={[
              { value: 'end', label: t('progress.end') },
              { value: 'each', label: t('progress.each') },
            ]}
          />
          {child.correction === 'each' && (
            <SaveSelect
              label={t('progress.tries')}
              hint={t('progress.triesText')}
              path={`/children/${child.id}/tries`}
              field="tries"
              value={child.tries}
              options={Array.from({ length: MAX_TRIES }, (_, index) => ({
                value: index + 1,
                label: t('progress.triesOption', { tries: index + 1 }),
              }))}
            />
          )}
          <SaveSelect
            label={t('progress.clock')}
            hint={t('progress.clockText')}
            path={`/children/${child.id}/battle-clock`}
            field="battleClock"
            value={child.battleClock}
            options={[
              { value: true, label: t('progress.withClock') },
              { value: false, label: t('progress.withoutClock') },
            ]}
          />
        </div>
      </section>
      <section className={stack()} aria-labelledby="choices">
        <div>
          <h2 id="choices" className={subtitle}>
            {t('progress.choices')}
          </h2>
          <p className={muted}>{t('progress.choicesText')}</p>
        </div>
        {topicsFor(child.schoolYear).map(({ topic, now, later }) => (
          <details key={topic.id} className={card} open={now.length > 0}>
            <summary className={css({ cursor: 'pointer', fontWeight: 'bold', fontSize: 'lg' })}>
              {topic.name}
            </summary>
            <div className={cx(grid, css({ pt: '4' }))}>
              {[...now, ...later].map(({ skill }) => (
                <SaveSelect
                  key={skill.id}
                  label={skill.name}
                  path={`/children/${child.id}/skills/${skill.id}`}
                  field="choice"
                  value={states.get(skill.id)?.choice ?? null}
                  options={[
                    { value: null, label: t('progress.normal') },
                    { value: 'pinned', label: t('progress.pinned') },
                    { value: 'hidden', label: t('progress.hidden') },
                  ]}
                />
              ))}
            </div>
          </details>
        ))}
      </section>
    </Page>
  );
};

export default ProgressPage;
