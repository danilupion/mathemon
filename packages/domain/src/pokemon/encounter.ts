import type { Skill } from '../skills.js';
import type { PokemonType } from './species-rows.js';

import { type Rng, seededRng } from '../random.js';
import { caughtFrom, isFrom, journeyOf, type Region, speciesFrom } from './regions.js';
import { SPECIES, type Species } from './species.js';

/** The part of a region to have caught before its legendary ones turn up. */
const LEGENDARY_AFTER = 0.5;

/** The part of the encounters that are where the child is, and not in a region they've been through. */
const HERE = 0.75;

/** The part of the encounters that are with one passing by, of any type. */
const VISITORS = 0.25;

/**
 * The Pokémon that can turn up in some regions for a child who has `caught` these: a family always comes in order, so
 * an evolved one waits for the one before it. A baby that came in a later generation (Pichu) keeps nobody waiting until
 * its region is open. Legendary ones wait for half of their region.
 */
export const wildPokemon = (regions: readonly Region[], caught: ReadonlySet<number>): Species[] => {
  const legendaryIn = new Set(
    regions.filter(
      (region) => caughtFrom(region, caught) >= speciesFrom(region).length * LEGENDARY_AFTER,
    ),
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

const isOfType = ({ types }: Species, wanted: readonly PokemonType[]): boolean =>
  types.some((type) => wanted.includes(type));

/** How many a child has yet to catch where a skill's Pokémon live, in the regions open to them. */
export const leftToCatch = (skill: Skill, caught: ReadonlySet<number>): number =>
  journeyOf(caught)
    .open.flatMap(speciesFrom)
    .filter((species) => isOfType(species, skill.pokemon) && !caught.has(species.number)).length;

/** How hard a level is for a child: never for everyone. */
export type Effort = 'easy' | 'own' | 'hard';

/** The perfect rounds after which a level below the child's own has nothing new to teach. */
const MASTERED = 3;

/**
 * Above the level the child is at, or beyond their school year, it's hard. Below it, it's easy, but only once they've
 * shown it is: whoever needs it goes just as far with it.
 */
export const effortOf = ({
  skill,
  level,
  own,
  schoolYear,
  perfect,
}: {
  skill: Skill;
  level: number;
  /** The one they're at. */
  own: number;
  schoolYear: number;
  /** Their rounds with every answer right at this level of the skill, or a higher one. */
  perfect: number;
}): Effort => {
  const year = skill.levels[level - 1]?.year ?? schoolYear;
  if (level > own || year > schoolYear) {
    return 'hard';
  }
  return level < own && perfect >= MASTERED ? 'easy' : 'own';
};

export interface MeetOptions {
  readonly skill: Skill;
  readonly effort: Effort;
  /** The numbers of those the child has caught. */
  readonly caught: ReadonlySet<number>;
  readonly seed: string;
}

/** How much likelier an evolved one is than a family's first. */
const EVOLVED_WEIGHTS: Readonly<Record<Effort, number>> = { easy: 1, own: 1, hard: 3 };

const pickOne = (candidates: readonly Species[], evolvedWeight: number, rng: Rng): Species =>
  rng.pick(
    candidates.flatMap((species) =>
      Array.from({ length: species.evolvesFrom === undefined ? 1 : evolvedWeight }, () => species),
    ),
  );

/**
 * Which one turns up after a round. Most live where the skill's types do, in the region where the child is; some come
 * from regions they've been through, and some are of any type, just passing by. One they don't have comes before any
 * they do. What's easy for them only leads back to earlier regions, and never opens a new one.
 */
export const meetPokemon = ({ skill, effort, caught, seed }: MeetOptions): Species => {
  const rng = seededRng(seed);
  const { open, here, next } = journeyOf(caught);
  const isHere = ({ number }: Species): boolean => isFrom(here, number);
  const wild = wildPokemon(open, caught);
  const isNewAllowed = (species: Species): boolean =>
    effort !== 'easy' || !isHere(species) || (open.length === 1 && next?.left !== 1);
  const fresh = wild.filter((species) => !caught.has(species.number) && isNewAllowed(species));

  const isHereFirst = rng.int(1, 100) <= 100 * HERE;
  const isVisitor = rng.int(1, 100) <= 100 * VISITORS;
  const inTurn = (species: readonly Species[]): (readonly Species[])[] => {
    const parts = [species.filter(isHere), species.filter((each) => !isHere(each))];
    return isHereFirst ? parts : parts.toReversed();
  };
  const atHome = (species: readonly Species[]): Species[] =>
    species.filter((each) => isOfType(each, skill.pokemon));

  const known = wild.filter(({ number }) => caught.has(number));
  const candidates = [
    ...(isVisitor ? [] : inTurn(atHome(fresh))),
    ...inTurn(fresh),
    ...inTurn(atHome(known)),
    known,
  ].find((group) => group.length > 0);
  return pickOne(candidates ?? wild, EVOLVED_WEIGHTS[effort], rng);
};

/** How much likelier one they don't have yet is to turn up in a battle. */
const NEW_WEIGHT = 3;

/**
 * The wild one of a battle: always a common one, the first of its family and never legendary, which take a round with
 * everything right. Like after a round, most live where the skill's types do and in the region where the child is.
 */
export const meetRival = ({ skill, caught, seed }: Omit<MeetOptions, 'effort'>): Species => {
  const rng = seededRng(seed);
  const { open, here } = journeyOf(caught);
  const common = SPECIES.filter(
    (species) =>
      species.evolvesFrom === undefined &&
      !species.legendary &&
      open.some((region) => isFrom(region, species.number)),
  );
  const isHereFirst = rng.int(1, 100) <= 100 * HERE;
  const isVisitor = rng.int(1, 100) <= 100 * VISITORS;
  const near = common.filter(({ number }) => !isHereFirst || isFrom(here, number));
  const atHome = near.filter((species) => isOfType(species, skill.pokemon));
  return rng.pick(
    (isVisitor || atHome.length === 0 ? near : atHome).flatMap((species) =>
      Array.from({ length: caught.has(species.number) ? 1 : NEW_WEIGHT }, () => species),
    ),
  );
};
