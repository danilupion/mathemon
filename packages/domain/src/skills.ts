import type { ConfiguredExercise } from './exercise.js';
import type { PokemonType } from './pokemon/species-rows.js';

/**
 * School years, counted from the first year of primary: 1 to 6 are primary, 7 to 10 are secondary (ESO). A year only
 * says where a child starts: every level stays open to everyone.
 */
export const FIRST_YEAR = 1;
export const LAST_YEAR = 10;

export const yearName = (year: number): string =>
  year <= 6 ? `${year}.º de Primaria` : `${year - 6}.º de ESO`;

/** What a family can say of a skill for a child: to the front, or out of sight. */
export const SKILL_CHOICES = ['pinned', 'hidden'] as const;
export type SkillChoice = (typeof SKILL_CHOICES)[number];

/** One step of a skill. Levels go from easier to harder, and years never go down along them. */
export interface Level {
  readonly name: string;
  /** The school year it belongs to. */
  readonly year: number;
  /** What it asks, each as likely as the others. */
  readonly exercises: readonly ConfiguredExercise[];
}

export interface Skill {
  /** Kept in every child's history: never changed or reused. */
  readonly id: string;
  readonly name: string;
  /** Skills to have started first. */
  readonly requires: readonly string[];
  /** The two types of Pokémon its rounds lead to, mostly. Skills may share them. */
  readonly pokemon: readonly [PokemonType, PokemonType];
  /** The number of the Pokémon that stands for it, which is mainly of the first type. */
  readonly mascot: number;
  /** The time a battle gives for a question of its first level and of its last: plenty for who knows how it's done. */
  readonly seconds: readonly [number, number];
  readonly levels: readonly Level[];
}

export interface Topic {
  readonly id: string;
  readonly name: string;
  /** The number of the Pokémon that stands for it. */
  readonly mascot: number;
  readonly skills: readonly Skill[];
}

export interface Subject {
  readonly id: string;
  readonly name: string;
  readonly topics: readonly Topic[];
}

/**
 * Where a child in `year` starts a skill, counted from 1: the first level of that year or, if the skill has none, the
 * last one of an earlier year. Undefined when the whole skill belongs to later years.
 */
export const startingLevel = (skill: Skill, year: number): number | undefined => {
  const own = skill.levels.findIndex((level) => level.year === year);
  if (own !== -1) {
    return own + 1;
  }
  const earlier = skill.levels.filter((level) => level.year < year).length;
  return earlier > 0 ? earlier : undefined;
};
