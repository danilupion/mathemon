import type { RepeatedMistake } from '@mathemon/domain/views';

import { SKILLS } from '@mathemon/domain/catalogue/index';
import { answerParts, solutionParts } from '@mathemon/domain/grading';
import { mistakeName } from '@mathemon/domain/mistakes';
import { getTranslations } from 'next-intl/server';
import { css, cx } from 'styled-system/css';

import { Answered } from '@/practice/Blocks';
import { Parts } from '@/practice/Parts';
import { card, muted, stack } from '@/ui/styles';

/** A mistake that keeps coming back, with the latest times it did. */
export const Mistake = async ({
  repeated: { skill, mistake, times, examples },
}: {
  repeated: RepeatedMistake;
}) => {
  const t = await getTranslations('progress');
  return (
    <li className={cx(card, stack({ gap: 'sm' }))}>
      <div>
        <h3 className={css({ fontWeight: 'bold', fontSize: 'lg', lineHeight: '1.3' })}>
          {mistakeName(mistake) ?? mistake}
        </h3>
        <p className={muted}>{t('times', { times, skill: SKILLS.get(skill)?.name ?? skill })}</p>
      </div>
      <ul className={stack({ gap: 'sm' })}>
        {examples.map(({ prompt, response, answer, solution }, index) => (
          <li
            // They never move, and two can be the same.
            // eslint-disable-next-line react/no-array-index-key
            key={index}
            className={css({ p: '3', bg: 'sunken', borderRadius: 'xl' })}
          >
            <Answered
              blocks={prompt}
              answer={<Parts parts={solutionParts(response, solution)} />}
            />
            <p>
              <span className={muted}>{t('answered')}:</span>{' '}
              <s>
                <Parts parts={answerParts(response, answer)} />
              </s>
            </p>
          </li>
        ))}
      </ul>
    </li>
  );
};
