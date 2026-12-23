import { defineConfig, devices } from '@playwright/test';
import { installCaptureGuard } from './tests/helpers/capture-guard';
import { runOutputDir } from './tests/helpers/run-output';

// FLAKY-LOAD-2790: a picture Chromium refused is taken again (helpers/capture-guard.ts); an assertion never is.
installCaptureGuard();

// TENANTS-PAGE-2690: the residents' page evidence WITHOUT any server - evidence-resident-2690.spec.ts serves the BUILT bundle
// (npm run build:resident -> dist-resident/) by route interception on an invented https origin and answers the gate's routes itself.
// The same three sizes as playwright.config.ts (the spec also runs there, on the runner's spec job).
//   npm run build:resident && npx playwright test -c playwright.resident.config.ts --workers=2
export default defineConfig({
  testDir: 'tests',
  testMatch: /evidence-resident-(2690|answers-a-2690|notice-link-2730)\.spec\.ts$/, // TENANTS-ANSWERS-A-2690: the first screen's logos and names
  timeout: 60_000,
  retries: 0,
  outputDir: runOutputDir(), // GATE-FLAKY-2760: this run's own folder
  reporter: [['list']],
  use: { locale: 'he-IL', timezoneId: 'Asia/Jerusalem', colorScheme: 'light', serviceWorkers: 'block' },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'tablet', use: { viewport: { width: 1024, height: 768 } } },
    { name: 'mobile', use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } } },
  ],
});
