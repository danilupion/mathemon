'use client';

import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useId, useState } from 'react';
import { css, cx } from 'styled-system/css';

import { callApi } from '@/api-client';
import { ErrorNotice } from '@/ui/ErrorNotice';
import { control, muted, stack } from '@/ui/styles';
import { useHydrated } from '@/ui/useHydrated';

type Value = string | number | boolean | null;

/** As the page's own control knows it. */
const keyOf = (value: Value): string => String(value ?? '');

/** Something to choose that's kept as soon as it's chosen. */
export const SaveSelect = ({
  label,
  hint,
  path,
  field,
  value,
  options,
}: {
  label: string;
  hint?: string;
  /** Where it's sent, as `field`. */
  path: string;
  field: string;
  value: Value;
  options: readonly { value: Value; label: string }[];
}) => {
  const t = useTranslations('progress');
  const router = useRouter();
  const id = useId();
  const isReady = useHydrated();
  const [chosen, setChosen] = useState(value);
  const [state, setState] = useState<'pending' | 'saved'>();
  const [error, setError] = useState<string>();
  const choose = async (next: Value): Promise<void> => {
    const last = chosen;
    setChosen(next);
    setState('pending');
    setError(undefined);
    const answer = await callApi('PUT', path, { [field]: next });
    if (answer.ok) {
      setState('saved');
      router.refresh();
    } else {
      setChosen(last);
      setState(undefined);
      setError(answer.error);
    }
  };
  return (
    <div className={stack({ gap: 'sm' })}>
      <label htmlFor={id} className={css({ fontWeight: 'bold' })}>
        {label}
      </label>
      {/* One change at a time, and none that would be lost while the page gets ready. */}
      <select
        id={id}
        className={control}
        value={keyOf(chosen)}
        disabled={!isReady || state === 'pending'}
        aria-describedby={hint === undefined ? undefined : `${id}-hint`}
        onChange={({ target }) => void choose(options[target.selectedIndex]?.value ?? null)}
      >
        {options.map((option) => (
          <option key={keyOf(option.value)} value={keyOf(option.value)}>
            {option.label}
          </option>
        ))}
      </select>
      {hint !== undefined && (
        <p id={`${id}-hint`} className={muted}>
          {hint}
        </p>
      )}
      <p role="status" className={cx(muted, css({ fontSize: 'sm', _empty: { display: 'none' } }))}>
        {state === 'saved' ? t('saved') : ''}
      </p>
      <ErrorNotice error={error} />
    </div>
  );
};
