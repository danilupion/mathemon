import type { Metadata } from 'next';

import { getTranslations } from 'next-intl/server';

import { Forgot } from '@/auth/forms';

export const generateMetadata = async (): Promise<Metadata> => ({
  title: (await getTranslations('auth.forgot'))('title'),
});

const ForgotPage = () => <Forgot />;

export default ForgotPage;
