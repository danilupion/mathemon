import type { Metadata } from 'next';

import { getTranslations } from 'next-intl/server';

import { SignUp } from '@/auth/forms';

export const generateMetadata = async (): Promise<Metadata> => ({
  title: (await getTranslations('auth.signUp'))('title'),
});

const SignUpPage = () => <SignUp />;

export default SignUpPage;
