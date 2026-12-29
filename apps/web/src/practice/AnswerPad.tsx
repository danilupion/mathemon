'use client';

import type { KeyboardEvent, Ref } from 'react';

import { useTranslations } from 'next-intl';
import { css, cx } from 'styled-system/css';

import { button } from '@/ui/styles';

import { type Key, keyOf, press, type TypingRules } from './typing';

const PAD: readonly Key[] = ['7', '8', '9', '4', '5', '6', '1', '2', '3'];

interface Typing {
  text: string;
  onType: (text: string) => void;
  rules: TypingRules;
}

/** Where the answer is written. A tablet's own keyboard stays closed: the keypad below is bigger. */
export const NumberBox = ({
  ref,
  label,
  text,
  onType,
  rules,
  onFocus,
  size = 6,
}: Typing & {
  ref: Ref<HTMLInputElement>;
  label: string;
  onFocus: () => void;
  size?: number;
}) => {
  const onKeyDown = (event: KeyboardEvent): void => {
    const key = event.ctrlKey || event.metaKey || event.altKey ? undefined : keyOf(event.key);
    if (key) {
      event.preventDefault();
      onType(press(text, key, rules));
    }
  };
  return (
    <input
      ref={ref}
      aria-label={label}
      value={text}
      onFocus={onFocus}
      onKeyDown={onKeyDown}
      // What doesn't come from a key: dictation, or something pasted.
      onChange={({ target }) => {
        const typed = Array.from(target.value, keyOf).filter((key) => key !== undefined);
        onType(typed.reduce((all, key) => press(all, key, { ...rules, unitsFirst: false }), ''));
      }}
      inputMode="none"
      autoComplete="off"
      size={size}
      className={css({
        minW: '2.5ch',
        maxW: 'full',
        px: '2',
        bg: 'sunken',
        borderRadius: 'xl',
        borderWidth: '3px',
        borderColor: 'edge',
        textAlign: 'right',
        letterSpacing: '[inherit]',
      })}
    />
  );
};

const padKey = cx(button({ look: 'outline', size: 'lg' }), css({ px: '0', fontSize: '2xl' }));

export const Keypad = ({ text, onType, rules }: Typing) => {
  const t = useTranslations('round');
  const keyButton = (key: Key, label: string, name?: string) => (
    <button
      key={key}
      type="button"
      className={padKey}
      aria-label={name}
      // Tapping a key leaves the focus in the box it writes in, which shows which one it is.
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => onType(press(text, key, rules))}
    >
      {label}
    </button>
  );
  return (
    <div
      role="group"
      aria-label={t('keypad')}
      className={css({ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '2' })}
    >
      {PAD.map((key) => keyButton(key, key))}
      {rules.decimals ? keyButton(',', ',', t('comma')) : <span />}
      {keyButton('0', '0')}
      {keyButton('delete', '⌫', t('delete'))}
    </div>
  );
};
