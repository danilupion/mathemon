import type { Part } from '@mathemon/domain/content';
import type { ReactNode } from 'react';

import { partsText } from '@mathemon/domain/content';
import { css } from 'styled-system/css';

import { unseen } from '@/ui/styles';

import { isMissing } from './prompt';

/** One number over another, with the line between them. */
export const Stacked = ({
  whole,
  top,
  bottom,
}: {
  whole?: ReactNode;
  top: ReactNode;
  bottom: ReactNode;
}) => (
  <span
    className={css({
      display: 'inline-flex',
      alignItems: 'center',
      gap: '0.2em',
      verticalAlign: 'middle',
      mx: '0.1em',
      fontVariantNumeric: 'tabular-nums',
    })}
  >
    {whole}
    <span
      className={css({
        display: 'inline-flex',
        flexDirection: 'column',
        alignItems: 'stretch',
        textAlign: 'center',
        lineHeight: '1.15',
        fontSize: '0.85em',
        // Boxes stand clear of the line between them.
        '&:has(input) > *': { py: '0.18em' },
      })}
    >
      <span className={css({ px: '0.2em', pb: '0.06em' })}>{top}</span>
      <span
        className={css({
          px: '0.2em',
          pt: '0.06em',
          borderTopWidth: '0.07em',
          borderColor: 'currentColor',
        })}
      >
        {bottom}
      </span>
    </span>
  </span>
);

/** Where something is missing, when it isn't written right there. */
const EmptyBox = ({ label }: { label?: string | undefined }) => (
  <span
    className={css({
      display: 'inline-grid',
      placeItems: 'center',
      minW: '1.5em',
      minH: '1.2em',
      px: '0.2em',
      borderWidth: '2px',
      borderStyle: 'dashed',
      borderColor: 'edge',
      borderRadius: 'md',
      color: 'muted',
      verticalAlign: 'middle',
    })}
  >
    {label ?? '\u00A0'}
  </span>
);

/**
 * A line with its fractions drawn as such; a screen reader gets the same line as text. `gap` goes where something is
 * missing, and is read by itself.
 */
export const Parts = ({ parts, gap }: { parts: readonly Part[]; gap?: ReactNode }) =>
  parts.map((part, index) => {
    const draw = (): ReactNode => {
      switch (part.type) {
        case 'text':
          return part.text;
        case 'gap':
          return gap ?? <EmptyBox label={part.label} />;
        case 'fraction':
          return (
            <Stacked
              whole={part.whole}
              top={part.n ?? gap ?? <EmptyBox />}
              bottom={part.d ?? gap ?? <EmptyBox />}
            />
          );
      }
    };
    const hasInput = gap !== undefined && isMissing(part);
    return part.type === 'text' || hasInput ? (
      // Parts of a line never move.
      // eslint-disable-next-line react/no-array-index-key
      <span key={index}>{draw()}</span>
    ) : (
      // eslint-disable-next-line react/no-array-index-key
      <span key={index}>
        <span className={unseen}>{partsText([part])}</span>
        <span aria-hidden>{draw()}</span>
      </span>
    );
  });
