'use client';

import { type ComponentProps, useSyncExternalStore } from 'react';

const never = () => () => undefined;

/** Whether the page's code is running, and not just its HTML there. */
const useIsReady = (): boolean =>
  useSyncExternalStore(
    never,
    () => true,
    () => false,
  );

/**
 * What sends a form. It waits for the page's code: before that, the browser would send the form by itself and put what's
 * written in it, a child's nickname, in the address. Enter doesn't send a form whose button is disabled either.
 */
export const SubmitButton = ({ disabled, ...rest }: Omit<ComponentProps<'button'>, 'type'>) => {
  const isReady = useIsReady();
  return (
    <button
      {...rest}
      type="submit"
      disabled={disabled || !isReady}
      data-loading={!isReady || undefined}
    />
  );
};
