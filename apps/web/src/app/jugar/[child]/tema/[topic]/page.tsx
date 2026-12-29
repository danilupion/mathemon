import type { Metadata } from 'next';

import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';

import { getChild, getPokedex, getSkills } from '@/data';
import { caughtOf } from '@/pokedex/caught';
import { Later, SkillTile } from '@/practice/Tiles';
import { topicFor, type TopicToPlay } from '@/practice/topics';
import { Page } from '@/ui/Page';
import { tiles } from '@/ui/tiles';

type Props = PageProps<'/jugar/[child]/tema/[topic]'>;

const read = async (params: Props['params']) => {
  const { child: id, topic } = await params;
  const child = await getChild(id);
  const found: TopicToPlay | undefined = topicFor(
    topic,
    child.schoolYear,
    await getSkills(child.id),
  );
  if (!found) {
    notFound();
  }
  return { child, ...found };
};

export const generateMetadata = async ({ params }: Props): Promise<Metadata> => ({
  title: (await read(params)).topic.name,
});

/** A topic's skills. */
const TopicPage = async ({ params }: Props) => {
  const { child, topic, now, later } = await read(params);
  const t = await getTranslations('child');
  const caught = caughtOf(await getPokedex(child.id));
  const isLater = now.length === 0;
  const skills = (list: TopicToPlay['now']) => (
    <ul className={tiles}>
      {list.map((each) => (
        <SkillTile key={each.skill.id} {...each} child={child.id} caught={caught} />
      ))}
    </ul>
  );
  return (
    <Page
      title={topic.name}
      back={{ href: `/jugar/${child.id}`, label: child.nickname }}
      greeting={{ species: topic.mascot, text: t(isLater ? 'laterText' : 'chooseSkill') }}
    >
      {skills(isLater ? later : now)}
      {!isLater && later.length > 0 && <Later>{skills(later)}</Later>}
    </Page>
  );
};

export default TopicPage;
