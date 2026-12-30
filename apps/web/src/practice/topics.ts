import type { SkillStateView } from '@mathemon/domain/views';

import { CATALOGUE } from '@mathemon/domain/catalogue/index';
import { type Skill, startingLevel, type Topic } from '@mathemon/domain/skills';

export interface SkillToPlay {
  readonly skill: Skill;
  /** Where the child is. */
  readonly level: number;
  /** It's been long since they last practised it. */
  readonly due: boolean;
  /** The levels that have nothing new to give them. */
  readonly mastered: readonly number[];
}

export interface TopicToPlay {
  readonly topic: Topic;
  /** What's for that year or an earlier one, and what comes in later ones. */
  readonly now: readonly SkillToPlay[];
  readonly later: readonly SkillToPlay[];
}

export type SkillStates = ReadonlyMap<string, SkillStateView>;

const NONE: SkillStates = new Map();

const split = (topic: Topic, year: number, states: SkillStates): TopicToPlay => {
  const skills = topic.skills
    .filter(({ id }) => states.get(id)?.choice !== 'hidden')
    .map((skill) => {
      const start = startingLevel(skill, year);
      const state = states.get(skill.id);
      return {
        isLater: start === undefined,
        play: {
          skill,
          level: state?.level ?? start ?? 1,
          due: state?.due ?? false,
          mastered: state?.mastered ?? [],
        },
      };
    });
  return {
    topic,
    now: skills.filter(({ isLater }) => !isLater).map(({ play }) => play),
    later: skills.filter(({ isLater }) => isLater).map(({ play }) => play),
  };
};

/**
 * Every topic for a child in that school year, the one with most of that year first, without what their family has put
 * out of sight.
 */
export const topicsFor = (year: number, states: SkillStates = NONE): TopicToPlay[] => {
  const ofThisYear = ({ skills }: Topic): number =>
    skills.flatMap(({ levels }) => levels).filter((level) => level.year === year).length;
  return CATALOGUE.flatMap(({ topics }) => topics)
    .toSorted((a, b) => ofThisYear(b) - ofThisYear(a))
    .map((topic) => split(topic, year, states))
    .filter(({ now, later }) => now.length + later.length > 0);
};

export const topicFor = (
  id: string,
  year: number,
  states: SkillStates = NONE,
): TopicToPlay | undefined => topicsFor(year, states).find(({ topic }) => topic.id === id);

/** What their family wants first, whatever its topic or year. */
export const pinnedFor = (year: number, states: SkillStates): SkillToPlay[] =>
  topicsFor(year, states)
    .flatMap(({ now, later }) => [...now, ...later])
    .filter(({ skill }) => states.get(skill.id)?.choice === 'pinned');
