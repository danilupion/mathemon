'use client';

import { useTranslations } from 'next-intl';

import { NarrowPage } from '@/ui/Page';
import { button } from '@/ui/styles';

const Failed = ({ reset }: { reset: () => void }) => {
  const t = useTranslations('failed');
  return (
    <NarrowPage title={t('title')}>
      <p>{t('text')}</p>
      <button type="button" className={button()} onClick={reset}>
        {t('retry')}
      </button>
    </NarrowPage>
  );
};

export default Failed;
