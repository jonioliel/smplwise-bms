import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import { installElectricityMock, PERMS, url } from './electricity-mocks';
import { settle } from './helpers/settle';
import { installWaterMock, waterUrl } from './wkwater-mocks';

// METER-REPLAY-2820: a meter whose old readings wait says so on its card, and until when at the latest. Against the mock server: an invented building.
const DIR = process.env.SW_SHOTS ?? path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'docs', 'design', 'evidence', 'METER-REPLAY-2820');
const HOUR = 3_600_000;
const MEDIA = {
  electricity: { id: 'm3', card: 'elec-meter-card', at: url('/infra/electricity/meters?meter=m3') },
  water: { id: 'w2', card: 'water-meter-card', at: waterUrl('/infra/water/meters?meter=w2') },
} as const;

for (const medium of ['electricity', 'water'] as const) {
  const { id, card, at } = MEDIA[medium];
  for (const lang of ['he', 'en'] as const) {
    for (const [name, hours] of [['waits', 3], ['is over', -1], ['has nothing that waits', null]] as const) {
      test(`${medium}, ${lang}: a meter that ${name}`, async ({ page }, info) => {
        const waiting = hours === null ? undefined : { id, until: new Date(Date.now() + hours * HOUR).toISOString() };
        if (lang === 'en') await page.addInitScript(() => localStorage.setItem('sw.ui.lang', 'en'));
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await (medium === 'water' ? installWaterMock(page, { waiting }) : installElectricityMock(page, { perms: PERMS.bills, waiting }));
        if (lang === 'en') await page.route(/me\/prefs$/, (r) => r.fulfill({ json: { prefs: { 'ui.lang': lang }, stored: ['ui.lang'] } })); // otherwise the server's language wins, and the page loads again
        await page.goto(at);
        await page.locator(`${card} [data-meter-card="${id}"]`).waitFor({ state: 'attached' });
        const row = page.locator(`${card} [data-meter-waits]`);
        if (hours !== 3) return expect(row).toHaveCount(0);
        await expect(row).toHaveText(lang === 'he' ? /^ממתינה לבירור, עד .*\d\d:\d\d לכל היותר$/ : /^Being checked, until .*\d\d:\d\d at the latest$/);
        await row.scrollIntoViewIfNeeded();
        await page.evaluate(() => document.fonts.ready);
        await settle(page);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 'nothing is wider than the screen').toBeLessThanOrEqual(0);
        await page.screenshot({ path: path.join(DIR, `${medium}-${lang}-${info.project.name}.png`) });
      });
    }
  }
}
