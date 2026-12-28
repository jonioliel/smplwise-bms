import { test, expect, type Page } from '@playwright/test';
import { mount, openForms } from './helpers/form-page';
import type { PeopleResponse } from '../src/api/presence';
import type { Floor } from '../src/api/types';
import { signalsOf, totalsOf } from '../src/xsection/xs-model';
import { pt } from '../src/i18n/presence';

// PRESENCE-COUNT-2850: "who is in the building" for a viewer to whom a part of the building is closed: the people there are in the total and in
// a line of their own, without names; the building section shows no number on that floor, and no sum that leaves it out.
//   npx playwright test -c playwright.unit.config.ts tests/unit-presence-count-2850.spec.ts --workers=1

test.use({ serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem' });
test.describe.configure({ timeout: 90_000 }); // the first case of a run also builds the page

const SIZES = [
  ['desktop', { viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false }],
  ['tablet', { viewport: { width: 820, height: 1180 }, isMobile: true, hasTouch: true }],
  ['phone', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }],
] as const;

const AT = '2026-12-28T10:00:00Z';
const answer = (closed: number, over: Partial<PeopleResponse> = {}): PeopleResponse => ({
  enabled: true, generated_at: AT, configured: { sites: 1, beacons: 1, wifi_sites: 1 },
  settings: { show_names: true, refresh_seconds: 30, stale_minutes: 30, beacon_max_age_minutes: 10, wifi_max_age_minutes: 15, min_proximity: 'near' },
  people: [{ user_id: 'u1', name: 'Person One', source: 'wifi', at: AT, site_id: 's', site_name: 'Site', floor_id: 'f3', floor_name: 'Floor 3', zone_id: null, zone_name: '' }],
  floors: [{ floor_id: 'f3', name: 'Floor 3', level: 3, building: 'B', count: 1, zones: [] }],
  sites: [], totals: { inside: 1 + closed, named: 1, hidden: 0, on_floors: 1, site_only: 0, ...(closed ? { closed } : {}) },
  ...over,
});

async function open(page: Page, people: PeopleResponse) {
  await openForms(page, ["import '../screens/explore-presence';"], (s) => {
    if (s.path === 'presence/people') return { body: people };
    return undefined;
  }, ['presence.view', 'map.read']);
  await page.addStyleTag({ content: 'body { margin: 0; display: flex; block-size: 100vh; }' }); // the shell gives the screen its height
  await mount(page, 'explore-presence', {});
  await expect(page.locator('[data-presence-kpi="all"] b')).toHaveText(String(people.totals.inside));
  return page.locator('[data-presence-closed]');
}

for (const [size, use] of SIZES) {
  test.describe(size, () => {
    test.use(use);

    test('three people in a closed place are in the total and in one line', async ({ page }) => {
      const line = await open(page, answer(3));
      await expect(line).toHaveText('3 אנשים נמצאים במקום שחסום לך');
      await expect(line).toBeInViewport({ ratio: 1 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    });

    test('one person, counts only, and no floor that is open', async ({ page }) => {
      const base = answer(1);
      const line = await open(page, { ...base, people: [], floors: [], settings: { ...base.settings, show_names: false }, totals: { inside: 1, named: 0, hidden: 0, on_floors: 0, site_only: 0, closed: 1 } });
      await expect(line).toHaveText('אדם אחד נמצא במקום שחסום לך');
      await expect(page.locator('[data-presence-map]')).not.toContainText(pt('noFloors', undefined, 'he'));
    });

    test('nothing is closed: no line', async ({ page }) => {
      await expect(await open(page, answer(0))).toHaveCount(0);
    });
  });
}

const floors = ['f3', 'f2'].map((id, i) => ({ id, name: id, level: 3 - i, sort_order: 0, building_id: 'b', camera_count: 0, anchor_count: 0, has_plan: false })) as unknown as Floor[];

test('the building section: a floor that the answer leaves out has no number, and there is no sum without it', () => {
  const part = signalsOf(floors, null, answer(3));
  expect(part.map((f) => f.people)).toEqual([1, null]);
  expect(totalsOf(part, 2).people).toBeNull();
  const whole = answer(0, { floors: [...answer(0).floors, { floor_id: 'f2', name: 'Floor 2', level: 2, building: 'B', count: 2, zones: [] }] });
  expect(totalsOf(signalsOf(floors, null, whole), 2).people).toBe(3);
});

test('the line in English', () => {
  expect([pt('closedNoteOne', undefined, 'en'), pt('closedNote', { n: 3 }, 'en')]).toEqual(['1 person is in a place that is closed to you', '3 people are in a place that is closed to you']);
});
