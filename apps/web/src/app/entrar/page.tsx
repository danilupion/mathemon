import type { Metadata } from 'next';

import { getTranslations } from 'next-intl/server';

import { SignIn } from '@/auth/forms';

export const generateMetadata = async (): Promise<Metadata> => ({
  title: (await getTranslations('auth.signIn'))('title'),
});

const SignInPage = () => <SignIn />;

export default SignInPage;
