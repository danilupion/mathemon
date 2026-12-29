import type { Metadata } from 'next';

import { getTranslations } from 'next-intl/server';
import { redirect } from 'next/navigation';

import { getRound } from '@/data';
import { namesOf } from '@/practice/names';
import { Reviewed } from '@/practice/Reviewed';
import { StartRound } from '@/practice/StartRound';
import { Page } from '@/ui/Page';
import { stack } from '@/ui/styles';

export const generateMetadata = async (): Promise<Metadata> => ({
  title: (await getTranslations('review'))('title'),
});

const ReviewPage = async ({ params }: PageProps<'/ronda/[round]/repaso'>) => {
  const round = await getRound((await params).round);
  if (round.finishedAt === null) {
    redirect(`/ronda/${round.id}`);
  }
  const t = await getTranslations();
  const { questions, skill, level, childId, tries } = round;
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
          <Reviewed key={question.id} question={question} tries={tries} />
        ))}
      </ol>
    </Page>
  );
};

export default ReviewPage;
