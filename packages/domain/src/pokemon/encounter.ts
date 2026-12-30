import type { Effort } from '../effort.js';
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
 * they do; but once they have all of the skill's own, only those passing by are new, and what's easy for them only brings
 * those they have.
 */
export const meetPokemon = ({ skill, effort, caught, seed }: MeetOptions): Species => {
  const rng = seededRng(seed);
  const { open, here } = journeyOf(caught);
  const isHere = ({ number }: Species): boolean => isFrom(here, number);
  const wild = wildPokemon(open, caught);
  const known = SPECIES.filter(({ number }) => caught.has(number));
  const fresh =
    effort === 'easy' && known.length > 0 ? [] : wild.filter(({ number }) => !caught.has(number));

  const isHereFirst = rng.int(1, 100) <= 100 * HERE;
  const isVisitor = rng.int(1, 100) <= 100 * VISITORS;
  const inTurn = (species: readonly Species[]): (readonly Species[])[] => {
    const parts = [species.filter(isHere), species.filter((each) => !isHere(each))];
    return isHereFirst ? parts : parts.toReversed();
  };
  const atHome = (species: readonly Species[]): Species[] =>
    species.filter((each) => isOfType(each, skill.pokemon));

  const candidates = [
    ...inTurn(isVisitor ? fresh : atHome(fresh)),
    ...inTurn(atHome(known)),
    known,
  ].find((group) => group.length > 0);
  return pickOne(candidates ?? wild, EVOLVED_WEIGHTS[effort], rng);
};

/** How much likelier one they don't have yet is to turn up in a battle. */
const NEW_WEIGHT = 3;

/**
 * The wild one of a battle: always a common one, the first of its family and never legendary, which take a round with
 * everything right. Like after a round, most live where the skill's types do and in the region where the child is, and
 * what's easy only brings those they have.
 */
export const meetRival = ({ skill, effort, caught, seed }: MeetOptions): Species => {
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
  const known = common.filter(({ number }) => caught.has(number));
  const allowed = effort === 'easy' && known.length > 0 ? known : common;
  const nearest = allowed.filter(({ number }) => isFrom(here, number));
  const near = isHereFirst && nearest.length > 0 ? nearest : allowed;
  const atHome = near.filter((species) => isOfType(species, skill.pokemon));
  return rng.pick(
    (isVisitor || atHome.length === 0 ? near : atHome).flatMap((species) =>
      Array.from({ length: caught.has(species.number) ? 1 : NEW_WEIGHT }, () => species),
    ),
  );
};
