import { getTranslations } from 'next-intl/server';
import Link from 'next/link';

import { NarrowPage } from '@/ui/Page';
import { button } from '@/ui/styles';

const NotFound = async () => {
  const t = await getTranslations('notFound');
  return (
    <NarrowPage title={t('title')}>
      <p>{t('text')}</p>
      <Link href="/" className={button()}>
        {t('home')}
      </Link>
    </NarrowPage>
  );
};

export default NotFound;
