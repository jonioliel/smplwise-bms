import { defineConfig, devices } from '@playwright/test';
import { installCaptureGuard } from './tests/helpers/capture-guard';
import { runOutputDir } from './tests/helpers/run-output';

// FLAKY-LOAD-2790: a picture Chromium refused is taken again (helpers/capture-guard.ts); an assertion never is.
installCaptureGuard();

// TENANTS-COMMITTEE-ITEMS-PICKED-BUILDING-2760: the committee's schedule values of the picked building on the residents' page WITHOUT any
// server - evidence-resident-committee-items-picked-2760.spec.ts serves the BUILT residents' bundle (npm run build:resident ->
// dist-resident/) by route interception, like playwright.resident-committee-schedules.config.ts: the smallest phone the page promises
// (360 x 640, where no committee screen may scroll), a large phone, and a tablet.
//   npm run build:resident && npx playwright test -c playwright.resident-committee-items-picked.config.ts --workers=2
export default defineConfig({
  testDir: 'tests',
  testMatch: /evidence-resident-committee-items-picked-2760\.spec\.ts$/,
  timeout: 90_000,
  retries: 0,
  outputDir: runOutputDir(), // GATE-FLAKY-2760: this run's own folder
  reporter: [['list']],
  use: { locale: 'he-IL', timezoneId: 'Asia/Jerusalem', colorScheme: 'light', serviceWorkers: 'block' },
  projects: [
    { name: 'phone-360', use: { ...devices['Pixel 7'], viewport: { width: 360, height: 640 } } },
    { name: 'phone-412', use: { ...devices['Pixel 7'], viewport: { width: 412, height: 915 } } },
    { name: 'tablet', use: { viewport: { width: 1024, height: 768 } } },
  ],
});
