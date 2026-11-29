import { defineConfig, devices } from '@playwright/test';

// Runs the web build in demo mode (sample data, no database) and clicks through the main flows.
// Usage: npm run test:e2e
export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  retries: 0,
  use: {
    baseURL: 'http://localhost:4173',
    ...devices['iPhone 14'],
    browserName: 'chromium',
    launchOptions: process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {},
  },
  webServer: {
    command: 'npx expo export --platform web --output-dir e2e-dist && npx serve -s e2e-dist -l 4173',
    url: 'http://localhost:4173',
    timeout: 300_000,
    reuseExistingServer: true,
    // Empty values put the app in demo mode regardless of .env
    env: { EXPO_PUBLIC_SUPABASE_URL: '', EXPO_PUBLIC_SUPABASE_ANON_KEY: '', CI: '1' },
  },
});
