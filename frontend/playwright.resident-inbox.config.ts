import { defineConfig, devices } from '@playwright/test';
import { installCaptureGuard } from './tests/helpers/capture-guard';
import { runOutputDir } from './tests/helpers/run-output';

// FLAKY-LOAD-2790: a picture Chromium refused is taken again (helpers/capture-guard.ts); an assertion never is.
installCaptureGuard();

// TENANTS-INBOX-2690: the residents' inquiries tab evidence WITHOUT any server - evidence-resident-inquiries-2690.spec.ts serves the BUILT
// residents' bundle (npm run build:resident -> dist-resident/) by route interception and answers the gate's routes itself, like
// playwright.resident.config.ts (row PAGE). The same three sizes.
//   npm run build:resident && npx playwright test -c playwright.resident-inbox.config.ts --workers=2
export default defineConfig({
  testDir: 'tests',
  testMatch: /evidence-resident-inquiries-2690\.spec\.ts$/,
  timeout: 90_000,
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
