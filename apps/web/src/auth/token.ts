import { useSyncExternalStore } from 'react';

const nothing = () => () => undefined;

/** The token of a link from an email, which comes after `#`; undefined until the page is running, null if missing. */
export const useLinkToken = (): string | null | undefined =>
  useSyncExternalStore(
    nothing,
    () => new URLSearchParams(window.location.hash.slice(1)).get('token'),
    () => undefined,
  );
