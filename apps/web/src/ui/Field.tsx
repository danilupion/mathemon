import { type ComponentProps, useId } from 'react';
import { css } from 'styled-system/css';

import { control, muted, stack } from './styles';

export interface FieldProps extends ComponentProps<'input'> {
  label: string;
  hint?: string;
}

export const Field = ({ label, hint, ...input }: FieldProps) => {
  const id = useId();
  return (
    <div className={stack({ gap: 'sm' })}>
      <label htmlFor={id} className={css({ fontWeight: 'bold' })}>
        {label}
      </label>
      <input
        id={id}
        className={control}
        aria-describedby={hint ? `${id}-hint` : undefined}
        required
        {...input}
      />
      {hint && (
        <p id={`${id}-hint`} className={muted}>
          {hint}
        </p>
      )}
    </div>
  );
};
