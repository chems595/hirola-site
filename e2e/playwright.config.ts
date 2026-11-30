import { defineConfig, devices } from '@playwright/test';

/**
 * Lance l'API (fournisseur de démonstration, horloge réelle) et sert l'export Web.
 * Prérequis : `pnpm --filter @pf/mobile export:web` avec EXPO_PUBLIC_API_URL=http://localhost:4010.
 */
const executablePath =
  process.env.PW_CHROMIUM_PATH ?? (process.env.CI ? undefined : '/opt/pw-browsers/chromium');

export default defineConfig({
  testDir: './tests',
  timeout: 45_000,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:8090',
    locale: 'fr-FR',
    timezoneId: 'Europe/Paris',
    launchOptions: executablePath ? { executablePath } : {},
  },
  projects: [
    {
      name: 'mobile-dark',
      use: {
        ...devices['Pixel 7'],
        colorScheme: 'dark',
        launchOptions: executablePath ? { executablePath } : {},
      },
    },
    {
      name: 'desktop-light',
      use: {
        ...devices['Desktop Chrome'],
        colorScheme: 'light',
        launchOptions: executablePath ? { executablePath } : {},
      },
    },
  ],
  webServer: [
    {
      command: 'pnpm --filter @pf/api exec tsx src/main.ts',
      url: 'http://localhost:4010/health/ready',
      env: {
        PORT: '4010',
        LOG_LEVEL: 'warn',
        CORS_ORIGINS: 'http://localhost:8090',
        RATE_LIMIT_PER_MINUTE: '10000',
        // Aucune dépendance réseau externe pendant les tests : actualités issues des données seules.
        NEWS_FEEDS: '',
      },
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: 'node ./serve-static.mjs ../apps/mobile/dist 8090',
      url: 'http://localhost:8090',
      reuseExistingServer: false,
    },
  ],
});
