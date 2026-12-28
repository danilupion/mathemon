import type { Skill } from '../skills.js';

import { seededRng } from '../random.js';
import { SPECIES, type Species } from './species.js';

/**
 * The Pokémon that can turn up after a round: those whose main type goes with the skill. Evolved ones wait for its
 * harder levels, and legendary ones for its last.
 */
export const wildPokemon = (skill: Skill, level: number): Species[] => {
  const count = skill.levels.length;
  // Of the skill's three thirds, the one this level is in.
  const reach = Math.min(2, Math.floor((3 * (level - 1)) / Math.max(count - 1, 1)));
  return SPECIES.filter(
    ({ types, stage, legendary }) =>
      skill.pokemon.includes(types[0]) && (legendary ? level === count : stage <= reach),
  );
};

/** How much likelier each Pokémon the child doesn't have yet is than one they do. */
const NEW_WEIGHT = 4;

export interface MeetOptions {
  readonly skill: Skill;
  readonly level: number;
  /** The numbers of those the child has caught. */
  readonly caught: ReadonlySet<number>;
  readonly seed: string;
}

/** Which one turns up. */
export const meetPokemon = ({ skill, level, caught, seed }: MeetOptions): Species => {
  const candidates = wildPokemon(skill, level);
  return seededRng(seed).pick(
    candidates.flatMap((species) =>
      Array.from({ length: caught.has(species.number) ? 1 : NEW_WEIGHT }, () => species),
    ),
  );
};
