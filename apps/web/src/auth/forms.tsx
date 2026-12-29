'use client';

import type { SignInReason } from '@mathemon/domain/requests';
import type { ComponentProps, PropsWithChildren, ReactNode } from 'react';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { css } from 'styled-system/css';

import { ErrorNotice } from '@/ui/ErrorNotice';
import { NarrowPage } from '@/ui/Page';
import { button, link, muted, stack } from '@/ui/styles';
import { SubmitButton } from '@/ui/SubmitButton';

import { postAuth, useSubmit } from './useSubmit';

export const Form = ({
  submit,
  pending,
  error,
  look,
  children,
  ...form
}: PropsWithChildren<
  { submit: string; pending: boolean; error: string | undefined; look?: 'solid' | 'danger' } & Pick<
    ComponentProps<'form'>,
    'onSubmit'
  >
>) => (
  <form className={stack()} {...form}>
    {children}
    <ErrorNotice error={error} />
    <SubmitButton className={button({ look })} disabled={pending}>
      {submit}
    </SubmitButton>
  </form>
);

/** Google's logo, in its own colours, as it asks of a button that leads to it. */
const GoogleLogo = () => (
  <svg viewBox="0 0 48 48" width={20} height={20} aria-hidden>
    <path
      fill="#EA4335"
      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
    />
    <path
      fill="#4285F4"
      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
    />
    <path
      fill="#FBBC05"
      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
    />
    <path
      fill="#34A853"
      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
    />
  </svg>
);

/** Goes to Google and comes back; `error` is what it came back with. */
export const GoogleForm = ({
  reason,
  error,
  children,
}: PropsWithChildren<{ reason: SignInReason; error: string | undefined }>) => {
  const t = useTranslations('auth');
  const form = useSubmit(
    async () => postAuth<{ url: string }>('/google', { reason }),
    (_, { url }) => window.location.assign(url),
  );
  return (
    <form className={stack()} onSubmit={form.onSubmit}>
      <ErrorNotice error={form.error ?? (form.pending ? undefined : error)} />
      {children}
      <SubmitButton className={button({ look: 'google' })} disabled={form.pending}>
        <GoogleLogo />
        {t('google')}
      </SubmitButton>
    </form>
  );
};

const linkTo = (href: string) => (text: ReactNode) => (
  <Link href={href} className={link}>
    {text}
  </Link>
);

/** What Google sent the visitor back with, if they didn't get in. */
interface Back {
  error: string | undefined;
}

export const SignUp = ({ error }: Back) => {
  const t = useTranslations('auth.signUp');
  return (
    <NarrowPage title={t('title')}>
      <GoogleForm reason="signUp" error={error}>
        <p>{t('text')}</p>
        <label className={css({ display: 'flex', gap: '3', alignItems: 'flex-start' })}>
          <input
            type="checkbox"
            required
            className={css({ boxSize: '6', flexShrink: '0', mt: '0.5', accentColor: 'action' })}
          />
          <span>{t.rich('adult', { link: linkTo('/privacidad') })}</span>
        </label>
      </GoogleForm>
      <p className={muted}>{t.rich('have', { link: linkTo('/entrar') })}</p>
    </NarrowPage>
  );
};

export const SignIn = ({ error }: Back) => {
  const t = useTranslations('auth.signIn');
  return (
    <NarrowPage title={t('title')}>
      <GoogleForm reason="signIn" error={error}>
        <p>{t('text')}</p>
      </GoogleForm>
      <p className={muted}>{t.rich('none', { link: linkTo('/registro') })}</p>
    </NarrowPage>
  );
};
