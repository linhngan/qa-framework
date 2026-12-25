// Isolated config for checking tests/support/api.ts inside Playwright (Week 3 T05).
// Fixtures here use only dummy contexts: no browser, no request context, no network.
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: '.',
  testMatch: '*.fixture.ts',
  workers: 1,
  retries: 0,
  reporter: 'json',
});
