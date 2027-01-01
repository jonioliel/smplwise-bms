import { test, expect, type Page } from '@playwright/test';
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { DEFAULT_SETTINGS, ackPermission, canSeeNotification, defaultPolicies, withTarget, type NotifyPolicy } from '../src/api/notifications';

// SAFETY-LINK-SHIFT-2870: Settings > Notifications, the row "no connection to the safety detectors": three targets, and one of them at least. The real
// screen on a mocked same-origin page.
//   npx playwright test -c playwright.unit.config.ts tests/unit-safety-link-2870.spec.ts

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ORIGIN = 'http://arx.test';
const V1 = '/arx/api/v1';
const KEY = 'sensor.link_lost';
const USERS = [{ id: 'u1', name: 'דנה', username: 'dana', active: true }, { id: 'u2', name: 'אורי', username: 'uri', active: true }];

test.use({ serviceWorkers: 'block' });

let bundled = '';
async function bundle(): Promise<string> {
  bundled ||= (await build({
    stdin: { contents: "import '../design/boot';\nimport { loadSession } from '../api/session';\nimport '../screens/system-notifications';\nwindow.__ready = loadSession();", resolveDir: path.join(HERE, '../src/arx'), loader: 'ts' },
    bundle: true, write: false, format: 'esm', platform: 'browser', target: 'es2022', tsconfig: path.join(HERE, '../tsconfig.json'),
    define: { 'import.meta.env.BASE_URL': '"/arx/"' },
  })).outputFiles[0].text;
  return bundled;
}

async function open(page: Page, lang: 'he' | 'en' = 'he', enabled = true, channels: Partial<NotifyPolicy['channels']> = {}) {
  const saved: NotifyPolicy['recipients'][] = [];
  const first = defaultPolicies();
  const lockout = first.find((p) => p.source === 'security.lockout') as NotifyPolicy;
  const row = { ...lockout, source: KEY, category: 'safety', severity: 'critical', enabled, after_s: 900, revision: 1, channels: { ...lockout.channels, ...channels }, recipients: { rule: 'safety_link', targets: ['managers', 'shift'], user_ids: [] } } as NotifyPolicy;
  await page.route(`${ORIGIN}/**`, async (route) => {
    const p = new URL(route.request().url()).pathname;
    const json = (status: number, body: unknown) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (p === '/arx/') return route.fulfill({ contentType: 'text/html', body: `<!doctype html><html lang="${lang}" dir="${lang === 'en' ? 'ltr' : 'rtl'}"><head><meta name="viewport" content="width=device-width, initial-scale=1"><title>t</title></head><body></body></html>` });
    if (p === `${V1}/me`) return json(200, { user: { id: 'me', username: 'dana', display_name: 'דנה', source: 'ingress' }, has_access: true, permissions_installation: ['notify.manage', 'rbac.assign', 'system.configure'], permissions_any: ['notify.manage', 'rbac.assign', 'system.configure'] });
    if (p === `${V1}/notify/settings`) return json(200, DEFAULT_SETTINGS());
    if (p === `${V1}/notify/policies`) return json(200, { policies: [...first, row] });
    if (p === `${V1}/notify/policies/${KEY}` && route.request().method() === 'PUT') {
      const body = route.request().postDataJSON() as NotifyPolicy;
      saved.push(body.recipients);
      return json(200, { ...row, recipients: body.recipients, revision: 1 + saved.length });
    }
    if (p === `${V1}/identity/users`) return json(200, { users: USERS });
    return json(404, { code: 'not_found', user_message: '', details: {} });
  });
  await page.goto(`${ORIGIN}/arx/`);
  await page.addScriptTag({ content: await bundle(), type: 'module' });
  await page.waitForFunction(() => '__ready' in window); // in English the module first waits for its words, and the page made before that has no session and shows the defaults
  await page.evaluate(async () => {
    await (window as unknown as { __ready: Promise<unknown> }).__ready;
    document.body.appendChild(document.createElement('system-notifications'));
  });
  await expect(page.locator(`[data-pol-row="${KEY}"]`)).toBeVisible();
  return saved;
}

const target = (page: Page, id: string) => page.locator(`[data-link-target="${id}"]`);
const shot = async (page: Page, name: string) => {
  if (!process.env.SW_BILLS_OUT) return;
  await page.locator(`[data-pol-row="${KEY}"]`).evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await page.screenshot({ path: path.join(process.env.SW_BILLS_OUT, `${name}.png`) });
};

for (const [width, height] of [[1280, 720], [1024, 768], [768, 1024], [390, 844]]) {
  test(`the row, its sentence and its targets: ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const saved = await open(page);
    const row = page.locator(`[data-pol-row="${KEY}"]`);
    await expect(row.locator('b').first()).toHaveText('אין קשר לגלאי הבטיחות');
    await expect(row.locator('[data-link-note]')).toHaveText('מצלצלת גם בלילה, אחרי 15 דקות בלי קשר.');
    await expect(row.locator('[data-link-target]')).toHaveText(['מנהלי המערכת', 'מי שבמשמרת', 'אנשים שבוחרים לפי שם']);
    for (const [id, on] of [['managers', 'true'], ['shift', 'true'], ['people', 'false']]) await expect(target(page, id)).toHaveAttribute('aria-checked', on);
    await expect(row.locator('select')).toHaveCount(0);
    expect(await row.evaluate((el) => [...el.querySelectorAll('b, .note, .targets, .targets button')].filter((x) => x.scrollWidth > x.clientWidth + 1).length)).toBe(0);
    await shot(page, `safety-link-row-${width}`);
    await target(page, 'managers').click();
    await expect.poll(() => saved).toEqual([{ rule: 'safety_link', targets: ['shift'], user_ids: [] }]);
    await target(page, 'shift').click();
    await expect(page.locator('[data-link-none]')).toHaveText('צריך לבחור לפחות יעד אחד.');
    await expect(target(page, 'shift')).toHaveAttribute('aria-checked', 'true');
    expect(saved).toHaveLength(1);
    await shot(page, `safety-link-none-${width}`);
    await target(page, 'managers').click();
    await expect(page.locator('[data-link-none]')).toHaveCount(0);
    await expect.poll(() => saved.at(-1)).toEqual({ rule: 'safety_link', targets: ['managers', 'shift'], user_ids: [] });
  });
}

test('people are chosen by name in the dialog, and pressing it off lets them go', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const saved = await open(page);
  await target(page, 'people').click();
  await page.locator('[data-pick="u1"]').click();
  await page.locator('[data-pick-save]').click();
  await expect.poll(() => saved.at(-1)).toEqual({ rule: 'safety_link', targets: ['managers', 'shift'], user_ids: ['u1'] });
  await expect(target(page, 'people')).toHaveText('אנשים שבוחרים לפי שם (1)');
  await shot(page, 'safety-link-people-1280');
  await target(page, 'people').click();
  await expect.poll(() => saved.at(-1)).toEqual({ rule: 'safety_link', targets: ['managers', 'shift'], user_ids: [] });
});

test('a row that is off does not say that it rings at night', async ({ page }) => {
  for (const [enabled, notes] of [[true, 1], [false, 0]] as const) {
    await open(page, 'he', enabled);
    await expect(page.locator('[data-link-note]')).toHaveCount(notes);
  }
});

test('SCREEN-FIXES-2880: a row without a channel that sends does not say that it rings at night', async ({ page }) => {
  const off = { webpush: false, email: false, app: false, whatsapp: false, announce: false };
  for (const [channels, notes, why] of [[off, 0, 'every channel is off'], [{ ...off, email: true }, 0, 'mail alone, and no mail server is set'], [{ ...off, app: true }, 1, 'the phone app alone']] as const) {
    await open(page, 'he', true, channels);
    await expect(page.locator('[data-link-note]'), why).toHaveCount(notes);
  }
});

test('in English', async ({ page }) => {
  await open(page, 'en');
  const row = page.locator(`[data-pol-row="${KEY}"]`);
  await expect(row.locator('[data-link-target]')).toHaveText(['The system administrators', 'Whoever is on shift', 'People chosen by name']);
  await expect(row.locator('[data-link-note]')).toHaveText('Rings at night too, after 15 minutes without a connection.');
});

test('the choice never becomes empty, and a worker who is told sees the alert and may take it', () => {
  const r = { rule: 'safety_link' as const, targets: ['shift'], user_ids: [] };
  expect(withTarget(r, 'shift', false)).toBeNull();
  expect(withTarget({ ...r, user_ids: ['u'] }, 'shift', false)).toEqual({ rule: 'safety_link', targets: [], user_ids: ['u'] });
  expect(withTarget({ ...r, targets: [], user_ids: ['u'] }, 'people', false)).toBeNull();
  const n = { subject: { kind: 'safety_link' as const, id: 'detectors', area_id: null }, source: KEY, category: 'safety' as const };
  expect(canSeeNotification(n, { can: () => false } as never)).toBe(true);
  expect(ackPermission(n)).toBeNull();
  const text = readFileSync(new URL('../../smplwise_vms/backend/smplwise/services/notify_policy_text.py', import.meta.url), 'utf-8');
  expect(text).toContain('"invalid.targets": ("צריך לבחור לפחות יעד אחד."');
});
