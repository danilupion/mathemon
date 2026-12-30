import { defineConfig, devices } from '@playwright/test';

import { ORIGIN, PORTS, SECRET, urls } from './env.ts';

const { app, auth } = urls();

// Against production builds, which turbo makes first. Each test has its own family, so they run at the same time.
export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  workers: process.env.CI ? 2 : 4,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  timeout: 20_000,
  use: {
    baseURL: ORIGIN,
    // What isn't there by now isn't coming.
    actionTimeout: 5000,
    locale: 'es-ES',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'tablet', use: { ...devices['Galaxy Tab S9'] } },
    { name: 'phone', use: { ...devices['Pixel 7'] } },
  ],
  webServer: [
    {
      name: 'api',
      // With the page that stands in for Google's, on another host than the app, as Google's is.
      command: 'node --import ./dev/serve-google.ts dist/server.js',
      cwd: '../apps/api',
      url: `http://127.0.0.1:${PORTS.api}/healthz`,
      env: {
        PORT: String(PORTS.api),
        LOG_LEVEL: 'warn',
        APP_ORIGIN: ORIGIN,
        BETTER_AUTH_SECRET: SECRET,
        APP_DATABASE_URL: app,
        AUTH_DATABASE_URL: auth,
        GOOGLE_CLIENT_ID: 'e2e',
        GOOGLE_CLIENT_SECRET: 'e2e',
        GOOGLE_AUTHORIZATION_ENDPOINT: `http://127.0.0.1:${PORTS.google}/`,
      },
    },
    {
      name: 'web',
      command: 'node apps/web/server.js',
      cwd: '../apps/web/.next/standalone',
      url: `http://127.0.0.1:${PORTS.web}/healthz`,
      env: {
        HOSTNAME: '127.0.0.1',
        PORT: String(PORTS.web),
        API_URL: `http://127.0.0.1:${PORTS.api}`,
        OPERATOR_NAME: 'Nombre de ejemplo',
        OPERATOR_EMAIL: 'hola@example.test',
        PLAUSIBLE_URL: `http://127.0.0.1:${PORTS.plausible}`,
        PLAUSIBLE_SCRIPT: 'pa-e2e.js',
      },
    },
    {
      name: 'plausible',
      command: 'node plausible.ts',
      url: `http://127.0.0.1:${PORTS.plausible}/received`,
    },
    { name: 'gateway', command: 'node gateway.ts', url: `${ORIGIN}/gateway-healthz` },
  ],
});
