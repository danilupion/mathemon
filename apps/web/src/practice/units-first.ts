import { useSyncExternalStore } from 'react';

const KEY = 'units-first';
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

// Private browsing can refuse storage: the choice then lasts as long as the page.
let current: boolean | undefined;
const read = (): boolean => {
  if (current === undefined) {
    try {
      current = localStorage.getItem(KEY) === 'yes';
    } catch {
      current = false;
    }
  }
  return current;
};

const write = (value: boolean): void => {
  current = value;
  try {
    localStorage.setItem(KEY, value ? 'yes' : 'no');
  } catch {
    // Kept in `current`.
  }
  for (const listener of listeners) {
    listener();
  }
};

/** Whether answers are written from the units, as this device was last set. */
export const useUnitsFirst = (): [boolean, (value: boolean) => void] => [
  useSyncExternalStore(subscribe, read, () => false),
  write,
];
