'use client';

import type { ReactNode } from 'react';

import { useRouter } from 'next/navigation';

import { callApi } from '@/api-client';
import { useSubmit } from '@/auth/useSubmit';
import { ErrorNotice } from '@/ui/ErrorNotice';
import { button } from '@/ui/styles';
import { SubmitButton } from '@/ui/SubmitButton';

/** A button that chooses a Pokémon: as a region's starter, or to keep the child company. */
export const ChoosePokemon = ({
  child,
  species,
  as,
  className,
  children,
}: {
  child: string;
  species: number;
  as: 'starter' | 'companion';
  className?: string;
  children: ReactNode;
}) => {
  const router = useRouter();
  const { pending, error, onSubmit } = useSubmit(
    async () => callApi(as === 'starter' ? 'POST' : 'PUT', `/children/${child}/${as}`, { species }),
    () => router.refresh(),
  );
  return (
    <form onSubmit={onSubmit}>
      <SubmitButton data-face className={className ?? button({ size: 'lg' })} disabled={pending}>
        {children}
      </SubmitButton>
      <ErrorNotice error={error} />
    </form>
  );
};
