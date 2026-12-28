import type { Metadata } from 'next';

import { getTranslations } from 'next-intl/server';

import { Verify } from '@/auth/forms';

export const generateMetadata = async (): Promise<Metadata> => ({
  title: (await getTranslations('auth.verify'))('title'),
});

const VerifyPage = () => <Verify />;

export default VerifyPage;
