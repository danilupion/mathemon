import type { Metadata } from 'next';

import { getTranslations } from 'next-intl/server';
import { redirect } from 'next/navigation';

import { getChildren, getSession } from '@/data';
import { Family } from '@/family/Family';
import { Page } from '@/ui/Page';

export const generateMetadata = async (): Promise<Metadata> => ({
  title: (await getTranslations('family'))('title'),
});

const FamilyPage = async () => {
  const session = await getSession();
  if (session === undefined) {
    redirect('/entrar');
  }
  const t = await getTranslations();
  return (
    <Page title={t('family.title')} back={{ href: '/', label: t('family.who') }}>
      <Family family={await getChildren()} email={session.email} />
    </Page>
  );
};

export default FamilyPage;
