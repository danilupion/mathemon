import type { Metadata, Viewport } from 'next';
import type { PropsWithChildren } from 'react';

import '@fontsource-variable/baloo-2';
import '@fontsource-variable/lexend';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { headers } from 'next/headers';
import Link from 'next/link';
import { css, cx } from 'styled-system/css';

import { getSession } from '@/data';
import { originOf } from '@/origin';
import { statisticsFrom } from '@/statistics/relay';
import { Visits } from '@/statistics/Visits';
import { Ball } from '@/ui/Ball';
import { button, link, muted } from '@/ui/styles';

import './globals.css';

export const generateMetadata = async (): Promise<Metadata> => {
  const t = await getTranslations('app');
  return {
    // The card's image needs a whole address.
    metadataBase: originOf((await headers()).get('host')),
    title: { default: t('name'), template: `%s · ${t('name')}` },
    description: t('tagline'),
    // What a link to any page looks like when it's shared, with the image in opengraph-image.tsx. It's always the same:
    // a page's own title could say something of whoever shares it.
    openGraph: {
      type: 'website',
      siteName: t('name'),
      locale: 'es_ES',
      title: t('name'),
      description: t('shared'),
    },
    twitter: { card: 'summary_large_image' },
  };
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#e9f0fa' },
    { media: '(prefers-color-scheme: dark)', color: '#0e1626' },
  ],
};

const column = css({ w: 'full', maxW: '4xl', mx: 'auto', px: { base: '4', md: '6' } });

const RootLayout = async ({ children }: Readonly<PropsWithChildren>) => {
  const t = await getTranslations('app');
  // A page that needs the session says so itself; an API that doesn't answer mustn't take every page with it.
  const signedIn = await getSession().then(Boolean, () => false);
  return (
    <html lang={await getLocale()}>
      <body className={css({ minH: '100dvh', display: 'flex', flexDirection: 'column' })}>
        <a
          href="#content"
          className={cx(
            button(),
            css({
              position: 'absolute',
              top: '2',
              left: '2',
              zIndex: '1',
              '&:not(:focus)': { srOnly: true },
            }),
          )}
        >
          {t('skip')}
        </a>
        <header
          className={cx(
            column,
            css({
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              py: '4',
            }),
          )}
        >
          <Link
            href="/"
            aria-label={t('home')}
            className={css({
              display: 'inline-flex',
              alignItems: 'center',
              gap: '2',
              minH: '12',
              fontFamily: 'display',
              fontSize: { base: '2xl', md: '3xl' },
              fontWeight: 'extrabold',
              lineHeight: '1',
            })}
          >
            <Ball size={44} className={css({ w: { base: '9', md: '11' }, h: 'auto' })} />
            {t('name')}
          </Link>
          <Link
            href={signedIn ? '/familia' : '/entrar'}
            className={cx(button({ look: 'quiet' }), css({ whiteSpace: 'nowrap' }))}
          >
            {signedIn ? t('account') : t('signIn')}
          </Link>
        </header>
        <main id="content" className={cx(column, css({ flex: '1', pt: '4', pb: '16' }))}>
          <NextIntlClientProvider>{children}</NextIntlClientProvider>
        </main>
        <footer className={cx(column, muted, css({ py: '6', fontSize: 'sm' }))}>
          <p>
            {t('trademark')}{' '}
            <Link href="/privacidad" className={link}>
              {t('privacy')}
            </Link>
          </p>
        </footer>
        {statisticsFrom(process.env) && <Visits />}
      </body>
    </html>
  );
};

export default RootLayout;
