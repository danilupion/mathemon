'use client';

import { useTranslations } from 'next-intl';
import { css } from 'styled-system/css';

/** What went wrong, read out as it appears. */
export const ErrorNotice = ({ error }: { error: string | undefined }) => {
  const t = useTranslations('errors');
  if (error === undefined) {
    return null;
  }
  const key = error as Parameters<typeof t>[0];
  return (
    <p
      role="alert"
      className={css({
        bg: 'retrySoft',
        color: 'retry',
        fontWeight: 'bold',
        p: '4',
        borderRadius: 'xl',
      })}
    >
      {t.has(key) ? t(key) : t('unexpected')}
    </p>
  );
};
