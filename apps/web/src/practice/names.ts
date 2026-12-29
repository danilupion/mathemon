import { SKILLS } from '@mathemon/domain/catalogue/index';

import type { RoundNames } from './Round';

/** What a round's skill and level are called. A skill no longer in the catalogue goes by its id. */
export const namesOf = ({ skill: id, level }: { skill: string; level: number }): RoundNames => {
  const skill = SKILLS.get(id);
  return {
    skill: skill?.name ?? id,
    level: skill?.levels[level - 1]?.name ?? '',
    mascot: skill?.mascot,
    nextLevel: skill && level < skill.levels.length ? level + 1 : undefined,
  };
};
