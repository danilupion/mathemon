import { describe, expect, it } from 'vitest';

import type { Effort } from '../effort.js';
import type { Skill } from '../skills.js';
import type { MeetOptions } from './encounter.js';
import type { Region } from './regions.js';
import type { Species } from './species.js';

import { SKILLS } from '../catalogue/index.js';
import { leftToCatch, meetPokemon, meetRival, wildPokemon } from './encounter.js';
import { attacksOf } from './moves.js';
import { isFrom, journeyOf, REGIONS, speciesFrom } from './regions.js';
import { SPECIES, speciesOf } from './species.js';

const skills = [...SKILLS.values()];
const [kanto, johto] = REGIONS as [Region, Region, ...Region[]];
const NOTHING: ReadonlySet<number> = new Set();

const skillOf = (id: string): Skill => {
  const skill = SKILLS.get(id);
  if (!skill) {
    throw new Error(id);
  }
  return skill;
};

/** The first so many of a region, as if they had been caught. */
const some = (region: Region, count: number): number[] =>
  speciesFrom(region)
    .slice(0, count)
    .map(({ number }) => number);

const meetMany = (count: number, options: Omit<MeetOptions, 'seed'>): Species[] =>
  Array.from({ length: count }, (_, index) => meetPokemon({ ...options, seed: `seed-${index}` }));

/** Catches one Pokémon after another, as perfect rounds do. */
const catchSome = (count: number, effort: Effort, caught = new Set<number>()): number[] =>
  Array.from({ length: count }, (_, index) => {
    const skill = skills[index % skills.length] as Skill;
    const { number } = meetPokemon({ skill, effort, caught, seed: `seed-${index}` });
    caught.add(number);
    return number;
  });

const share = (met: readonly Species[], test: (species: Species) => boolean): number =>
  met.filter(test).length / met.length;

describe('the species', () => {
  it('are the nine generations, in order', () => {
    expect(SPECIES.map(({ number }) => number)).toEqual(
      Array.from({ length: 1025 }, (_, index) => index + 1),
    );
    expect(new Set(SPECIES.map(({ name }) => name)).size).toBe(1025);
    expect(speciesOf(26)).toEqual({
      number: 26,
      name: 'Raichu',
      types: ['electric'],
      evolvesFrom: 25,
      legendary: false,
    });
    expect(speciesOf(1026)).toBeUndefined();
  });

  it('evolve from one another, never in a circle', () => {
    for (const species of SPECIES) {
      const family = [species.number];
      for (
        let from = species.evolvesFrom;
        from !== undefined;
        from = speciesOf(from)?.evolvesFrom
      ) {
        expect(speciesOf(from), `${from}`).toBeDefined();
        family.push(from);
        expect(family.length, family.join(' < ')).toBeLessThanOrEqual(3);
      }
    }
  });
});

describe('the regions', () => {
  it('hold every Pokémon once', () => {
    expect(REGIONS.flatMap(speciesFrom)).toEqual(SPECIES);
  });

  it('have three starters each: of grass, fire and water, and the first of their families', () => {
    for (const region of REGIONS) {
      const starters = region.starters.map((number) => speciesOf(number));
      expect(starters.map((species) => species?.types[0])).toEqual(['grass', 'fire', 'water']);
      expect(starters.every((species) => species?.evolvesFrom === undefined)).toBe(true);
      expect(region.starters.every((number) => isFrom(region, number))).toBe(true);
    }
  });
});

describe('the journey', () => {
  it('starts in Kanto, and goes on once a third of a region is caught', () => {
    expect(journeyOf(NOTHING)).toEqual({
      open: [kanto],
      here: kanto,
      next: { region: johto, left: 51 },
    });
    expect(journeyOf(new Set(some(kanto, 50))).next?.left).toBe(1);
    expect(journeyOf(new Set(some(kanto, 51)))).toMatchObject({
      open: [kanto, johto],
      here: johto,
      next: { left: 34 },
    });
  });

  it('goes one region at a time, whatever was caught further on', () => {
    expect(journeyOf(new Set(some(johto, 100))).open).toEqual([kanto]);
    expect(journeyOf(new Set([...some(johto, 100), ...some(kanto, 51)])).here.id).toBe('hoenn');
  });

  it('ends in the last one', () => {
    const { here, next } = journeyOf(new Set(SPECIES.map(({ number }) => number)));
    expect(here).toEqual(REGIONS.at(-1));
    expect(next).toBeUndefined();
  });
});

describe('the wild ones', () => {
  it('come family by family, in order', () => {
    const numbers = (caught: readonly number[], regions: readonly Region[] = [kanto]) =>
      wildPokemon(regions, new Set(caught)).map(({ number }) => number);
    expect(numbers([])).toEqual(expect.arrayContaining([4, 133]));
    expect(numbers([])).not.toContain(5);
    expect(numbers([4])).toContain(5);
    expect(numbers([4])).not.toContain(6);
    expect(numbers([4, 5])).toContain(6);
    // Pichu is Johto's: Pikachu waits for it only where it can be met.
    expect(numbers([])).toContain(25);
    expect(numbers([], [kanto, johto])).not.toContain(25);
    expect(numbers([172], [kanto, johto])).toContain(25);
  });

  it('include legendary ones once half of their region is caught', () => {
    const legendary = (caught: readonly number[]) =>
      wildPokemon([kanto], new Set(caught)).filter((species) => species.legendary).length;
    expect(legendary(some(kanto, 75))).toBe(0);
    expect(legendary(some(kanto, 76))).toBe(5);
  });
});

describe('the homes', () => {
  it('are of the type of the Pokémon that stands for the skill', () => {
    for (const skill of skills) {
      expect(speciesOf(skill.mascot)?.types[0], skill.id).toBe(skill.pokemon[0]);
      expect(new Set(skill.pokemon).size, skill.id).toBe(2);
    }
  });

  it('leave no type without one, and have some to catch in every region', () => {
    expect(new Set(skills.flatMap(({ pokemon }) => pokemon))).toEqual(
      new Set(SPECIES.flatMap(({ types }) => types)),
    );
    for (const { id, pokemon } of skills) {
      for (const region of REGIONS) {
        const here = speciesFrom(region).filter(({ types }) =>
          types.some((type) => pokemon.includes(type)),
        );
        expect(here.length, `${id} in ${region.name}`).toBeGreaterThanOrEqual(5);
      }
    }
  });

  it('say how many are left in the regions open', () => {
    const skill = skillOf('division');
    const inKanto = leftToCatch(skill, NOTHING);
    expect(inKanto).toBe(
      speciesFrom(kanto).filter(({ types }) =>
        types.some((type) => type === 'electric' || type === 'steel'),
      ).length,
    );
    expect(leftToCatch(skill, new Set([25]))).toBe(inKanto - 1);
    expect(leftToCatch(skill, new Set([1]))).toBe(inKanto);
  });
});

describe('a round', () => {
  it('leads to a new Pokémon while its skill has one left, and never leaves one out', () => {
    const caught = new Set<number>();
    const skill = skillOf('addition');
    // The first twenty of a skill are all new; going from one skill to another, everyone turns up in the end.
    for (let index = 0; index < 20; index += 1) {
      caught.add(meetPokemon({ skill, effort: 'own', caught, seed: `first-${index}` }).number);
    }
    expect(caught.size).toBe(20);
    catchSome(4000, 'own', caught);
    expect(caught.size).toBe(SPECIES.length);
  });

  it('brings few new ones once the child has all of its skill', () => {
    const skill = skillOf('shaded-part');
    const home = speciesFrom(kanto).filter(({ types }) =>
      types.some((type) => skill.pokemon.includes(type)),
    );
    const caught = new Set(home.map(({ number }) => number));
    expect(leftToCatch(skill, caught)).toBe(0);
    const met = meetMany(400, { skill, effort: 'own', caught });
    const fresh = share(met, ({ number }) => !caught.has(number));
    expect(fresh).toBeGreaterThan(0.15);
    expect(fresh).toBeLessThan(0.35);
  });

  it('travels the regions in order', () => {
    const caught = catchSome(200, 'own');
    const arrival = (region: Region) => caught.findIndex((number) => isFrom(region, number));
    expect(arrival(johto)).toBeGreaterThanOrEqual(51);
    expect(arrival(johto)).toBeLessThan(arrival(REGIONS[2] as Region));
  });

  it('leads where the types of its skill live, but for those passing by', () => {
    for (const skill of skills) {
      const met = meetMany(300, { skill, effort: 'own', caught: NOTHING });
      const atHome = share(met, ({ types }) => types.some((type) => skill.pokemon.includes(type)));
      expect(atHome, skill.id).toBeGreaterThan(0.7);
      expect(atHome, skill.id).toBeLessThan(0.95);
    }
  });

  it('comes from the region where the child is three times out of four', () => {
    const met = meetMany(1000, {
      skill: skillOf('addition'),
      effort: 'own',
      caught: new Set(some(kanto, 51)),
    });
    const here = share(met, ({ number }) => isFrom(johto, number));
    expect(here).toBeGreaterThan(0.7);
    expect(here).toBeLessThan(0.8);
  });

  it('only brings known ones when it is easy, whatever the skill and the region', () => {
    for (const caught of [new Set([1]), new Set([25, 26]), new Set([...some(kanto, 51), 152])]) {
      for (const skill of skills) {
        const met = meetMany(50, { skill, effort: 'easy', caught });
        expect(met.every(({ number }) => caught.has(number))).toBe(true);
      }
    }
  });

  it('brings evolved ones more often when it is hard', () => {
    const skill = skillOf('addition');
    const caught = new Set([1, 4, 10, 13]);
    const evolved = (effort: Effort) =>
      share(meetMany(1000, { skill, effort, caught }), (each) => each.evolvesFrom !== undefined);
    expect(evolved('hard')).toBeGreaterThan(1.5 * evolved('own'));
  });

  it('is always the same for a seed', () => {
    const meet = () =>
      meetPokemon({ skill: skillOf('division'), effort: 'own', caught: NOTHING, seed: 'a' });
    expect(meet()).toEqual(meet());
  });
});

describe('the rival of a battle', () => {
  const rivals = (id: string, caught: ReadonlySet<number>, effort: Effort = 'own') =>
    Array.from({ length: 400 }, (_, index) =>
      meetRival({ skill: skillOf(id), effort, caught, seed: `rival ${index}` }),
    );

  it('is a common one, from the regions that are open', () => {
    for (const { number, evolvesFrom, legendary } of rivals('addition', NOTHING)) {
      expect({ evolvesFrom, legendary }).toEqual({ evolvesFrom: undefined, legendary: false });
      expect(isFrom(kanto, number)).toBe(true);
    }
    const farther = rivals('addition', new Set(some(kanto, 51)));
    expect(farther.some(({ number }) => isFrom(johto, number))).toBe(true);
    expect(farther.some(({ number }) => isFrom(kanto, number))).toBe(true);
  });

  it('mostly lives where the skill does', () => {
    const [first, second] = skillOf('addition').pokemon;
    const met = rivals('addition', NOTHING);
    const atHome = met.filter(({ types }) => types.includes(first) || types.includes(second));
    expect(atHome.length / met.length).toBeGreaterThan(0.7);
    expect(atHome.length).toBeLessThan(met.length);
  });

  it('is more often one they do not have, but not always', () => {
    const common = speciesFrom(kanto).filter(
      ({ evolvesFrom, legendary }) => evolvesFrom === undefined && !legendary,
    );
    // The ones battles can give: well under what the round with everything right does.
    expect(common).toHaveLength(63);
    const caught = new Set(common.slice(0, 31).map(({ number }) => number));
    const fresh = rivals('addition', caught).filter(({ number }) => !caught.has(number)).length;
    expect(fresh / 400).toBeGreaterThan(0.5);
    expect(fresh / 400).toBeLessThan(0.95);
  });

  it('is there for every skill, wherever the child is', () => {
    const everything = new Set(SPECIES.map(({ number }) => number));
    for (const skill of skills) {
      for (const caught of [NOTHING, everything]) {
        for (const effort of ['own', 'easy'] as const) {
          expect(meetRival({ skill, effort, caught, seed: 'r' }).legendary).toBe(false);
        }
      }
    }
  });

  it('is one they have when it is easy, also where they have none yet', () => {
    for (const caught of [new Set([1]), new Set(some(kanto, 51))]) {
      const met = rivals('times-tables', caught, 'easy');
      expect(met.every(({ number }) => caught.has(number))).toBe(true);
    }
  });
});

describe('the attacks', () => {
  it('are two for each Pokémon, by its main type', () => {
    expect(SPECIES.every((species) => new Set(Object.values(attacksOf(species))).size === 2)).toBe(
      true,
    );
  });
});
