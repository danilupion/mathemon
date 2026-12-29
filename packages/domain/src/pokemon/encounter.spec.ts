import { describe, expect, it } from 'vitest';

import type { Skill } from '../skills.js';

import { SKILLS } from '../catalogue/index.js';
import { FIRST_YEAR, LAST_YEAR } from '../skills.js';
import { meetPokemon, wildPokemon } from './encounter.js';
import { REACHED } from './reached.js';
import { isFrom, REGIONS, regionsUpTo, speciesFrom } from './regions.js';
import { SPECIES, speciesOf } from './species.js';

const skills = [...SKILLS.values()];
const [kanto] = REGIONS;
const NOTHING: ReadonlySet<number> = new Set();

const inYear = (year: number) =>
  skills.flatMap((skill) =>
    skill.levels.flatMap((level, index) =>
      level.year === year ? [{ skill, level: index + 1 }] : [],
    ),
  );

const levelsOfYear = (...years: number[]): Skill => {
  const [skill] = skills;
  const [level] = skill?.levels ?? [];
  if (!skill || !level) {
    throw new Error('No skills');
  }
  return { ...skill, levels: years.map((year) => ({ ...level, year })) };
};

/** Catches one Pokémon after another, as perfect rounds do. */
const catchSome = (
  count: number,
  practise: (index: number) => { skill: Skill; level: number },
  caught = new Set<number>(),
): number[] =>
  Array.from({ length: count }, (_, index) => {
    const { number } = meetPokemon({ ...practise(index), caught, seed: `seed-${index}` });
    caught.add(number);
    return number;
  });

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
  it('hold every Pokémon once, and follow the school years', () => {
    expect(REGIONS.flatMap(speciesFrom)).toEqual(SPECIES);
    expect(REGIONS.map(({ year }) => year)).toEqual(REGIONS.map((_, index) => FIRST_YEAR + index));
  });

  it('are reached one more with each school year', () => {
    expect(regionsUpTo(1)).toEqual([kanto]);
    expect(regionsUpTo(6).at(-1)?.id).toBe('kalos');
    expect(regionsUpTo(LAST_YEAR)).toEqual(REGIONS);
  });
});

it('leads to the regions of primary school for now', () => {
  expect(REACHED.map(({ id }) => id)).toEqual([
    'kanto',
    'johto',
    'hoenn',
    'sinnoh',
    'teselia',
    'kalos',
  ]);
});

describe('the wild ones', () => {
  it('come family by family, in order', () => {
    const numbers = (caught: readonly number[], year = 1) =>
      wildPokemon(regionsUpTo(year), new Set(caught)).map(({ number }) => number);
    expect(numbers([])).toEqual(expect.arrayContaining([4, 133]));
    expect(numbers([])).not.toContain(5);
    expect(numbers([4])).toContain(5);
    expect(numbers([4])).not.toContain(6);
    expect(numbers([4, 5])).toContain(6);
    // Pichu is Johto's: Pikachu waits for it only where it can be met.
    expect(numbers([])).toContain(25);
    expect(numbers([], 2)).not.toContain(25);
    expect(numbers([172], 2)).toContain(25);
  });

  it('include legendary ones once half of their region is caught', () => {
    const legendary = (caught: ReadonlySet<number>) =>
      wildPokemon([kanto], caught).filter((species) => species.legendary).length;
    const half = speciesFrom(kanto)
      .slice(0, 76)
      .map(({ number }) => number);
    expect(legendary(new Set(half.slice(1)))).toBe(0);
    expect(legendary(new Set(half))).toBe(5);
  });
});

describe('a round', () => {
  it('leads to a new Pokémon while there is one left, and then to a known one', () => {
    const first = catchSome(152, (index) => {
      const levels = inYear(1);
      return levels[index % levels.length] as (typeof levels)[number];
    });
    expect(new Set(first.slice(0, 151)).size).toBe(151);
    expect(first.every((number) => isFrom(kanto, number))).toBe(true);
  });

  it('starts with the types of its skill', () => {
    for (const skill of skills) {
      for (const [index, { name }] of skill.levels.entries()) {
        const met = meetPokemon({ skill, level: index + 1, caught: NOTHING, seed: name });
        expect(skill.pokemon, `${skill.id} ${index + 1}`).toContain(met.types[0]);
      }
    }
  });

  it('comes from the region of its school year half of the time', () => {
    const skill = levelsOfYear(6);
    const met = Array.from({ length: 1000 }, (_, index) =>
      meetPokemon({ skill, level: 1, caught: NOTHING, seed: `seed-${index}` }),
    );
    const kalos = met.filter(({ number }) => number >= 650).length / met.length;
    expect(kalos).toBeGreaterThan(0.45);
    expect(kalos).toBeLessThan(0.55);
    expect(met.some(({ number }) => isFrom(kanto, number))).toBe(true);
  });

  it('brings evolved ones more often at the harder levels of a skill', () => {
    const skill = levelsOfYear(1, 1, 1);
    const caught = new Set([1, 4, 10, 13]);
    const evolved = (level: number) =>
      Array.from({ length: 1000 }, (_, index) =>
        meetPokemon({ skill, level, caught, seed: `seed-${index}` }),
      ).filter(({ evolvesFrom }) => evolvesFrom !== undefined).length;
    expect(evolved(3)).toBeGreaterThan(1.5 * evolved(1));
  });

  it('is always the same for a seed', () => {
    const skill = levelsOfYear(3);
    const meet = () => meetPokemon({ skill, level: 1, caught: NOTHING, seed: 'a' });
    expect(meet()).toEqual(meet());
  });
});
