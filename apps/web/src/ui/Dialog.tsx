'use client';

import { type PropsWithChildren, useId, useRef } from 'react';
import { css, cx } from 'styled-system/css';

import { button, card, stack, subtitle } from './styles';

/** A button that opens a dialog; the browser's own, so the keyboard and the rest of the page behave. */
export const Dialog = ({
  open,
  look = 'outline',
  title,
  cancel,
  children,
}: PropsWithChildren<{
  open: string;
  look?: 'outline' | 'quiet';
  title: string;
  cancel: string;
}>) => {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  return (
    <>
      <button
        type="button"
        className={button({ look })}
        onClick={() => dialog.current?.showModal()}
      >
        {open}
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        className={cx(
          card,
          css({ m: 'auto', w: 'full', maxW: 'md', color: 'ink', _backdrop: { bg: '#0e162699' } }),
        )}
      >
        <div className={stack()}>
          <h2 id={titleId} className={subtitle}>
            {title}
          </h2>
          {children}
          <button
            type="button"
            className={button({ look: 'quiet' })}
            onClick={() => dialog.current?.close()}
          >
            {cancel}
          </button>
        </div>
      </dialog>
    </>
  );
};
