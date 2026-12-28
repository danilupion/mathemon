'use client';

import { useTranslations } from 'next-intl';

import { Form } from '@/auth/forms';
import { postAuth, useSubmit } from '@/auth/useSubmit';
import { Field } from '@/ui/Field';

/** The last step, for someone who has just signed in: a word to type, so it isn't one press of a child's. */
export const DeleteAccount = () => {
  const t = useTranslations('family');
  const form = useSubmit(
    async () => postAuth('/delete-user'),
    () => window.location.assign('/'),
  );
  return (
    <Form submit={t('deleteConfirm')} look="danger" {...form}>
      <Field
        label={t('deleteWord')}
        name="word"
        pattern="\s*[Bb][Oo][Rr][Rr][Aa][Rr]\s*"
        autoComplete="off"
        autoCapitalize="none"
      />
    </Form>
  );
};
