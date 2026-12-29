import { expect, test, type Page, type Route } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { url } from './access-control-mocks';
import { XNOW } from './access-external-mocks';
import { installRequestMock } from './access-request-mocks';
import { installMfaMock, openPolicyTab, openSecurity } from './mfa-screens-mocks';

// LOAD-FAILED-REST-A-2830: four places that turned a failed read into something else - an empty permission log (and one that was cut
// without a word), approvers and a privacy notice that stay on "loading", an account overview that leaves a line out or says "none", and the
// user's own WhatsApp row that disappears. Each says "not loaded" with a key to try again. Mocked servers, invented data. Needs the dev
// server (two elements are opened by themselves through their source file).
//   SW_BASE_URL=http://127.0.0.1:5262/ npx playwright test tests/load-failed-rest-a-2830.spec.ts --workers=1
//   --project=desktop --project=tablet --project=mobile
// SW_BILLS_OUT=<dir> also writes pictures there.

const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const down = (route: Route) => json(route, { code: 'internal_error', user_message: 'שגיאה פנימית (בדיקה).', retryable: true, correlation_id: 'mock', details: {} }, 500);
const gone = (route: Route) => json(route, { code: 'not_found', user_message: 'לא נמצא (בדיקה).', retryable: false, correlation_id: 'mock', details: {} }, 404);

/** The addresses that end with `end` fail while `on`; everything else goes on to the mock. */
async function failing(page: Page, end: string, answer: (route: Route) => Promise<void> = down) {
  const s = { on: true };
  await page.route((u) => u.pathname.endsWith(`/api/v1/${end}`), (route) => (s.on && route.request().method() === 'GET' ? answer(route) : route.fallback()));
  return s;
}
async function shot(page: Page, name: string) {
  const out = process.env.SW_BILLS_OUT;
  if (!out) return;
  fs.mkdirSync(out, { recursive: true });
  await page.screenshot({ path: path.join(out, `${name}-${test.info().project.name}.png`) });
}
const noSideScroll = async (page: Page) =>
  // the main part of the shell scrolls by itself: what is too wide there does not make the document wider
  expect(await page.evaluate(() => [document.documentElement, document.querySelector('sw-app')?.shadowRoot?.querySelector('main')].map((e) => (e ? e.scrollWidth - e.clientWidth : null)))).toEqual([0, 0]);

// ---- the permission log

const NOW = Date.parse('2026-12-20T12:00:00Z');
const entry = (minutesAgo: number, action: string) => ({ id: minutesAgo, at: new Date(NOW - minutesAgo * 60_000).toISOString(), actor_username: 'admin', action, decision: 'allowed', resource_type: 'user', resource_id: 'u-dana', reason: null, details: {} });
async function auditMock(page: Page, rbac: number, identityAt: number[]) {
  await page.route((u) => u.pathname.endsWith('/api/v1/audit'), (route) => {
    const q = new URL(route.request().url()).searchParams;
    const all = q.get('prefix') === 'rbac.' ? Array.from({ length: rbac }, (_, i) => entry(i, 'rbac.bind')) : identityAt.map((m) => entry(m, 'identity.sync'));
    return json(route, { rows: all.slice(0, Number(q.get('limit') ?? 100)) });
  });
}
const openLog = async (page: Page) => {
  await page.goto('/?design=a#/system/access?tab=audit');
  return page.locator('sw-app system-access');
};

test('the permission log: a read that failed is no empty log, and "try again" brings it', async ({ page }) => {
  await installMfaMock(page);
  await auditMock(page, 3, []);
  const s = await failing(page, 'audit');
  const screen = await openLog(page);
  await expect(screen.locator('[data-load-failed]')).toBeVisible();
  await expect(screen).not.toContainText('אין רשומות אודיט הרשאות');
  await noSideScroll(page);
  await shot(page, 'audit-failed');
  s.on = false;
  await screen.locator('[data-load-failed]').getByRole('button').click();
  await expect(screen.locator('sw-table')).toBeVisible();
  await expect(screen.locator('[data-load-failed]')).toHaveCount(0);
  await expect(screen.locator('[data-audit-cut]')).toHaveCount(0);
});

test('the permission log that is cut says from when it is whole, and shows nothing from before', async ({ page }) => {
  await installMfaMock(page);
  await auditMock(page, 130, [60, 70, 80, 3000, 6000]);
  const screen = await openLog(page);
  await expect(screen.locator('[data-audit-cut]')).toContainText('103');
  await expect(screen.locator('[data-audit-cut]')).toContainText('פעולות ישנות יותר לא מופיעות כאן');
  await noSideScroll(page);
  await shot(page, 'audit-cut');
});

test('the permission log that is really empty still says so', async ({ page }) => {
  await installMfaMock(page);
  await auditMock(page, 0, []);
  const screen = await openLog(page);
  await expect(screen).toContainText('אין רשומות אודיט הרשאות');
  await expect(screen.locator('[data-load-failed]')).toHaveCount(0);
});

// ---- the form that asks for an entry

async function openRequest(page: Page) {
  await page.clock.setFixedTime(XNOW);
  await page.goto('about:blank');
  await page.goto(url('/wiskey/external', 'classic', 'light'));
  await page.locator('sw-app access-external-screen [data-open-request]').click();
  const d = page.locator('sw-app access-external-screen access-request-dialog');
  await expect(d.locator('[data-sec="doors"] [data-door]').first()).toBeAttached({ timeout: 15_000 });
  return d;
}

test('the approvers: a read that failed does not stay on "loading"', async ({ page }) => {
  await installRequestMock(page, {});
  const s = await failing(page, 'access-grants/approvers');
  const d = await openRequest(page);
  await d.locator('[data-door="lobby:1"]').check();
  const row = d.locator('[data-approvers]');
  await expect(row.locator('[data-load-failed]')).toBeVisible();
  await expect(row).not.toContainText('טוען');
  await row.scrollIntoViewIfNeeded();
  await shot(page, 'approvers-failed');
  s.on = false;
  await row.locator('[data-load-failed]').getByRole('button').click();
  await expect(row).toHaveAttribute('data-approvers', '3');
  await expect(row.locator('[data-load-failed]')).toHaveCount(0);
});

test('the privacy notice: a text that did not come cannot be confirmed as read', async ({ page }) => {
  await installRequestMock(page, {});
  const s = await failing(page, 'access-grants/notice');
  const d = await openRequest(page);
  const sec = d.locator('[data-sec="notice"]');
  await expect(sec.locator('[data-load-failed]')).toBeVisible();
  await expect(sec.locator('[data-told]')).toHaveCount(0);
  await expect(sec).not.toContainText('טוען');
  s.on = false;
  await sec.locator('[data-load-failed]').getByRole('button').click();
  await expect(sec.locator('[data-notice-text]')).toContainText('לצורך כניסת');
  await expect(sec.locator('[data-told]')).toBeVisible();
});

// ---- my account › security

test('the security overview: a line that did not load is named, and the recovery codes are not told as "none"', async ({ page }) => {
  test.skip(test.info().project.name === 'tablet', 'desktop + phone, as the existing tests of this screen');
  await installMfaMock(page);
  const codes = await failing(page, 'auth/recovery-codes');
  const keys = await failing(page, 'auth/passkeys');
  const { sec } = await openSecurity(page);
  const row = sec.locator('[data-sec-failed]');
  await expect(row).toBeVisible();
  await expect(row.locator('[data-load-failed]')).toHaveAttribute('heading', /קודי שחזור/);
  await expect(row.locator('[data-load-failed]')).toHaveAttribute('heading', /מפתחות גישה/);
  await expect(sec.locator('[data-sec-line="recovery"]')).toHaveCount(0);
  await expect(sec.locator('[data-sec-line="device-keys"]')).toContainText('2');
  await noSideScroll(page);
  await shot(page, 'security-failed');
  codes.on = false;
  keys.on = false;
  await row.locator('[data-load-failed]').getByRole('button').click();
  await expect(sec.locator('[data-sec-line="recovery"]')).toContainText('3 מתוך 10');
  await expect(sec.locator('[data-sec-line="passkeys"]')).toContainText('1');
  await expect(row).toHaveCount(0);
});

test('the security overview: a feature the server does not have is left out, without "not loaded"', async ({ page }) => {
  test.skip(test.info().project.name === 'tablet', 'desktop + phone, as the existing tests of this screen');
  await installMfaMock(page);
  await failing(page, 'auth/recovery-codes', gone);
  await failing(page, 'auth/device-keys', gone);
  const { sec } = await openSecurity(page);
  await expect(sec.locator('[data-sec-line="totp"]')).toBeVisible();
  await expect(sec.locator('[data-sec-line="device-keys"]')).toHaveCount(0);
  await expect(sec.locator('[data-sec-line="recovery"]')).toHaveCount(0);
  await expect(sec.locator('[data-sec-failed]')).toHaveCount(0);
});

test('my own confirmation, in the policy tab: "not loaded" and not an empty line; an older server still shows nothing', async ({ page }) => {
  await installMfaMock(page);
  const s = await failing(page, 'auth/step-up');
  const mine = (await openPolicyTab(page)).locator('sw-step-up-status');
  await expect(mine.locator('[data-load-failed]')).toBeVisible();
  await noSideScroll(page);
  s.on = false;
  await mine.locator('[data-load-failed]').getByRole('button').click();
  await expect(mine.locator('[data-step-up-mine]')).toBeVisible();
  await failing(page, 'auth/step-up', gone);
  const answered = page.waitForResponse((r) => r.url().endsWith('/auth/step-up') && r.status() === 404); // it comes while the page still loads
  await page.reload();
  await expect(page.locator('sw-app system-access sw-factor-policy-admin [data-fp-row="mine"]')).toBeVisible();
  await answered;
  await page.waitForTimeout(300); // what the answer would draw
  await expect(page.locator('sw-step-up-status [data-load-failed]')).toHaveCount(0);
});

// ---- my own WhatsApp row

const MINE = { channel_enabled: true, has_number: true, masked: '····0191', source: 'directory', opted_in: false, number_changed: false, directory_declined: false, consent: 'declined', confirm: 'demo0123456789ab', stored_opt_in: false };
async function openMine(page: Page) {
  await page.goto('/?design=a#/system/access');
  await expect(page.locator('sw-app system-access sw-table').first()).toBeVisible(); // signed in: the element asks the (mocked) server
  await page.evaluate(async () => {
    const file = '/src/components/notify-whatsapp-mine.ts';
    await import(file);
    document.body.replaceChildren(document.createElement('notify-whatsapp-mine'));
  });
  return page.locator('notify-whatsapp-mine');
}

test('my WhatsApp row: a read that failed says so; then the number and the key to confirm it', async ({ page }) => {
  await installMfaMock(page);
  await page.route((u) => u.pathname.endsWith('/api/v1/me/notify-whatsapp'), (route) => json(route, MINE));
  const s = await failing(page, 'me/notify-whatsapp');
  const mine = await openMine(page);
  await expect(mine.locator('[data-load-failed]')).toBeVisible();
  await expect(mine.locator('[data-wa-mine-confirm]')).toHaveCount(0);
  await shot(page, 'whatsapp-failed');
  s.on = false;
  await mine.locator('[data-load-failed]').getByRole('button').click();
  await expect(mine.locator('[data-wa-mine]')).toHaveAttribute('data-wa-mine-state', 'off');
  await expect(mine.locator('[data-load-failed]')).toHaveCount(0);
});

test('my WhatsApp row stays hidden while the channel is off, and with a server that does not know it', async ({ page }) => {
  await installMfaMock(page);
  let asked = 0;
  const s = { body: { ...MINE, channel_enabled: false } as unknown, status: 200 };
  await page.route((u) => u.pathname.endsWith('/api/v1/me/notify-whatsapp'), (route) => {
    asked += 1;
    return s.status === 200 ? json(route, s.body) : gone(route);
  });
  const mine = await openMine(page);
  await expect.poll(() => asked).toBe(1);
  await expect(mine.locator('[data-wa-mine], [data-load-failed]')).toHaveCount(0);
  s.status = 404;
  await mine.evaluate((el) => (el as HTMLElement & { reload(): void }).reload());
  await expect.poll(() => asked).toBe(2);
  await expect(mine.locator('[data-wa-mine], [data-load-failed]')).toHaveCount(0);
});
