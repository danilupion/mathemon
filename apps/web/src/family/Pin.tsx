'use client';

import type { ComponentProps, CSSProperties } from 'react';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { callApi } from '@/api-client';
import { Form } from '@/auth/forms';
import { useSubmit } from '@/auth/useSubmit';
import { ErrorNotice } from '@/ui/ErrorNotice';
import { Field } from '@/ui/Field';
import { NarrowPage } from '@/ui/Page';
import { button } from '@/ui/styles';
import { SubmitButton } from '@/ui/SubmitButton';

/** Digits only, and not a password field: the browser would offer to keep it, and to fill it in for whoever comes. */
const PinField = (props: Pick<ComponentProps<typeof Field>, 'label' | 'hint' | 'style'>) => (
  <Field name="pin" inputMode="numeric" pattern="[0-9]{4,8}" autoComplete="off" {...props} />
);

/** Dots instead of digits, which only a password field has by itself. React doesn't know it yet. */
const DOTS = { WebkitTextSecurity: 'disc' } as CSSProperties;

/** In place of an adults' page, until the PIN is given. */
export const EnterPin = () => {
  const t = useTranslations('pin');
  const router = useRouter();
  const form = useSubmit(
    async ({ pin }) => callApi('POST', '/family/open', { pin }),
    () => router.refresh(),
  );
  return (
    <NarrowPage title={t('enterTitle')}>
      <p>{t('enterText')}</p>
      <Form submit={t('open')} {...form}>
        <PinField label={t('pin')} style={DOTS} />
      </Form>
      <Link href="/familia/pin" className={button({ look: 'quiet' })}>
        {t('forgot')}
      </Link>
      <Link href="/" className={button({ look: 'quiet' })}>
        {t('back')}
      </Link>
    </NarrowPage>
  );
};

/** Sets a PIN, or another one, or none. */
export const SetPin = ({ hasPin }: { hasPin: boolean }) => {
  const t = useTranslations('pin');
  const router = useRouter();
  const done = (): void => {
    router.push('/familia');
    router.refresh();
  };
  const set = useSubmit(async ({ pin }) => callApi('PUT', '/family/pin', { pin }), done);
  const remove = useSubmit(async () => callApi('PUT', '/family/pin', { pin: null }), done);
  return (
    <>
      <Form submit={t('save')} {...set}>
        <PinField label={t('new')} hint={t('newHint')} />
      </Form>
      {hasPin && (
        <form onSubmit={remove.onSubmit}>
          <ErrorNotice error={remove.error} />
          <SubmitButton className={button({ look: 'quiet' })} disabled={remove.pending}>
            {t('remove')}
          </SubmitButton>
        </form>
      )}
    </>
  );
};
