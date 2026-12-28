import type { Metadata } from 'next';

import { getTranslations } from 'next-intl/server';

import { Reset } from '@/auth/forms';

export const generateMetadata = async (): Promise<Metadata> => ({
  title: (await getTranslations('auth.reset'))('title'),
});

const ResetPage = () => <Reset />;

export default ResetPage;
