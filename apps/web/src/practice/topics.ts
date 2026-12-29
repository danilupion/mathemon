import { CATALOGUE } from '@mathemon/domain/catalogue/index';
import { type Skill, startingLevel, type Topic } from '@mathemon/domain/skills';

export interface SkillToPlay {
  readonly skill: Skill;
  /** Where a child of that year starts. */
  readonly level: number;
}

export interface TopicToPlay {
  readonly topic: Topic;
  /** What's for that year or an earlier one, and what comes in later ones. */
  readonly now: readonly SkillToPlay[];
  readonly later: readonly SkillToPlay[];
}

const split = (topic: Topic, year: number): TopicToPlay => {
  const skills = topic.skills.map((skill) => ({ skill, level: startingLevel(skill, year) }));
  return {
    topic,
    now: skills.flatMap(({ skill, level }) => (level === undefined ? [] : [{ skill, level }])),
    later: skills.flatMap(({ skill, level }) => (level === undefined ? [{ skill, level: 1 }] : [])),
  };
};

/** Every topic for a child in that school year, the one with most of that year first. */
export const topicsFor = (year: number): TopicToPlay[] => {
  const ofThisYear = ({ skills }: Topic): number =>
    skills.flatMap(({ levels }) => levels).filter((level) => level.year === year).length;
  return CATALOGUE.flatMap(({ topics }) => topics)
    .toSorted((a, b) => ofThisYear(b) - ofThisYear(a))
    .map((topic) => split(topic, year));
};

export const topicFor = (id: string, year: number): TopicToPlay | undefined =>
  topicsFor(year).find(({ topic }) => topic.id === id);
