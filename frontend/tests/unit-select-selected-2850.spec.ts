import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

// SELECT-SELECTED-2850: in these files an option is marked with the property (`.selected`), not with the attribute (`?selected`), which the browser no longer
// reads after a person picked the option by hand (page-access-select-2830 and select-shows-saved-2850 show it). The other files are not changed yet.
//   npx playwright test -c playwright.unit.config.ts tests/unit-select-selected-2850.spec.ts
const FILES = [
  'access-external/request-dialog', 'calendars/grid-overlays', 'calendars/view-approvals', 'components/sw-partner-api-card', 'electricity/meter-readings', 'maintenance/tags-page',
  'page-access/page-access-screen', 'screens/investigate-playback', 'screens/investigate-rules', 'screens/kiosk-wall', 'screens/live-wall', 'screens/system-diagnostics-access-view',
  'screens/system-diagnostics-backup-view', 'screens/system-diagnostics', 'screens/water/page-accounts', 'screens/water/page-settings', 'shift/slot-dialog', 'tickets/intake-queue',
  'tickets/intake-settings', 'water/meter-card',
];

for (const f of FILES)
  test(`${f}: no option is marked with the attribute`, () => {
    const src = readFileSync(new URL(`../src/${f}.ts`, import.meta.url), 'utf8');
    const options = src.split('<option').slice(1).map((x) => x.split('</option>')[0]!);
    expect(options.some((o) => o.includes('.selected='))).toBe(true);
    expect(options.filter((o) => o.includes('?selected='))).toEqual([]);
  });
