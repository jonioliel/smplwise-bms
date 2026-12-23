import { defineConfig, devices } from '@playwright/test';
import { installCaptureGuard } from './tests/helpers/capture-guard';
import { runOutputDir } from './tests/helpers/run-output';

// RESIDENT-BILLS-UI-2800: the electricity and water bills on the residents' page WITHOUT any server - evidence-resident-bills-2800.spec.ts serves
// the BUILT residents' bundle (npm run build:resident -> dist-resident/) by route interception and answers the gate's routes itself, like
// playwright.resident-frame-redraw.config.ts. The smallest phone the page promises, a large phone, a tablet and a desktop browser.
//   npm run build:resident && npx playwright test -c playwright.resident-bills.config.ts --workers=1

// FLAKY-CAPTURE-SCREENSHOT-2490: a picture the browser refused is taken again; never an assertion
installCaptureGuard();

export default defineConfig({
  testDir: 'tests',
  testMatch: /evidence-resident-bills-2800\.spec\.ts$/,
  timeout: 90_000,
  retries: 0,
  outputDir: runOutputDir(), // GATE-FLAKY-2760: this run's own folder
  reporter: [['list']],
  use: { locale: 'he-IL', timezoneId: 'Asia/Jerusalem', colorScheme: 'light', serviceWorkers: 'block' },
  projects: [
    { name: 'phone-360', use: { ...devices['Pixel 7'], viewport: { width: 360, height: 640 } } },
    { name: 'phone-412', use: { ...devices['Pixel 7'], viewport: { width: 412, height: 915 } } },
    { name: 'tablet', use: { viewport: { width: 820, height: 1180 } } },
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
  ],
});
