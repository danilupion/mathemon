import type { QuestionView } from '@mathemon/domain/views';
import type { Metadata } from 'next';

import { answerParts, solutionParts } from '@mathemon/domain/grading';
import { getTranslations } from 'next-intl/server';
import { redirect } from 'next/navigation';
import { css, cx } from 'styled-system/css';

import { getRound } from '@/data';
import { Answered, Explanation } from '@/practice/Blocks';
import { namesOf } from '@/practice/names';
import { Parts } from '@/practice/Parts';
import { StartRound } from '@/practice/StartRound';
import { Page } from '@/ui/Page';
import { card, muted, stack } from '@/ui/styles';

export const generateMetadata = async (): Promise<Metadata> => ({
  title: (await getTranslations('review'))('title'),
});

const Reviewed = async ({ question }: { question: QuestionView }) => {
  const t = await getTranslations('review');
  const { attempts, solved, solution, prompt, response } = question;
  const result = solved ? (attempts.length === 1 ? 'firstTry' : 'secondTry') : 'notSolved';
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
        <p className={css({ fontWeight: 'bold', color: solved ? 'good' : 'retry' })}>{t(result)}</p>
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
        <details>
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

const ReviewPage = async ({ params }: PageProps<'/ronda/[round]/repaso'>) => {
  const round = await getRound((await params).round);
  if (round.finishedAt === null) {
    redirect(`/ronda/${round.id}`);
  }
  const t = await getTranslations();
  const { questions, skill, level, childId } = round;
  return (
    <Page
      title={t('review.title')}
      back={{ href: `/jugar/${childId}/historial`, label: t('history.title') }}
      actions={
        <StartRound child={childId} skill={skill} level={level}>
          {t('round.again')}
        </StartRound>
      }
    >
      <p>
        {t('review.summary', {
          skill: namesOf(round).skill,
          level,
          solved: questions.filter(({ solved }) => solved).length,
          total: questions.length,
        })}
      </p>
      <ol className={stack()}>
        {questions.map((question) => (
          <Reviewed key={question.id} question={question} />
        ))}
      </ol>
    </Page>
  );
};

export default ReviewPage;
