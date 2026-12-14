import { defineConfig } from '@playwright/test';

/**
 * End-to-end tests load the built extension (`npm run build`) into Chromium
 * and run it against a mocked QE Live, so they are fast and deterministic.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  timeout: 30_000,
  use: {
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
});
