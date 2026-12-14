import { defineConfig } from 'vitest/config';

/**
 * Contract tests run against the real QE Live site to detect when it
 * changes the data Upgrade Radar depends on. They need network access, so
 * they run on a schedule in CI instead of on every push.
 */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/contract/**/*.test.ts'],
    testTimeout: 60_000,
  },
});
