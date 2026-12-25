// Isolated config for checking tests/support/fixtures.ts inside Playwright (Week 3 T06).
// The fixtures here use no page, no browser and no request: no network.
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: '.',
  testMatch: '*.fixture.ts',
  workers: 1,
  retries: 0,
  reporter: 'json',
});
