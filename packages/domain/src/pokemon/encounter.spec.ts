import { describe, expect, it } from 'vitest';

import { SKILLS } from '../catalogue/index.js';
import { meetPokemon, wildPokemon } from './encounter.js';
import { SPECIES, speciesOf } from './species.js';

const skills = [...SKILLS.values()];

describe('the species', () => {
  it('are the first 151, in order', () => {
    expect(SPECIES.map(({ number }) => number)).toEqual(
      Array.from({ length: 151 }, (_, index) => index + 1),
    );
    expect(new Set(SPECIES.map(({ name }) => name)).size).toBe(151);
    expect(speciesOf(25)).toEqual({
      number: 25,
      name: 'Pikachu',
      types: ['electric'],
      stage: 0,
      legendary: false,
    });
    expect(speciesOf(152)).toBeUndefined();
  });
});

describe('a round', () => {
  it('has Pokémon to meet at every level of every skill', () => {
    for (const skill of skills) {
      for (const level of skill.levels.keys()) {
        expect(wildPokemon(skill, level + 1).length, `${skill.id} ${level + 1}`).toBeGreaterThan(4);
      }
    }
  });

  it('can lead to every Pokémon, in one skill or another', () => {
    const reachable = new Set(
      skills
        .flatMap((skill) => wildPokemon(skill, skill.levels.length))
        .map(({ number }) => number),
    );
    expect(SPECIES.filter(({ number }) => !reachable.has(number))).toEqual([]);
  });

  it('keeps evolved and legendary ones for harder levels', () => {
    for (const skill of skills) {
      expect(wildPokemon(skill, 1).every(({ stage, legendary }) => stage === 0 && !legendary)).toBe(
        true,
      );
    }
  });

  it('always meets the same one for a seed, and more often one not caught yet', () => {
    const skill = skills[0];
    if (!skill) {
      throw new Error('No skills');
    }
    const all = wildPokemon(skill, 1);
    const missing = all[0]?.number ?? 0;
    const caught = new Set(all.map(({ number }) => number).filter((number) => number !== missing));
    const meet = (seed: string) => meetPokemon({ skill, level: 1, caught, seed }).number;
    expect(meet('a')).toBe(meet('a'));
    const met = Array.from({ length: 2000 }, (_, index) => meet(`seed-${index}`));
    const share = met.filter((number) => number === missing).length / met.length;
    const fair = 1 / all.length;
    expect(share).toBeGreaterThan(2 * fair);
    expect(new Set(met).size).toBe(all.length);
  });
});
