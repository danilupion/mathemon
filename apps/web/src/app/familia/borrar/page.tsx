import type { Metadata } from 'next';

import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { GoogleForm } from '@/auth/forms';
import { errorIn, type Search } from '@/auth/search';
import { getFamily, getSession } from '@/data';
import { DeleteAccount } from '@/family/DeleteAccount';
import { EnterPin } from '@/family/Pin';
import { NarrowPage } from '@/ui/Page';
import { button } from '@/ui/styles';

export const generateMetadata = async (): Promise<Metadata> => ({
  title: (await getTranslations('family'))('deleteAccount'),
});

const DeleteAccountPage = async ({ searchParams }: Search) => {
  const session = await getSession();
  if (session === undefined) {
    redirect('/entrar');
  }
  if (!(await getFamily()).isOpen) {
    return <EnterPin />;
  }
  const t = await getTranslations('family');
  return (
    <NarrowPage title={t('deleteTitle')}>
      <p>{t('signedInAs', { email: session.email })}</p>
      <p>{t('deleteText')}</p>
      {session.recent ? (
        <DeleteAccount />
      ) : (
        <GoogleForm reason="deleteAccount" error={await errorIn(searchParams)}>
          <p>{t('deleteAgain')}</p>
        </GoogleForm>
      )}
      <Link href="/familia" className={button({ look: 'quiet' })}>
        {t('cancel')}
      </Link>
    </NarrowPage>
  );
};

export default DeleteAccountPage;
