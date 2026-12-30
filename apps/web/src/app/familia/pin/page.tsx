import type { Metadata } from 'next';

import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { GoogleForm } from '@/auth/forms';
import { errorIn, type Search } from '@/auth/search';
import { getFamily, getSession } from '@/data';
import { SetPin } from '@/family/Pin';
import { NarrowPage } from '@/ui/Page';
import { button } from '@/ui/styles';

export const generateMetadata = async (): Promise<Metadata> => ({
  title: (await getTranslations('pin'))('title'),
});

/** Where the PIN is set or changed. Whoever forgot it signs in again, as the account's owner can and a child can't. */
const PinPage = async ({ searchParams }: Search) => {
  const [session, { hasPin, isOpen }] = await Promise.all([getSession(), getFamily()]);
  if (session === undefined) {
    redirect('/entrar');
  }
  const t = await getTranslations('pin');
  return (
    <NarrowPage title={t(hasPin ? 'changeTitle' : 'setTitle')}>
      {isOpen || session.recent ? (
        <>
          <p>{t('text')}</p>
          <SetPin hasPin={hasPin} />
        </>
      ) : (
        <GoogleForm reason="forgotPin" error={await errorIn(searchParams)}>
          <p>{t('again')}</p>
        </GoogleForm>
      )}
      <Link href="/familia" className={button({ look: 'quiet' })}>
        {t('cancel')}
      </Link>
    </NarrowPage>
  );
};

export default PinPage;
