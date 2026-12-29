'use client';

import { useTranslations } from 'next-intl';
import { css, cx } from 'styled-system/css';

import { postAuth, useSubmit } from '@/auth/useSubmit';
import { ErrorNotice } from '@/ui/ErrorNotice';
import { button, muted } from '@/ui/styles';
import { SubmitButton } from '@/ui/SubmitButton';

/** For whoever chose the wrong Google and finds an empty family instead of theirs. */
export const OtherAccount = ({ email }: { email: string }) => {
  const t = useTranslations('family');
  const form = useSubmit(
    async () => postAuth('/sign-out'),
    () => window.location.assign('/entrar'),
  );
  return (
    <form onSubmit={form.onSubmit}>
      <p className={cx(muted, css({ overflowWrap: 'anywhere' }))}>{t('signedInAs', { email })}</p>
      <SubmitButton className={cx(button({ look: 'quiet' }), css({ ml: '-3' }))}>
        {t('otherAccount')}
      </SubmitButton>
      <ErrorNotice error={form.error} />
    </form>
  );
};
