import type { Metadata } from 'next';

import { getTranslations } from 'next-intl/server';

import { SignIn } from '@/auth/forms';
import { errorIn, type Search } from '@/auth/search';

export const generateMetadata = async (): Promise<Metadata> => ({
  title: (await getTranslations('auth.signIn'))('title'),
});

const SignInPage = async ({ searchParams }: Search) => (
  <SignIn error={await errorIn(searchParams)} />
);

export default SignInPage;
