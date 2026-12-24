import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Page, type Route } from '@playwright/test';
import { expectNoSidewaysScroll } from './helpers/no-sideways-scroll';
import { installGeneratorMock, url } from './generator-mocks';
import { named, unitTypes } from './helpers/unit-types';
import { settle } from './helpers/settle';

// CUSTOMER-REVIEW-2790: a unit with a customer in the structure screen. It is not removed before his name was seen and his stay was ended by a yes,
// and two units of two customers are not merged (invented building and names).
//   npx playwright test tests/customer-review-structure-2790.spec.ts --workers=1        SW_SHOTS=<folder> keeps a picture of every state
const NOW = '2026-12-15T08:00:00Z';
const PERMS = ['tenants.view', 'tenants.manage', 'tenants.structure', 'tenants.configure', 'notices.view'];
type Lang = 'he' | 'en';
interface U { id: string; label: string; cards: number; who?: string }
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(named(body)) });
const refuse = (route: Route, code: string, user_message: string, details: unknown) => json(route, { code, user_message, retryable: false, correlation_id: '', details }, 409);

const shot = async (page: Page, name: string, lang: Lang) => {
  const out = process.env.SW_SHOTS;
  if (!out) return;
  mkdirSync(out, { recursive: true });
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(out, `${name}-${lang}-${test.info().project.name}.png`) });
};

/** What the server says (services/tenants/structure.py `merge_customers`). */
const TWO = {
  he: 'לא בוצע: שתי היחידות רשומות על לקוחות שונים (משרד 3: אופק עיצוב, משרד 4: דפוס גלים). יש לסיים קודם את הרישום של אחד מהם, או לעשות החלפת לקוח.',
  en: 'Not done: the two units belong to different customers (Office 3: אופק עיצוב, Office 4: דפוס גלים). End the stay of one of them first, or do a customer turnover.',
};

/** One floor of a business building, and what the server answers about its units. */
async function building(page: Page, lang: Lang, units: U[]) {
  let kept = [...units];
  const calls: { line: string; query: string }[] = [];
  const floor = () => ({ id: 'f1', name: 'קומה 1', level: 1, cards: kept.reduce((n, u) => n + u.cards, 0), removable: false, units: kept.map(({ who, ...u }) => ({ ...u, kind: 'office', type: 'office', floor_id: 'f1', entrance: '', sort_order: 0, revision: 1, area_centi: null, state: u.cards || who ? 'occupied' : 'empty' })) });
  const editor = () => ({
    building_id: 'b1', building_name: 'מגדל האלה', site_kind: 'commercial', revision: `r${calls.length}`, can_edit: true, can_manage: true, units: kept.length, cards: kept.reduce((n, u) => n + u.cards, 0), default_type: null, fallback_type: 'office', floors: [floor()],
    limits: { per_floor: 60, add_floors: 100, level_min: -10, level_max: 200, label_max: 40, import_bytes: 983040, import_rows: 5000 },
  });
  const can = Object.fromEntries(['view', 'manage', 'structure', 'configure'].map((k) => [k, true]));
  await page.clock.setFixedTime(new Date(NOW));
  if (lang === 'en') await page.addInitScript(() => localStorage.setItem('sw.ui.lang', 'en'));
  await installGeneratorMock(page, { perms: PERMS, count: 0, modules: { tickets: false, notices: true, tenants: true, tenants_kind: 'commercial', customers: true } as unknown as { tickets: boolean } });
  if (lang === 'en') await page.route('**/api/v1/me/prefs', (route) => json(route, { prefs: { 'ui.lang': 'en' }, stored: ['ui.lang'] }));
  await page.route('**/api/v1/tenants/**', (route) => {
    const at = new URL(route.request().url());
    const line = at.pathname.replace(/^.*\/api\/v1\//, '');
    if (line === 'tenants/summary') {
      return json(route, { kind: 'commercial', can, buildings: [{ id: 'b1', name: 'מגדל האלה', site_id: 's1', site_name: 'אתר לדוגמה', kind: 'commercial', floors: 1, units: kept.length, cards: 0, committee: false, can_manage: true, sees_phones: false }] });
    }
    if (line === 'tenants/unit-types') return json(route, unitTypes());
    if (line === 'tenants/buildings/b1/structure/editor') return json(route, editor());
    const [, id, merge] = /^tenants\/units\/(u\d+)(\/merge)?$/.exec(line) ?? [];
    const unit = kept.find((u) => u.id === id);
    if (!unit) return json(route, { code: 'not_found', user_message: 'x', retryable: false, correlation_id: '', details: {} }, 404);
    calls.push({ line: `${route.request().method()} ${line}`, query: at.search });
    if (merge) return refuse(route, 'tenants_merge_customers', lang === 'he' ? TWO.he : TWO.en, { units: ['משרד 3', 'משרד 4'], customers: [['אופק עיצוב'], ['דפוס גלים']] });
    if (unit.cards && !at.searchParams.get('move_to')) return refuse(route, 'tenants_unit_has_cards', 'x', { cards: unit.cards });
    if (unit.who && at.searchParams.get('customer_leaves') !== 'true') return refuse(route, 'tenants_unit_held', 'x', { unit: unit.label, unit_name: `משרד ${unit.label}`, customers: [unit.who] });
    kept = kept.filter((u) => u !== unit);
    return json(route, { ok: true, id: unit.id, moved: unit.cards, structure: editor() });
  });
  await page.goto(url('/tenants/structure'));
  const s = page.locator('sw-app tenants-index tenants-structure');
  const phone = test.info().project.name === 'mobile';
  await expect(s.locator('[data-structure-picture]')).toBeVisible({ timeout: 30_000 });
  const pick = async (unit: string) => {
    if (phone) await s.locator('[data-structure-steps] [data-step-key="building"]').click();
    await s.locator(`[data-structure-picture] [data-unit="${unit}"]`).click();
    if (phone) await s.locator('[data-structure-steps] [data-step-key="floor"]').click();
  };
  const still = async () => {
    await expectNoSidewaysScroll(page, 'the structure screen');
    await settle(page);
    expect(await page.evaluate(() => {
      const main = document.querySelector('sw-app')?.shadowRoot?.querySelector('main') as HTMLElement | null;
      return main ? main.scrollHeight - main.clientHeight : 0;
    }), 'nothing scrolls').toBeLessThanOrEqual(1);
  };
  return { s, pick, still, calls };
}

for (const lang of ['he', 'en'] as const) {
  const say = (he: string, en: string) => (lang === 'he' ? he : en);

  test.describe(lang, () => {
    test('a unit with a customer is removed only after his name was seen, and "cancel" leaves him there', async ({ page }) => {
      const { s, pick, still, calls } = await building(page, lang, [{ id: 'u3', label: '3', cards: 0, who: 'אופק עיצוב' }, { id: 'u4', label: '4', cards: 0 }]);
      await pick('u3');
      await s.locator('[data-remove]').click();
      await s.locator('[data-ask="remove"] [data-ask-yes]').click();
      const held = s.locator('[data-ask="held"]');
      await expect(held).toContainText('אופק עיצוב');
      await expect(held).toContainText(say('הרישום שלו כאן יסתיים', 'stay here ends'));
      await still();
      await shot(page, '01-remove-unit-of-a-customer', lang);
      await held.locator('[data-ask-no]').click();
      await expect(held).toHaveCount(0);
      expect(calls.map((c) => c.query), 'nobody said yes').toEqual(['?revision=1']);

      await s.locator('[data-remove]').click();
      await s.locator('[data-ask-yes]').click();
      await held.locator('[data-ask-yes]').click();
      await expect(s.locator('[data-structure-picture] [data-unit="u3"]')).toHaveCount(0);
      expect(calls.at(-1)?.query).toBe('?revision=1&customer_leaves=true');
    });

    test('with cards as well: the cards move first, and the question about the customer keeps where they go', async ({ page }) => {
      const { s, pick, calls } = await building(page, lang, [{ id: 'u3', label: '3', cards: 2, who: 'אופק עיצוב' }, { id: 'u4', label: '4', cards: 0 }]);
      await pick('u3');
      await s.locator('[data-remove]').click();
      await s.locator('select[data-move-to]').selectOption('u4');
      await s.locator('[data-move-remove]').click();
      const held = s.locator('[data-ask="held"]');
      await expect(held).toContainText('אופק עיצוב');
      await held.locator('[data-ask-yes]').click();
      await expect.poll(() => calls.at(-1)?.query).toBe('?revision=1&move_to=u4&customer_leaves=true');
    });

    test('two units of two customers are not merged, and the screen says whose they are', async ({ page }) => {
      const { s, pick, still } = await building(page, lang, [{ id: 'u3', label: '3', cards: 0, who: 'אופק עיצוב' }, { id: 'u4', label: '4', cards: 0, who: 'דפוס גלים' }]);
      await pick('u3');
      await s.locator('[data-merge]').click();
      await s.locator('[data-ask-yes]').click();
      const note = s.locator('[data-ask-why]');
      await expect(note).toContainText('אופק עיצוב');
      await expect(note).toContainText('דפוס גלים');
      await still();
      await shot(page, '02-merge-of-two-customers', lang);
      await note.locator('[data-ask-no]').click();
      await expect(note).toHaveCount(0);
    });
  });
}
