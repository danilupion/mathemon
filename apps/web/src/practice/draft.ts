import type { Answer, Response } from '@mathemon/domain/grading';

import { parseNumber } from '@mathemon/domain/numbers';

/** An answer being written: only what its kind uses is ever filled. */
export interface Draft {
  /** What's in each box, in the order they're on the page. */
  readonly texts: readonly string[];
  /** The option chosen. */
  readonly option: number | null;
  /** The item in each slot. */
  readonly items: readonly (number | null)[];
}

/** How many boxes there are to write in. A mixed number has its whole part first, then the fraction from the top. */
const boxesOf = (response: Response): number => {
  switch (response.kind) {
    case 'number':
      return 1;
    case 'fraction':
      return response.mixed ? 3 : 2;
    case 'numbers':
      return response.fields.length;
    case 'choice':
    case 'place':
      return 0;
  }
};

export const emptyDraft = (response: Response): Draft => ({
  texts: Array.from({ length: boxesOf(response) }, () => ''),
  option: null,
  items: response.kind === 'place' ? response.slots.map(() => null) : [],
});

/** The box still to fill, if any. The whole part of a mixed number can be left empty. */
export const emptyBox = (response: Response, { texts }: Draft): number | undefined => {
  const index = texts.findIndex(
    (text, box) => text === '' && !(response.kind === 'fraction' && response.mixed && box === 0),
  );
  return index === -1 ? undefined : index;
};

/** The answer, once it's all there. */
export const toAnswer = (response: Response, draft: Draft): Answer | undefined => {
  const { texts, option, items } = draft;
  if (emptyBox(response, draft) !== undefined) {
    return undefined;
  }
  switch (response.kind) {
    case 'number':
    case 'numbers': {
      const [text = ''] = texts;
      if (texts.some((each) => parseNumber(each) === undefined)) {
        return undefined;
      }
      return response.kind === 'number'
        ? { kind: 'number', text }
        : { kind: 'numbers', texts: [...texts] };
    }
    case 'fraction': {
      const [d = '', n = '', whole = ''] = texts.toReversed();
      return Number(d) === 0
        ? undefined
        : { kind: 'fraction', n, d, ...(whole === '' ? {} : { whole }) };
    }
    case 'choice':
      return option === null ? undefined : { kind: 'choice', option };
    case 'place': {
      const placed = items.filter((item) => item !== null);
      return placed.length === items.length ? { kind: 'place', items: placed } : undefined;
    }
  }
};

/** Puts an item in a slot, taking it out of the one it was in; or just takes it out, if it was already placed. */
export const place = (
  items: readonly (number | null)[],
  item: number,
  slot: number,
): (number | null)[] => {
  const isPlaced = items.includes(item);
  return items.map((each, index) =>
    each === item ? null : index === slot && !isPlaced ? item : each,
  );
};
