'use client';

import type { Response } from '@mathemon/domain/grading';

import { useTranslations } from 'next-intl';
import { css } from 'styled-system/css';

import { muted } from '@/ui/styles';

import type { TypingRules } from './typing';

import { NumberBox } from './AnswerPad';
import { Stacked } from './Parts';

/** The boxes of an answer that's written, and which one the keypad writes in. */
export interface Boxes {
  texts: readonly string[];
  rules: TypingRules;
  onType: (box: number, text: string) => void;
  onFocus: (box: number) => void;
  /** Keeps each box, to move from one to the next. */
  hold: (box: number, input: HTMLInputElement | null) => void;
}

const Box = ({
  boxes: { texts, rules, onType, onFocus, hold },
  box,
  label,
  size,
}: {
  boxes: Boxes;
  box: number;
  label: string;
  size?: number;
}) => (
  <NumberBox
    ref={(input) => hold(box, input)}
    label={label}
    text={texts[box] ?? ''}
    onType={(text) => onType(box, text)}
    onFocus={() => onFocus(box)}
    rules={rules}
    {...(size === undefined ? {} : { size })}
  />
);

/** The box of a number, or those of a fraction, set out as it's written. They go inside the question. */
export const InPlace = ({
  response,
  boxes,
  label,
}: {
  response: Extract<Response, { kind: 'number' | 'fraction' }>;
  boxes: Boxes;
  label: string;
}) => {
  const t = useTranslations('round');
  if (response.kind === 'number') {
    return (
      <span className={css({ display: 'inline-flex', alignItems: 'center', gap: '0.4em' })}>
        <Box boxes={boxes} box={0} label={label} />
        {response.unit !== undefined && (
          <span className={css({ fontSize: '0.6em' })}>{response.unit}</span>
        )}
      </span>
    );
  }
  const first = response.mixed ? 1 : 0;
  return (
    <span role="group" aria-label={label}>
      <Stacked
        whole={response.mixed && <Box boxes={boxes} box={0} label={t('wholePart')} size={3} />}
        top={<Box boxes={boxes} box={first} label={t('numerator')} size={3} />}
        bottom={<Box boxes={boxes} box={first + 1} label={t('denominator')} size={3} />}
      />
    </span>
  );
};

/** Several numbers, each under its name. */
export const Fields = ({
  response,
  boxes,
  label,
}: {
  response: Extract<Response, { kind: 'numbers' }>;
  boxes: Boxes;
  label: string;
}) => (
  <div
    role="group"
    aria-label={label}
    className={css({
      display: 'flex',
      flexWrap: 'wrap',
      justifyContent: 'center',
      gap: '4',
      fontSize: '3xl',
      fontWeight: 'semibold',
      fontVariantNumeric: 'tabular-nums',
    })}
  >
    {response.fields.map((name, box) => (
      <div
        key={name}
        className={css({
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '1',
        })}
      >
        <span aria-hidden className={`${muted} ${css({ fontSize: 'lg', fontWeight: 'normal' })}`}>
          {name}
        </span>
        <Box boxes={boxes} box={box} label={name} />
      </div>
    ))}
  </div>
);
