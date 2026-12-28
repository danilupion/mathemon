/** What the keypad's keys, and a keyboard's, do to what's written so far. */
export type Key = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | ',' | 'delete';

export interface TypingRules {
  /** Whether the answer may have decimals, so whether there's a comma. */
  decimals: boolean;
  /** As an operation is worked out on paper: each digit goes to the left of the ones before. */
  unitsFirst: boolean;
}

const MAX_LENGTH = 12;

export const press = (text: string, key: Key, { decimals, unitsFirst }: TypingRules): string => {
  if (key === 'delete') {
    return unitsFirst ? text.slice(1) : text.slice(0, -1);
  }
  if (text.length >= MAX_LENGTH || (key === ',' && (!decimals || text.includes(',')))) {
    return text;
  }
  return unitsFirst ? key + text : text + key;
};

/** The key someone pressed on a keyboard, if it's one of ours. A numeric keypad's point is a comma too. */
export const keyOf = (key: string): Key | undefined => {
  if (/^\d$/.test(key) || key === ',') {
    return key as Key;
  }
  return key === '.' ? ',' : key === 'Backspace' ? 'delete' : undefined;
};
