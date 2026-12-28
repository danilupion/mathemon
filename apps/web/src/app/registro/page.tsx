import type { Metadata } from 'next';

import { getTranslations } from 'next-intl/server';

import { SignUp } from '@/auth/forms';
import { errorIn, type Search } from '@/auth/search';

export const generateMetadata = async (): Promise<Metadata> => ({
  title: (await getTranslations('auth.signUp'))('title'),
});

const SignUpPage = async ({ searchParams }: Search) => (
  <SignUp error={await errorIn(searchParams)} />
);

export default SignUpPage;
