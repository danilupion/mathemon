import type { QuestionView } from '@mathemon/domain/views';

import { answerParts, solutionParts } from '@mathemon/domain/grading';
import { useTranslations } from 'next-intl';
import { css, cx } from 'styled-system/css';

import { card, muted, stack } from '@/ui/styles';

import { Answered, Explanation } from './Blocks';
import { Parts } from './Parts';

/** A question that's over: its answer, what was answered, what went wrong and how it's done. */
export const Reviewed = ({
  question,
  tries,
  isExplained = false,
  isLate = false,
}: {
  question: QuestionView;
  /** How many its round gave. */
  tries: number;
  /** With how it's done already in sight. */
  isExplained?: boolean;
  /** Its time ran out, whatever was answered. */
  isLate?: boolean;
}) => {
  const t = useTranslations('review');
  const { attempts, solution, prompt, response } = question;
  const solved = question.solved === true && !isLate;
  const result = (): 'right' | 'firstTry' | 'secondTry' | 'thirdTry' | 'notSolved' | 'late' => {
    if (isLate) {
      return 'late';
    }
    if (!solved) {
      return 'notSolved';
    }
    // With a single try, there's no first one to speak of.
    if (tries === 1) {
      return 'right';
    }
    return (['firstTry', 'secondTry'] as const)[attempts.length - 1] ?? 'thirdTry';
  };
  return (
    <li className={cx(card, stack({ gap: 'sm' }))}>
      <div
        className={css({
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          gap: '2',
        })}
      >
        <Answered
          blocks={prompt}
          answer={solution && <Parts parts={solutionParts(response, solution)} />}
        />
        <p className={css({ fontWeight: 'bold', color: solved ? 'good' : 'retry' })}>
          {t(result())}
        </p>
      </div>
      {attempts
        .filter(({ verdict }) => verdict !== 'correct')
        .map(({ answer, hint }, index) => (
          // Tries never move, and two can be the same.
          // eslint-disable-next-line react/no-array-index-key
          <p key={index}>
            <span className={muted}>{t('yours')}:</span>{' '}
            <s>
              <Parts parts={answerParts(response, answer)} />
            </s>{' '}
            {hint}
          </p>
        ))}
      {solution && (
        <details open={isExplained}>
          <summary
            className={css({ cursor: 'pointer', color: 'action', fontWeight: 'semibold', py: '2' })}
          >
            {t('how')}
          </summary>
          <Explanation blocks={solution.explanation} />
        </details>
      )}
    </li>
  );
};
