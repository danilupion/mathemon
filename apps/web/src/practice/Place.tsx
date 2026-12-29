'use client';

import type { Response } from '@mathemon/domain/grading';

import { partsText } from '@mathemon/domain/content';
import { useTranslations } from 'next-intl';
import { type Ref, useState } from 'react';
import { css, cx } from 'styled-system/css';

import { button } from '@/ui/styles';

import { place } from './draft';
import { Parts } from './Parts';

const slotLook = css({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '3',
  minH: '16',
  px: '4',
  fontSize: 'xl',
  bg: 'sunken',
  borderWidth: '3px',
  borderColor: 'edge',
  borderRadius: 'xl',
  textAlign: 'left',
  cursor: 'pointer',
  '&[aria-pressed=true]': { borderColor: 'action', bg: 'surface' },
  _disabled: { cursor: 'default' },
});

/**
 * Items to put in slots by tapping: an item goes to the slot that's waiting, which is the first empty one or whichever
 * was tapped, and comes out when it's tapped again. Nothing has to be dragged.
 */
export const Place = ({
  response: { relation, slots, items },
  placed,
  onPlace,
  label,
  first,
  isOver,
}: {
  response: Extract<Response, { kind: 'place' }>;
  /** The item in each slot. */
  placed: readonly (number | null)[];
  onPlace: (placed: (number | null)[]) => void;
  label: string;
  first: Ref<HTMLButtonElement>;
  isOver: boolean;
}) => {
  const t = useTranslations('round');
  const [tapped, setTapped] = useState<number | null>(null);
  const empty = placed.indexOf(null);
  const waiting = isOver ? -1 : (tapped ?? empty);
  const putIn = (item: number): void => {
    onPlace(place(placed, item, waiting));
    setTapped(null);
  };
  return (
    <div
      role="group"
      aria-label={label}
      className={css({ display: 'flex', flexDirection: 'column', gap: '6', w: 'full' })}
    >
      <ol
        className={css({
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'center',
          gap: '3',
        })}
      >
        {slots.map((slot, index) => {
          const item = placed[index];
          const inside = typeof item === 'number' ? items[item] : undefined;
          return (
            <li key={partsText(slot)}>
              <button
                type="button"
                disabled={isOver}
                aria-pressed={index === waiting}
                className={slotLook}
                onClick={() => setTapped(index)}
              >
                <span className={css({ fontWeight: 'bold' })}>
                  <Parts parts={slot} />
                </span>
                {relation === 'pairs' && <span aria-hidden>→</span>}
                <span
                  className={css({
                    minW: '12',
                    fontWeight: 'semibold',
                    color: inside ? 'ink' : 'muted',
                  })}
                >
                  {inside ? (
                    <Parts parts={inside} />
                  ) : (
                    <>
                      <span className={css({ srOnly: true })}>{t('emptySlot')}</span>
                      <span aria-hidden>…</span>
                    </>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      {!isOver && (
        <div
          className={css({
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            gap: '3',
          })}
        >
          {items.map((item, index) => {
            const isPlaced = placed.includes(index);
            return (
              <button
                key={partsText(item)}
                ref={index === 0 ? first : undefined}
                type="button"
                aria-pressed={isPlaced}
                className={cx(
                  button({ look: 'outline' }),
                  css({
                    minH: '16',
                    fontSize: 'xl',
                    '&[aria-pressed=true]': {
                      bg: 'sunken',
                      borderStyle: 'dashed',
                      color: 'muted',
                    },
                  }),
                )}
                onClick={() => putIn(index)}
              >
                <span>
                  <Parts parts={item} />
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
