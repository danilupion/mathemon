import type { NextConfig } from 'next';

import createNextIntlPlugin from 'next-intl/plugin';
import { join } from 'node:path';

/** On every response. The Content Security Policy is the proxy's (src/proxy.ts), since each page's has its own nonce. */
const SECURITY_HEADERS = [
  { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'same-origin' },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()',
  },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
];

/**
 * The API answers under /api on this same origin. In production the gateway sends /api there; in development, where
 * nothing does, the app passes it on. Rewrites are fixed when the app is built, so a production image has none.
 */
const apiUrl = process.env.NODE_ENV === 'development' ? 'http://127.0.0.1:4000' : undefined;

const nextConfig: NextConfig = {
  output: 'standalone',
  // From the repository's root, so the standalone output includes the workspace's packages.
  outputFileTracingRoot: join(import.meta.dirname, '../..'),
  poweredByHeader: false,
  images: { unoptimized: true },
  reactStrictMode: true,
  devIndicators: false,
  headers: async () => [
    { source: '/:path*', headers: SECURITY_HEADERS },
    {
      source: '/pokemon/:path*',
      headers: [{ key: 'Cache-Control', value: 'public, max-age=2592000' }],
    },
  ],
  rewrites: async () =>
    apiUrl ? [{ source: '/api/:path*', destination: `${apiUrl}/api/:path*` }] : [],
};

export default createNextIntlPlugin('./src/i18n/request.ts')(nextConfig);
