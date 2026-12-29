'use client';

import type { RoundView } from '@mathemon/domain/views';
import type { ReactNode } from 'react';

import { useRouter } from 'next/navigation';

import { callApi } from '@/api-client';
import { useSubmit } from '@/auth/useSubmit';
import { ErrorNotice } from '@/ui/ErrorNotice';
import { button } from '@/ui/styles';
import { SubmitButton } from '@/ui/SubmitButton';

export interface RoundChoice {
  child: string;
  skill: string;
  level: number;
}

/** A button that starts a round and goes to it. */
export const StartRound = ({
  child,
  skill,
  level,
  look,
  size,
  label,
  className,
  children,
}: RoundChoice & {
  look?: 'solid' | 'outline';
  size?: 'md' | 'lg';
  label?: string;
  /** Its own look, instead of a button's. */
  className?: string;
  children: ReactNode;
}) => {
  const router = useRouter();
  const { pending, error, onSubmit } = useSubmit(
    async () => callApi<RoundView>('POST', `/children/${child}/rounds`, { skill, level }),
    (_fields, round) => router.push(`/ronda/${round.id}`),
  );
  return (
    <form onSubmit={onSubmit}>
      <SubmitButton
        data-face
        className={className ?? button({ look, size })}
        aria-label={label}
        disabled={pending}
      >
        {children}
      </SubmitButton>
      <ErrorNotice error={error} />
    </form>
  );
};
