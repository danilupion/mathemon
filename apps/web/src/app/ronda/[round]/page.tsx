import type { Metadata } from 'next';

import { redirect } from 'next/navigation';

import { getRound } from '@/data';
import { namesOf } from '@/practice/names';
import { Round } from '@/practice/Round';

export const generateMetadata = async ({
  params,
}: PageProps<'/ronda/[round]'>): Promise<Metadata> => ({
  title: namesOf(await getRound((await params).round)).skill,
});

const RoundPage = async ({ params }: PageProps<'/ronda/[round]'>) => {
  const round = await getRound((await params).round);
  if (round.finishedAt !== null) {
    redirect(`/ronda/${round.id}/repaso`);
  }
  return <Round key={round.id} round={round} names={namesOf(round)} />;
};

export default RoundPage;
