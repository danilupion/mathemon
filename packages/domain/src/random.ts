/**
 * Seeded randomness. A question is a pure function of its exercise, parameters and seed, so any question in a child's
 * history can be generated again. The server picks the seeds; nothing here is meant to be unpredictable.
 */
export interface Rng {
  /** A uniformly random integer in [min, max], both included. */
  int: (min: number, max: number) => number;
  /** A uniformly random element of a list that isn't empty. */
  pick: <T>(items: readonly T[]) => T;
}

const UINT32 = 2 ** 32;

/** FNV-1a: spreads a text seed over 32 bits, so that `…/1` and `…/2` start far apart. */
const hash = (text: string): number => {
  let value = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    value ^= text.charCodeAt(index);
    value = Math.imul(value, 0x01000193);
  }
  return value >>> 0;
};

/** mulberry32, started from the seed's hash. Changing this changes every question: bump every exercise's version. */
export const seededRng = (seed: string): Rng => {
  let state = hash(seed);
  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / UINT32;
  };
  const int = (min: number, max: number): number => {
    if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) || max < min) {
      throw new RangeError(`Not a range of integers: [${min}, ${max}]`);
    }
    return min + Math.floor(next() * (max - min + 1));
  };
  return {
    int,
    pick: (items) => {
      if (items.length === 0) {
        throw new RangeError('Nothing to pick from');
      }
      return items[int(0, items.length - 1)] as (typeof items)[number];
    },
  };
};

/** `count` elements of a list, all different ones, in random order. */
export const sample = <T>(rng: Rng, items: readonly T[], count: number): T[] => {
  const left = [...items];
  return Array.from({ length: Math.min(count, items.length) }, () => {
    const [taken] = left.splice(rng.int(0, left.length - 1), 1);
    return taken as T;
  });
};

export const shuffle = <T>(rng: Rng, items: readonly T[]): T[] => sample(rng, items, items.length);
