import type { Metadata } from 'next';

import { getTranslations } from 'next-intl/server';

import { Battle } from '@/battle/Battle';
import { getBattle } from '@/data';
import { namesOf } from '@/practice/names';

export const generateMetadata = async (): Promise<Metadata> => ({
  title: (await getTranslations('battle'))('title'),
});

const BattlePage = async ({ params }: PageProps<'/combate/[battle]'>) => {
  const battle = await getBattle((await params).battle);
  return <Battle key={battle.id} battle={battle} skill={namesOf(battle).skill} />;
};

export default BattlePage;
