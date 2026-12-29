'use client';

import { type ComponentProps, useEffect, useRef } from 'react';

/** A button that's ready to be pressed as soon as it appears, with Enter too. */
export const FocusedButton = (props: Omit<ComponentProps<'button'>, 'type' | 'ref'>) => {
  const element = useRef<HTMLButtonElement>(null);
  useEffect(() => element.current?.focus(), []);
  return <button ref={element} type="button" {...props} />;
};
