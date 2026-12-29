import { useSyncExternalStore } from 'react';

const never = () => () => undefined;

/** Whether the page's code is running, and not just its HTML there. */
export const useHydrated = (): boolean =>
  useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
