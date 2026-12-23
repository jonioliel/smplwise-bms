import { defineConfig, devices } from '@playwright/test';
import { installCaptureGuard } from './tests/helpers/capture-guard';
import { runOutputDir } from './tests/helpers/run-output';

// FLAKY-LOAD-2790: a picture Chromium refused is taken again (helpers/capture-guard.ts); an assertion never is.
installCaptureGuard();

// RESIDENT-SAME-PERSON-2780: the residents' page after a new sign-in in the same browser, WITHOUT any server -
// evidence-resident-same-person-2780.spec.ts serves the BUILT residents' bundle (npm run build:resident -> dist-resident/) by route
// interception and answers the gate's routes itself, like playwright.resident-frame-redraw.config.ts.
//   npm run build:resident && npx playwright test -c playwright.resident-same-person.config.ts --workers=1
export default defineConfig({
  testDir: 'tests',
  testMatch: /evidence-resident-same-person-2780\.spec\.ts$/,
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
