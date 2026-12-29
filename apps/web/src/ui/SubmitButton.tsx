'use client';

import type { ComponentProps } from 'react';

import { useHydrated } from './useHydrated';

/**
 * What sends a form. It waits for the page's code: before that, the browser would send the form by itself and put what's
 * written in it, a child's nickname, in the address. Enter doesn't send a form whose button is disabled either.
 */
export const SubmitButton = ({ disabled, ...rest }: Omit<ComponentProps<'button'>, 'type'>) => {
  const isReady = useHydrated();
  return (
    <button
      {...rest}
      type="submit"
      disabled={disabled || !isReady}
      data-loading={!isReady || undefined}
    />
  );
};
