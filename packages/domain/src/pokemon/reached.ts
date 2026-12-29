import { CATALOGUE } from '../catalogue/index.js';
import { type Region, regionsUpTo } from './regions.js';

const lastYear = Math.max(
  ...CATALOGUE.flatMap(({ topics }) => topics)
    .flatMap(({ skills }) => skills)
    .flatMap(({ levels }) => levels)
    .map(({ year }) => year),
);

/** The regions some exercise leads to today. The others wait for exercises of later school years. */
export const REACHED: readonly Region[] = regionsUpTo(lastYear);
