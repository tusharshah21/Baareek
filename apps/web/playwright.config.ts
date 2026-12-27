import { defineConfig, devices } from '@playwright/test';

const url = 'http://localhost:3100';

/** Runs against the built app with made-up Sarvam replies. No network and no cost. */
export default defineConfig({
  testDir: 'e2e',
  forbidOnly: true,
  // On GitHub each failure is shown on the page of the run, which needs no sign-in.
  reporter: process.env.GITHUB_ACTIONS ? [['github'], ['list']] : 'list',
  use: { ...devices['Pixel 7'], baseURL: url },
  webServer: {
    command: 'pnpm exec next build && pnpm exec next start -p 3100',
    url,
    timeout: 240_000,
    env: { SARVAM_LIVE: '', PHOTOS_PER_HOUR: '1000', SOUNDS_PER_HOUR: '1000', QUESTIONS_PER_HOUR: '1000', NEXT_TELEMETRY_DISABLED: '1' },
  },
});
