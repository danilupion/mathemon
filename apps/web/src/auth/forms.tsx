'use client';

import { MAX_PASSWORD, MIN_PASSWORD } from '@mathemon/domain/requests';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { type ComponentProps, type PropsWithChildren, type ReactNode, useState } from 'react';
import { css } from 'styled-system/css';

import { ErrorNotice } from '@/ui/ErrorNotice';
import { Field } from '@/ui/Field';
import { NarrowPage } from '@/ui/Page';
import { button, link, muted, stack } from '@/ui/styles';

import { useLinkToken } from './token';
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
    <button type="submit" className={button({ look })} disabled={pending}>
      {submit}
    </button>
  </form>
);

export const EmailField = () => {
  const t = useTranslations('auth');
  return <Field label={t('email')} name="email" type="email" autoComplete="username" />;
};

export const PasswordField = ({ name = 'password' }: { name?: 'password' | 'currentPassword' }) => {
  const t = useTranslations('auth');
  return <Field label={t(name)} name={name} type="password" autoComplete="current-password" />;
};

export const NewPasswordField = ({ name }: { name: 'password' | 'newPassword' }) => {
  const t = useTranslations('auth');
  return (
    <Field
      label={t(name)}
      hint={t('passwordHint', { min: MIN_PASSWORD })}
      name={name}
      type="password"
      autoComplete="new-password"
      minLength={MIN_PASSWORD}
      maxLength={MAX_PASSWORD}
    />
  );
};

const linkTo = (href: string) => (text: ReactNode) => (
  <Link href={href} className={link}>
    {text}
  </Link>
);

export const SignUp = () => {
  const t = useTranslations('auth.signUp');
  const [sentTo, setSentTo] = useState<string>();
  const form = useSubmit(
    async ({ email = '', password = '' }) => postAuth('/sign-up/email', { email, password }),
    ({ email }) => setSentTo(email),
  );
  if (sentTo !== undefined) {
    return (
      <NarrowPage title={t('sentTitle')}>
        <p role="status">{t('sent', { email: sentTo })}</p>
      </NarrowPage>
    );
  }
  return (
    <NarrowPage title={t('title')}>
      <Form submit={t('submit')} {...form}>
        <EmailField />
        <NewPasswordField name="password" />
        <label className={css({ display: 'flex', gap: '3', alignItems: 'flex-start' })}>
          <input
            type="checkbox"
            required
            className={css({ boxSize: '6', flexShrink: '0', mt: '0.5', accentColor: 'action' })}
          />
          <span>{t.rich('adult', { link: linkTo('/privacidad') })}</span>
        </label>
      </Form>
      <p className={muted}>{t.rich('have', { link: linkTo('/entrar') })}</p>
    </NarrowPage>
  );
};

/** To another page as someone else: a full load, so nothing of the page before stays. */
const enter = (): void => window.location.assign('/');

export const SignIn = () => {
  const t = useTranslations('auth.signIn');
  const form = useSubmit(async (fields) => postAuth('/sign-in/email', fields), enter);
  return (
    <NarrowPage title={t('title')}>
      <Form submit={t('submit')} {...form}>
        <EmailField />
        <PasswordField />
      </Form>
      <Link href="/recuperar" className={link}>
        {t('forgot')}
      </Link>
      <p className={muted}>{t.rich('none', { link: linkTo('/registro') })}</p>
    </NarrowPage>
  );
};

export const Verify = () => {
  const t = useTranslations('auth');
  const token = useLinkToken();
  // A button rather than at once: programs that open the links of an email to check them don't press it.
  const form = useSubmit(async () => postAuth('/verify-email', { token: token ?? '' }), enter);
  return (
    <NarrowPage title={t('verify.title')}>
      {token === null ? (
        <p>{t('badLink')}</p>
      ) : (
        <Form submit={t('verify.submit')} {...form}>
          <p>{t('verify.text')}</p>
        </Form>
      )}
    </NarrowPage>
  );
};

export const Forgot = () => {
  const t = useTranslations('auth.forgot');
  const [sentTo, setSentTo] = useState<string>();
  const form = useSubmit(
    async (fields) => postAuth('/request-password-reset', fields),
    ({ email }) => setSentTo(email),
  );
  return sentTo === undefined ? (
    <NarrowPage title={t('title')}>
      <Form submit={t('submit')} {...form}>
        <p>{t('text')}</p>
        <EmailField />
      </Form>
    </NarrowPage>
  ) : (
    <NarrowPage title={t('sentTitle')}>
      <p role="status">{t('sent', { email: sentTo })}</p>
    </NarrowPage>
  );
};

export const Reset = () => {
  const t = useTranslations('auth');
  const token = useLinkToken();
  const [done, setDone] = useState(false);
  const form = useSubmit(
    async ({ newPassword = '' }) =>
      postAuth('/reset-password', { token: token ?? '', newPassword }),
    () => setDone(true),
  );
  if (done) {
    return (
      <NarrowPage title={t('reset.doneTitle')}>
        <p role="status">{t('reset.done')}</p>
        <Link href="/entrar" className={button()}>
          {t('signIn.submit')}
        </Link>
      </NarrowPage>
    );
  }
  return (
    <NarrowPage title={t('reset.title')}>
      {token === null ? (
        <p>{t('badLink')}</p>
      ) : (
        <Form submit={t('reset.submit')} {...form}>
          <NewPasswordField name="newPassword" />
        </Form>
      )}
    </NarrowPage>
  );
};
