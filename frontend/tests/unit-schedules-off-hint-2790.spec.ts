import { expect, test, type Page, type Route } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gotoApp } from './helpers/app-ready';
import { settle } from './helpers/settle';

// SCHEDULES-OFF-HINT-2790: הגדרות › תזמונים while the schedules are switched off. The server does not ask the component then, so the card said
// "לא נבדק" beside a "בדיקה מחדש" that could never change it, and the installation steps led to that very button. The backend here answers as
// the real one does: `unknown` and `feature_disabled` while the switch is off; a component that was once not found is asked again only
// after a while, or at once with `recheck=true`.
//   SW_UNIT_PAGES=1 SW_BASE_URL=http://127.0.0.1:5173/ npx playwright test -c playwright.unit.config.ts tests/unit-schedules-off-hint-2790.spec.ts --workers=1
const EVIDENCE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../docs/design/evidence/SCHEDULES-OFF-HINT-2790');
const SIZES = { 1440: [1440, 900], 1024: [1024, 768], 390: [390, 844] } as const;

const WORDS = {
  he: {
    off: 'התזמונים כבויים. מדליקים בכרטיס "הפעלה" ושומרים', card: 'הפעלה', recheck: 'בדיקה מחדש', step: 'מדליקים את התזמונים בכרטיס "הפעלה" ושומרים.',
    found: 'גרסה 3.3.9', missing: 'לא נמצא',
  },
  en: {
    off: 'Schedules are off. Turn them on in the "Operation" card and save', card: 'Operation', recheck: 'Check again',
    step: 'Turn on the schedules in the "Operation" card and save.', found: 'Version 3.3.9', missing: 'Not found',
  },
} as const;
type Lang = keyof typeof WORDS;

interface Site {
  enabled: boolean;
  /** What the server knows of the component; `installed` = what is really there, learned when it asks. */
  known: 'unknown' | 'missing' | 'found';
  installed: boolean;
  /** The queries of the status requests, in order. */
  asked: string[];
}

async function backend(page: Page, st: Site, lang: Lang): Promise<void> {
  const perms = ['system.configure', 'schedule.view', 'schedule.manage', 'devices.read'];
  await page.route('**/api/v1/**', async (route: Route) => {
    const req = route.request();
    const url = new URL(req.url());
    const p = url.pathname.replace(/^.*\/api\/v1\//, '');
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (p === 'me') {
      return json({
        channel: 'local', remote: null, user: { id: 'u-test', username: 'u-test', display_name: 'בודק', source: 'ingress' }, active: true,
        bindings: [{ id: 'b1', role_id: 'r', role_name: 'בדיקה', scope_type: 'installation', scope_id: '*', scope_name: 'כל ההתקנה', effect: 'allow' }],
        permissions_installation: perms, permissions_any: perms, has_access: true, permission_revision: 1, permissions_fingerprint: 'fp', permissions_changed: false,
        bootstrap_state: 'done', mode: 'full',
      });
    }
    // the server's language wins over the browser's copy: when the two differ the page reloads
    if (p === 'me/prefs') return json(lang === 'he' ? { prefs: {}, stored: [], updated_at: null } : { prefs: { 'ui.lang': lang }, stored: ['ui.lang'], updated_at: null });
    if (p === 'settings') {
      if (req.method() === 'PATCH') st.enabled = (req.postDataJSON() as Record<string, unknown>)['schedules.enabled'] === 'true';
      return json({ settings: { 'ui.design': 'a', 'ui.start_route': 'devices', 'schedules.enabled': String(st.enabled) }, can_edit: true });
    }
    if (p === 'schedules/status') {
      st.asked.push(url.search);
      if (st.enabled && (st.known === 'unknown' || url.searchParams.get('recheck') === 'true')) st.known = st.installed ? 'found' : 'missing';
      const available = !st.enabled ? 'feature_disabled' : st.known === 'missing' ? 'component_missing' : 'ok';
      return json({
        available, feature_enabled: st.enabled, stale: false, last_sync_at: st.known === 'found' ? '2026-12-23T07:45:00Z' : null, writable: available === 'ok',
        write_block: available === 'ok' ? null : available, capabilities: { tags: true, negative_sun_offset: true },
        can: { view: true, manage: true, sensitive: true, configure: true, acknowledge: true }, counts: { visible: 0, enabled: 0, attention: 0, hidden: 0 },
        settings: { snap_minutes: 15, default_repeat: 'repeat', classes: ['light', 'switch'], shabbat_sensor: null, allow_disarm: true },
        admin: { component: st.known, component_version: st.known === 'found' ? '3.3.9' : null, bridge_version: '0.10.12', bridge_required: '0.3.0', ha_version: '2026.12.3' },
      });
    }
    if (p === 'schedules/condition-candidates') return json({ entities: [] });
    if (p === 'schedules/scripts') return json({ items: [], can_mark: true });
    if (p === 'schedules') return json({ items: [], total: 0, offset: 0, limit: 200, status: { available: 'ok', stale: false, last_sync_at: null } });
    return json({ code: 'not_found', user_message: 'לא נמצא (בדיקה)', retryable: false, correlation_id: '', details: {} }, 404);
  });
}

async function openSettings(page: Page, st: Site, lang: Lang = 'he') {
  await backend(page, st, lang);
  await page.addInitScript((l) => localStorage.setItem('sw.ui.lang', l), lang);
  await gotoApp(page, '/?design=a&fit=off#/system/schedules');
  const s = page.locator('sw-app system-schedules');
  await expect(s.locator('[data-sched-connection]')).toBeVisible();
  return { s, line: s.locator('[data-component-line]'), recheck: s.locator('[data-recheck]') };
}

test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop', 'the spec sets its own three sizes'));

for (const [name, [width, height]] of Object.entries(SIZES)) {
  for (const lang of ['he', 'en'] as const) {
    test(`switched off: the card says so and what to do, with no button that cannot help - ${name}, ${lang}`, async ({ page }) => {
      const w = WORDS[lang];
      await page.setViewportSize({ width, height });
      const { s, line, recheck } = await openSettings(page, { enabled: false, known: 'unknown', installed: true, asked: [] }, lang);
      await expect(line).toHaveText(w.off);
      await expect(s.locator('[data-sched-operation]')).toHaveAttribute('heading', w.card); // the card the text names is on this page
      await expect(recheck).toHaveCount(0);
      await s.locator('[data-help-toggle]').click();
      const steps = s.locator('[data-help] li');
      await expect(steps).toHaveCount(5);
      await expect(steps.nth(3)).toHaveText(w.step);
      await expect(steps.nth(4)).toContainText(w.recheck); // the button's own step comes after the switch, where the button is back
      // nothing of the card leaves it: the text wraps inside the row
      await settle(page); // the help opened with an animation
      const wide = await s.locator('[data-sched-connection]').evaluate((c) => [c, ...c.querySelectorAll('.row, .lbl, ol')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.className || e.localName));
      expect(wide).toEqual([]);
      if (lang === 'he' || name === '1440') {
        fs.mkdirSync(EVIDENCE, { recursive: true });
        await settle(page);
        await page.screenshot({ path: path.join(EVIDENCE, `off-${name}${lang === 'he' ? '' : `-${lang}`}.png`) });
      }
    });
  }

  test(`switched on and saved: the component is found and the button is back - ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const { s, line, recheck } = await openSettings(page, { enabled: false, known: 'unknown', installed: true, asked: [] });
    await expect(line).toHaveText(WORDS.he.off);
    await s.locator('[data-set-enabled] button').click();
    await expect(line).toHaveText(WORDS.he.off); // not saved yet
    await s.locator('[data-settings-save]').click();
    await expect(line).toContainText(WORDS.he.found);
    await expect(recheck).toBeVisible();
  });

  test(`"בדיקה מחדש" makes the server ask again, and changes that are not saved stay - ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const st: Site = { enabled: true, known: 'missing', installed: true, asked: [] };
    const { s, line, recheck } = await openSettings(page, st);
    await expect(line).toHaveText(WORDS.he.missing);
    await s.locator('[data-class="fan"] button').click();
    await expect(s.locator('[data-settings-save]')).toBeVisible();
    st.asked.length = 0;
    await recheck.click();
    await expect(line).toContainText(WORDS.he.found);
    expect(st.asked).toEqual(['?recheck=true']);
    await expect(s.locator('[data-settings-save]')).toBeVisible();
  });
}

test('a schedules component that was found before and is switched off now: the card says it is off, not that it works', async ({ page }) => {
  const { line, recheck } = await openSettings(page, { enabled: false, known: 'found', installed: true, asked: [] });
  await expect(line).toHaveText(WORDS.he.off);
  await expect(recheck).toHaveCount(0);
});
