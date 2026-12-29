import type { MetadataRoute } from 'next';

import { getTranslations } from 'next-intl/server';

/** So it can be added to a tablet's home screen like any other game. */
const manifest = async (): Promise<MetadataRoute.Manifest> => {
  const t = await getTranslations('app');
  return {
    name: t('name'),
    short_name: t('name'),
    description: t('tagline'),
    lang: 'es',
    start_url: '/',
    display: 'standalone',
    background_color: '#e9f0fa',
    theme_color: '#e9f0fa',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      {
        src: '/icons/maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
};

export default manifest;
