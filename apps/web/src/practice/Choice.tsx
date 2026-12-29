'use client';

import { type Part, partsText } from '@mathemon/domain/content';
import { useTranslations } from 'next-intl';
import { type Ref, useId } from 'react';
import { css } from 'styled-system/css';

import { Parts } from './Parts';

const SPOKEN = { '<': 'less', '>': 'greater', '=': 'equal' } as const;

const isSign = (text: string): text is keyof typeof SPOKEN => text in SPOKEN;

/** One of several, each as big as a finger. The first is where the keyboard starts. */
export const Choice = ({
  options,
  chosen,
  onChoose,
  label,
  first,
  right,
}: {
  options: readonly (readonly Part[])[];
  chosen: number | null;
  onChoose: (option: number) => void;
  label: string;
  first: Ref<HTMLInputElement>;
  /** The right one, once the question is over: nothing else can be chosen then. */
  right?: number | undefined;
}) => {
  const t = useTranslations('round.signs');
  const name = useId();
  const isOver = right !== undefined;
  return (
    <fieldset
      disabled={isOver}
      className={css({ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '3' })}
    >
      <legend className={css({ srOnly: true })}>{label}</legend>
      {options.map((option, index) => {
        const text = partsText(option);
        const isRight = isOver && index === right;
        const isWrong = isOver && index === chosen && !isRight;
        return (
          <label
            key={text}
            className={css({
              display: 'inline-flex',
              alignItems: 'center',
              gap: '3',
              minH: '16',
              minW: '24',
              px: '5',
              fontSize: '2xl',
              fontWeight: 'bold',
              bg: isRight ? 'goodSoft' : isWrong ? 'retrySoft' : 'sunken',
              color: isRight ? 'good' : isWrong ? 'retry' : 'ink',
              borderWidth: '3px',
              borderColor: isRight ? 'good' : isWrong ? 'retry' : 'edge',
              borderRadius: 'xl',
              cursor: isOver ? 'default' : 'pointer',
              _hover: isOver ? {} : { borderColor: 'action' },
              '&:has(input:checked:enabled)': { borderColor: 'action', bg: 'surface' },
              '&:has(input:focus-visible)': {
                outline: '3px solid token(colors.action)',
                outlineOffset: '3px',
              },
            })}
          >
            <input
              ref={index === 0 ? first : undefined}
              type="radio"
              name={name}
              checked={chosen === index}
              onChange={() => onChoose(index)}
              aria-label={isSign(text) ? t(SPOKEN[text]) : undefined}
              className={css({
                boxSize: '6',
                accentColor: 'action',
                _focusVisible: { outline: 'none' },
              })}
            />
            <span>
              <Parts parts={option} />
            </span>
          </label>
        );
      })}
    </fieldset>
  );
};
