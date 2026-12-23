import { test, expect, type Page, type Route } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installGeneratorMock, url } from './generator-mocks';
import { expectNoSidewaysScroll } from './helpers/no-sideways-scroll';
import { settle } from './helpers/settle';
import { installMfaMock } from './mfa-screens-mocks';
import { named, unitTypes } from './helpers/unit-types';

// SMALL-FINDINGS-2780, on the REAL build against a mocked backend, Hebrew and English, on a computer, a tablet and a phone:
//  1. the one-line state row (<sw-state-panel compact>): its tile keeps its own width whatever the words beside it are (the loading circle is
//     not an oval), and the heading and the hint start on the same line - the shorter of the two is not centred over the other;
//  2. the three steps of the tenants file import: every step's word stands inside its own key, on one line (360 px wide too).
// Invented data only.
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/evidence-small-findings-2780.spec.ts --workers=1
// Screenshots: test-results/small-findings-2780/, or docs/design/evidence/SMALL-FINDINGS-2780/ with SW_WRITE_EVIDENCE=1 (SW_STAGE=before names
// the pictures of the build before the change).
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = process.env.SW_WRITE_EVIDENCE === '1' ? path.resolve(HERE, '../../docs/design/evidence/SMALL-FINDINGS-2780') : path.resolve(HERE, '../test-results/small-findings-2780');
const STAGE = process.env.SW_STAGE || 'after';
const NOW = '2027-03-01T08:00:00Z';
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
type Lang = 'he' | 'en';

async function english(page: Page, lang: Lang) {
  if (lang !== 'en') return;
  await page.addInitScript(() => { try { localStorage.setItem('sw.ui.lang', 'en'); } catch { /* about:blank has no storage */ } });
  await page.route('**/api/v1/me/prefs', (r) => json(r, { prefs: { 'ui.lang': 'en' }, stored: ['ui.lang'], updated_at: null }));
}
async function shoot(page: Page, name: string) {
  fs.mkdirSync(OUT, { recursive: true });
  await page.screenshot({ path: path.join(OUT, `${name}-${STAGE}.png`) });
}

// ---------------------------------------------------------------- 1. the state row

interface Row { state: string; heading: string; hint: string; action?: string }
const WORDS: Record<Lang, { long: string; short: string; longHeading: string; shortHint: string; again: string; loading: string; loadingHint: string }> = {
  he: { long: 'אין חיבור לשרת. הנתונים לא נטענו מחדש, ולכן ייתכן שמוצג כאן המצב שלפני הפעולה.', short: 'לא נטען', longHeading: 'הפעולה נשלחה, אבל המצב לא אומת מול השרת, ולכן כדאי לבדוק שוב',
    shortHint: 'בדקו שוב.', again: 'נסה שוב', loading: 'טוען', loadingHint: 'קורא את רשימת המשתמשים ואת ההרשאות של כל אחד מהם. זה עשוי להימשך כמה שניות.' },
  en: { long: 'No connection to the server. The data did not load again, so this may still show the state from before.', short: 'Not loaded',
    longHeading: 'Sent, but the state is not confirmed by the server, so it is worth checking once more', shortHint: 'Check again.', again: 'Try again', loading: 'Loading',
    loadingHint: 'Reading the list of users and the permissions of each one. This may take a few seconds.' },
};
const rowsOf = (lang: Lang): Row[] => {
  const w = WORDS[lang];
  return [
    { state: 'loading', heading: w.loading, hint: w.loadingHint },
    { state: 'error', heading: w.short, hint: w.long, action: w.again },
    { state: 'stale', heading: w.longHeading, hint: w.shortHint, action: w.again },
    { state: 'partial', heading: w.short, hint: w.long },
    { state: 'empty', heading: w.short, hint: w.shortHint },
    { state: 'forbidden', heading: w.short, hint: w.long },
  ];
};

for (const lang of ['he', 'en'] as const) {
  test(`${lang}: the state row keeps its tile and starts its words on one line`, async ({ page }, info) => {
    await english(page, lang);
    await page.goto('/?design=a#/home');
    await page.waitForSelector('sw-app');
    await page.evaluate(() => customElements.whenDefined('sw-state-panel'));
    await page.evaluate(({ rows, dir }) => {
      const w = document.createElement('div');
      w.id = 'state-rows';
      w.dir = dir;
      w.style.cssText = 'position:fixed;inset:0;z-index:99999;background:var(--sw-bg);display:grid;align-content:start;gap:12px;padding:16px;overflow:hidden';
      for (const r of rows) {
        const p = document.createElement('sw-state-panel') as HTMLElement & { heading: string; hint: string; actionLabel: string };
        p.setAttribute('state', r.state);
        p.toggleAttribute('compact', true);
        p.heading = r.heading;
        p.hint = r.hint;
        p.actionLabel = r.action ?? '';
        p.style.cssText = 'background:var(--sw-surface);border-radius:var(--sw-r-lg)';
        w.appendChild(p);
      }
      document.body.appendChild(w);
    }, { rows: rowsOf(lang), dir: lang === 'he' ? 'rtl' : 'ltr' });
    await settle(page);
    await shoot(page, `state-row-${lang}-${info.project.name}`);
    const drawn = await page.locator('#state-rows > sw-state-panel').evaluateAll((els) => els.map((el) => {
      const root = el.shadowRoot!;
      const rtl = getComputedStyle(el).direction === 'rtl';
      const box = (s: string) => root.querySelector(s)!.getBoundingClientRect();
      const start = (r: DOMRect) => (rtl ? r.right : r.left);
      const [tile, text, h, p] = [box('.icon'), box('.text'), box('h4'), box('p')];
      const key = root.querySelector('sw-button')?.getBoundingClientRect();
      return {
        state: el.getAttribute('state'), tile: [Math.round(tile.width * 10) / 10, Math.round(tile.height * 10) / 10],
        headingFromStart: Math.round(Math.abs(start(h) - start(text))), hintFromStart: Math.round(Math.abs(start(p) - start(text))),
        gap: Math.round(rtl ? tile.left - text.right : text.left - tile.right), cut: el.scrollWidth - el.clientWidth,
        keyInside: !key || (key.left >= el.getBoundingClientRect().left - 0.5 && key.right <= el.getBoundingClientRect().right + 0.5),
      };
    }));
    for (const d of drawn) {
      expect.soft(d.tile, `${d.state}: the tile keeps its size`).toEqual([34, 34]);
      expect.soft([d.headingFromStart, d.hintFromStart], `${d.state}: the heading and the hint start together`).toEqual([0, 0]);
      expect.soft(d.gap, `${d.state}: the words stand beside the tile`).toBe(drawn[0].gap);
      expect.soft(d.cut, `${d.state}: nothing is cut`).toBeLessThanOrEqual(0);
      expect.soft(d.keyInside, `${d.state}: the key stays in the row`).toBe(true);
    }
    expect(drawn).toHaveLength(6);
  });

  test(`${lang}: the state row on a real screen (the users could not be read again)`, async ({ page }, info) => {
    await installMfaMock(page);
    await english(page, lang);
    let on = false;
    let down = false;
    await page.route('**/api/v1/identity/local-users', (r) => (down ? r.abort('internetdisconnected')
      : json(r, { enabled: on, can_manage: true, can_switch: true, channel: 'local', users: [], public_url: null })));
    await page.route('**/api/v1/settings', (r) => {
      if (r.request().method() !== 'PATCH') return r.fallback();
      on = true;
      down = true;
      return json(r, { settings: {} });
    });
    await page.goto('/?design=a#/system/access?tab=local');
    const tab = page.locator('sw-app system-access system-local-users');
    await tab.locator('[data-local-switch="on"]').click();
    await tab.locator('[data-local-switch-confirm]').click();
    const row = tab.locator('[data-unverified]');
    await expect(row.locator('p')).toBeVisible();
    await row.scrollIntoViewIfNeeded();
    await settle(page);
    await shoot(page, `users-${lang}-${info.project.name}`);
    const tile = await row.locator('.icon').evaluate((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; });
    expect(tile, 'the tile keeps its size').toEqual([34, 34]);
    await expectNoSidewaysScroll(page);
  });
}

// ---------------------------------------------------------------- 2. the steps of the tenants file import

const PHONES = [{ width: 360, height: 640 }, { width: 390, height: 844 }];

async function openImport(page: Page, lang: Lang) {
  await page.clock.setFixedTime(new Date(NOW));
  await installGeneratorMock(page, { perms: ['tenants.view', 'tenants.manage', 'tenants.structure', 'tenants.configure', 'notices.view'], count: 0,
    modules: { tickets: false, notices: true, tenants: true, tenants_kind: 'residential' } as unknown as { tickets: boolean } });
  await english(page, lang);
  await page.route('**/api/v1/notices**', (r) => json(r, { notices: [], can: { view: true, manage: false, manage_all: false, push: false, boards: false, configure: false }, now: NOW,
    defaults: { default_days: 7, default_severity: 'info', push_default: 'by_severity' } }));
  const floors = [0, 1, 2].map((level) => ({ id: `f${level}`, name: `קומה ${level}`, level, cards: 0, removable: false, units: [1, 2].map((i) => ({ id: `u${level}-${i}`, label: `${level}${i}`, kind: 'apartment',
    cards: 0, revision: 1, floor_id: `f${level}`, entrance: '', sort_order: 0, state: 'empty', area_centi: null })) }));
  await page.route('**/api/v1/tenants/**', (route) => {
    const p = new URL(route.request().url()).pathname.replace(/^.*\/api\/v1\//, '');
    if (p === 'tenants/summary') {
      return json(route, { kind: 'residential', buildings: [{ id: 'b1', name: 'בניין הדקל', site_id: 's1', site_name: 'אתר לדוגמה', kind: 'residential', floors: 3, units: 6, cards: 0, occupied: 0,
        committee: false, can_manage: true, sees_phones: false }],
      can: { view: true, manage: true, structure: true, phones: false, file: false, file_export: false, reveal: false, messages_send: false, messages_urgent: false, receipts: false, inbox: false,
        inbox_committee: false, payments_view: false, payments_manage: false, committee: false, configure: true } });
    }
    if (p === 'tenants/unit-types') return json(route, unitTypes()); // UNIT-TYPES-2780: read with the building
    if (p === 'tenants/buildings/b1/structure/editor') {
      return json(route, named({ building_id: 'b1', building_name: 'בניין הדקל', site_kind: 'residential', revision: 'r1', can_edit: true, can_manage: true, units: 6, cards: 0, floors,
        limits: { per_floor: 60, add_floors: 100, level_min: -10, level_max: 200, label_max: 40, import_bytes: 983040, import_rows: 5000 } }));
    }
    return json(route, { code: 'not_found', user_message: 'x', retryable: false, correlation_id: 'm', details: {} }, 404);
  });
  await page.goto(url('/tenants/structure'));
  const s = page.locator('sw-app tenants-index tenants-structure');
  await expect(s.locator('[data-structure-building]')).toBeAttached({ timeout: 30_000 });
  await s.locator('[data-structure-mode] [data-mode="import"]').click();
  return s.locator('tenants-import [data-import-steps]');
}

for (const lang of ['he', 'en'] as const) {
  for (const size of PHONES) {
    test(`${lang} ${size.width}x${size.height}: every step of the file import stands inside its key`, async ({ page }, info) => {
      test.skip(info.project.name !== 'mobile', 'a phone size');
      await page.setViewportSize(size);
      const steps = await openImport(page, lang);
      await expect(steps.locator('[data-step-key="will"]')).toBeVisible();
      for (const name of ['will', 'file'] as const) { // the chosen key is semibold, so each of the outer ones is measured at its widest
        await steps.locator(`[data-step-key="${name}"]`).click();
        await settle(page);
        if (name === 'will') await shoot(page, `import-steps-${lang}-${size.width}`);
        const drawn = await steps.evaluate((el) => [...el.shadowRoot!.querySelectorAll('button')].map((b) => {
          const [key, word] = [b.getBoundingClientRect(), b.querySelector('.l')!.getBoundingClientRect()];
          return { word: b.textContent!.trim(), room: Math.round(Math.min(word.left - key.left, key.right - word.right)), top: Math.round(key.top) };
        }));
        for (const d of drawn) expect.soft(d.room, `"${d.word}" stands inside its key (chosen: ${name})`).toBeGreaterThanOrEqual(4);
        expect.soft(new Set(drawn.map((d) => d.top)).size, `the keys stand on one line (chosen: ${name})`).toBe(1);
      }
      await expectNoSidewaysScroll(page);
    });
  }
}
