import { defineConfig, devices } from '@playwright/test';
import { installCaptureGuard } from './tests/helpers/capture-guard';
import { runOutputDir } from './tests/helpers/run-output';

// FLAKY-LOAD-2790: a picture Chromium refused is taken again (helpers/capture-guard.ts); an assertion never is.
installCaptureGuard();

// TENANTS-COMMITTEE-MODE-REDRAW-2750: the redraw evidence of committee mode WITHOUT any server - evidence-resident-committee-redraw-2750.spec.ts
// serves the BUILT residents' bundle (npm run build:resident -> dist-resident/) by route interception and answers the gate's routes itself,
// like playwright.resident-committee.config.ts. A phone (the smallest the page promises), a tablet and a desktop browser.
//   npm run build:resident && npx playwright test -c playwright.resident-committee-redraw.config.ts --workers=1
export default defineConfig({
  testDir: 'tests',
  testMatch: /evidence-resident-committee-redraw-2750\.spec\.ts$/,
  timeout: 90_000,
  retries: 0,
  outputDir: runOutputDir(), // GATE-FLAKY-2760: this run's own folder
  reporter: [['list']],
  use: { locale: 'he-IL', timezoneId: 'Asia/Jerusalem', colorScheme: 'light', serviceWorkers: 'block' },
  projects: [
    { name: 'phone-360', use: { ...devices['Pixel 7'], viewport: { width: 360, height: 640 } } },
    { name: 'tablet', use: { viewport: { width: 1024, height: 768 } } },
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
  ],
});
