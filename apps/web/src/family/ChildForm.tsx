'use client';

import type { ChildView } from '@mathemon/domain/views';

import { MAX_NICKNAME } from '@mathemon/domain/requests';
import { FIRST_YEAR, LAST_YEAR, yearName } from '@mathemon/domain/skills';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useId } from 'react';
import { css } from 'styled-system/css';

import { callApi } from '@/api-client';
import { Form } from '@/auth/forms';
import { useSubmit } from '@/auth/useSubmit';
import { Field } from '@/ui/Field';
import { control, stack } from '@/ui/styles';

const YEARS = Array.from({ length: LAST_YEAR - FIRST_YEAR + 1 }, (_, index) => FIRST_YEAR + index);

/** Adds a child, or changes one. */
export const ChildForm = ({ child, onDone }: { child?: ChildView; onDone?: () => void }) => {
  const t = useTranslations('family');
  const router = useRouter();
  const yearId = useId();
  const form = useSubmit(
    async ({ nickname, year }) => {
      const body = { nickname, schoolYear: Number(year) };
      return child
        ? callApi('PUT', `/children/${child.id}`, body)
        : callApi('POST', '/children', body);
    },
    () => {
      onDone?.();
      router.refresh();
    },
  );
  return (
    <Form submit={child ? t('save') : t('add')} {...form}>
      <Field
        label={t('nickname')}
        hint={t('nicknameHint')}
        name="nickname"
        defaultValue={child?.nickname}
        maxLength={MAX_NICKNAME}
        autoComplete="off"
      />
      <div className={stack({ gap: 'sm' })}>
        <label htmlFor={yearId} className={css({ fontWeight: 'bold' })}>
          {t('year')}
        </label>
        <select
          id={yearId}
          name="year"
          className={control}
          defaultValue={child?.schoolYear ?? ''}
          required
        >
          <option value="" disabled>
            {t('chooseYear')}
          </option>
          {YEARS.map((year) => (
            <option key={year} value={year}>
              {yearName(year)}
            </option>
          ))}
        </select>
      </div>
    </Form>
  );
};
