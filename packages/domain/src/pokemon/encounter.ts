import type { Skill } from '../skills.js';

import { type Rng, seededRng } from '../random.js';
import { isFrom, type Region, regionsUpTo, speciesFrom } from './regions.js';
import { SPECIES, type Species } from './species.js';

/** The part of a region to have caught before its legendary ones turn up. */
const LEGENDARY_AFTER = 0.5;

/**
 * The Pokémon that can turn up in some regions for a child who has `caught` these: a family always comes in order, so
 * an evolved one waits for the one before it. A baby that came in a later generation (Pichu) keeps nobody waiting until
 * its region is reached. Legendary ones wait for half of their region.
 */
export const wildPokemon = (regions: readonly Region[], caught: ReadonlySet<number>): Species[] => {
  const legendaryIn = new Set(
    regions.filter((region) => {
      const own = speciesFrom(region);
      const have = own.filter(({ number }) => caught.has(number)).length;
      return have >= own.length * LEGENDARY_AFTER;
    }),
  );
  return SPECIES.filter(({ number, evolvesFrom, legendary }) => {
    const region = regions.find((candidate) => isFrom(candidate, number));
    if (region === undefined || (legendary && !legendaryIn.has(region))) {
      return false;
    }
    const waits =
      evolvesFrom !== undefined && regions.some((candidate) => isFrom(candidate, evolvesFrom));
    return !waits || caught.has(evolvesFrom);
  });
};

export interface MeetOptions {
  readonly skill: Skill;
  /** Counted from 1. */
  readonly level: number;
  /** The numbers of those the child has caught. */
  readonly caught: ReadonlySet<number>;
  readonly seed: string;
}

/** How much likelier an evolved one is than a family's first, in each third of a skill's levels. */
const EVOLVED_WEIGHTS = [1, 2, 3] as const;

const pickOne = (candidates: readonly Species[], evolvedWeight: number, rng: Rng): Species =>
  rng.pick(
    candidates.flatMap((species) =>
      Array.from({ length: species.evolvesFrom === undefined ? 1 : evolvedWeight }, () => species),
    ),
  );

/**
 * Which one turns up after a round. Half of the time it comes from the region of the level's school year, and otherwise
 * from an earlier one, so harder exercises go further and never lose what easier ones give. One the child doesn't have
 * comes before any they do, and among those, the skill's own types come first.
 */
export const meetPokemon = ({ skill, level, caught, seed }: MeetOptions): Species => {
  const year = skill.levels[level - 1]?.year;
  if (year === undefined) {
    throw new RangeError(`${skill.id} has no level ${level}`);
  }
  const rng = seededRng(seed);
  const regions = regionsUpTo(year);
  const own = regions.at(-1);
  const wild = wildPokemon(regions, caught);
  const ownFirst = rng.int(0, 1) === 0;
  const inTurn = (species: readonly Species[]): (readonly Species[])[] => {
    const here = species.filter(({ number }) => own !== undefined && isFrom(own, number));
    const before = species.filter((candidate) => !here.includes(candidate));
    return ownFirst ? [here, before] : [before, here];
  };
  const isTyped = ({ types }: Species): boolean => skill.pokemon.includes(types[0]);
  const fresh = wild.filter(({ number }) => !caught.has(number));
  const candidates = [
    ...inTurn(fresh.filter(isTyped)),
    ...inTurn(fresh),
    ...inTurn(wild.filter(isTyped)),
    wild,
  ].find((group) => group.length > 0);

  const third = Math.min(2, Math.floor((3 * (level - 1)) / Math.max(skill.levels.length - 1, 1)));
  return pickOne(candidates ?? [], EVOLVED_WEIGHTS[third] ?? 1, rng);
};
