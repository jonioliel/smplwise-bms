import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installMulti, type MultiState } from './multi-nvr-mock';

// PROVISION-TEST-CLARITY-2590: the connection test's outcomes in the NVR form (הגדרות › חיבורים › הוסף NVR) - a closed HTTPS port, the
// vendor's AuthVersion digest (a box with the device steps, not a dismissible info line), an old device TLS stack with the offer of
// "TLS compatibility + pin", and 443 as the HTTPS port placeholder. Against a MOCKED backend (page.route on api/v1; `npm run build`
// first). The server side is smplwise_vms/backend/tests/test_provision_test_clarity_2590.py.
// SW_SHOTS=1 writes screenshots (light and dark) to SW_SHOTS_DIR or docs/design/evidence/provision-clarity-2590.
// SW_BEFORE=1: the "before" pictures for the compare page - the same steps on a build without this change, no assertion on the new
// elements. Every value is fake; the password is a canary the page must never echo.
const OUT = process.env.SW_SHOTS_DIR || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../docs/design/evidence/provision-clarity-2590');
const BEFORE = process.env.SW_BEFORE === '1';
const CANARY = 'canary-pass-2590';
const PIN = 'c3'.repeat(32);

const F = (key: string, label: string, kind: string, required = false, extra: Record<string, unknown> = {}) => ({ key, label, kind, required, secret: kind === 'password', options: [], advanced: false, ...extra });
// the catalogue entry as services/recorders/provision_isr.register() builds it (labels in Hebrew), with the new tls_legacy switch
const PROVISION = {
  id: 'provision_isr', label: 'Provision-ISR', status: 'available', default_ports: { http_port: 80, rtsp_port: 554 }, fields: [
    F('host', 'כתובת', 'host', true), F('http_port', 'פורט HTTP', 'port', true), F('rtsp_port', 'פורט RTSP', 'port', true), F('username', 'שם משתמש', 'text', true),
    F('password', 'סיסמה', 'password', true),
    F('scheme', 'חיבור', 'select', false, { options: [['https', 'HTTPS (מוצפן)'], ['http', 'HTTP']] }),
    F('https_port', 'פורט HTTPS', 'port'),
    F('tls_mode', 'תעודת HTTPS', 'select', false, { options: [['pin', 'נעיצת תעודת המכשיר'], ['verify', 'אימות רגיל'], ['trust', 'לסמוך על כל תעודה']] }),
    F('tls_pin', 'טביעת אצבע של התעודה (SHA-256)', 'text', false, { advanced: true }),
    F('tls_legacy', 'תאימות TLS למכשיר ישן (רק עם נעיצת תעודה)', 'bool', false, { advanced: true }),
    F('auth', 'שיטת אימות', 'select', false, { options: [['', 'אוטומטי'], ['basic', 'Basic'], ['digest', 'Digest']] }),
    F('event_mode', 'אירועים', 'select', false, { options: [['poll', 'דגימה כל 2 שניות'], ['push', 'דחיפה מהמכשיר']] }),
  ] };
const VENDORS = [
  { id: 'hikvision', label: 'Hikvision', status: 'available', default_ports: { http_port: 80, rtsp_port: 554 }, fields: PROVISION.fields.slice(0, 5) },
  PROVISION,
  { id: 'none', label: 'ללא NVR', status: 'available', default_ports: {}, fields: [] },
];

interface Mock { tests: Record<string, unknown>[]; st: MultiState | null; testAnswer: (b: Record<string, unknown>) => Record<string, unknown> }

async function mockBackend(page: Page, m: Mock) {
  m.st = await installMulti(page, { count: 1 });
  await page.route('**/api/v1/nvr/vendors', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ vendors: VENDORS }) }));
  await page.route('**/api/v1/nvr/connection/test', (route) => {
    const b = (route.request().postDataJSON() ?? {}) as Record<string, unknown>;
    m.tests.push(b);
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(m.testAnswer(b)) });
  });
}

const CARD = 'sw-app system-setup nvr-recorders-card';
const FORM = `${CARD} sw-dialog[open][data-recorder-add-dialog] nvr-connection-form`;
const noOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

async function open(page: Page, scheme: 'light' | 'dark') {
  await page.emulateMedia({ colorScheme: scheme });
  await page.goto('about:blank');
  await page.goto(`/?design=a&scheme=${scheme}#/system/setup`); // the app's own scheme switch (the media query alone keeps the saved theme)
  await page.waitForSelector('sw-app');
  await expect(page.locator('html')).toHaveAttribute('data-theme', scheme);
  await page.waitForTimeout(600);
}

async function shot(page: Page, name: string, scheme: string) {
  if (!process.env.SW_SHOTS) return;
  fs.mkdirSync(OUT, { recursive: true });
  const form = page.locator(FORM);
  await form.evaluate((el) => el.scrollIntoView({ block: 'start' }));
  const phone = test.info().project.name === 'mobile';
  // on the phone the form is a sheet that scrolls inside: bring the test answer (and the box under it) into the picture
  if (phone) await page.locator('[data-conn-test-result]').first().evaluate((el) => el.scrollIntoView({ block: 'start' })).catch(() => undefined);
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(OUT, `${BEFORE ? 'before' : 'after'}-${name}-${scheme}-${test.info().project.name}.png`), fullPage: !phone });
}

async function fill(page: Page, scheme: 'https' | 'http') {
  await page.locator(`${CARD} [data-recorder-add]`).click({ timeout: 20000 });
  const form = page.locator(FORM);
  await expect(form.locator('[data-conn-name]')).toBeVisible();
  await form.locator('[data-conn-name]').fill('NVR NMC');
  await form.locator('[data-conn-vendor]').selectOption('provision_isr');
  await form.locator('[data-conn-field="host"]').fill('nvr.fake.test');
  await form.locator('[data-conn-field="username"]').fill('admin');
  await form.locator('[data-conn-field="password"]').fill(CANARY);
  await form.locator('[data-conn-field="scheme"]').selectOption(scheme);
  return form;
}

for (const scheme of ['light', 'dark'] as const) {
  test(`2590 (${scheme}): HTTPS with the port closed - the sentence names the HTTPS port; the empty port field shows 443`, async ({ page }) => {
    const m: Mock = { tests: [], st: null, testAnswer: () => ({ ok: false, code: 'source_unavailable', reason: 'https_port_closed', transport: { scheme: 'https', auth: null, insecure: false }, warnings: [] }) };
    await mockBackend(page, m);
    await open(page, scheme);
    const form = await fill(page, 'https');
    await form.locator('[data-conn-test]').click();
    await expect(form.locator('[data-conn-test-result]')).toBeVisible();
    if (!BEFORE) {
      await expect(form.locator('[data-conn-field="https_port"]')).toHaveAttribute('placeholder', '443');
      await expect(form.locator('[data-conn-test-result]')).toHaveText('פורט ה־HTTPS של ה־NVR סגור. הפעילו HTTPS ב־NVR או עברו ל־HTTP.');
    }
    await shot(page, 'https-closed', scheme);
    expect(await page.locator(CARD).evaluate((el) => el.shadowRoot!.innerHTML)).not.toContain(CANARY);
    await noOverflow(page);
  });

  test(`2590 (${scheme}): the vendor AuthVersion digest - a box with the device steps, no close button, the info line not repeated`, async ({ page }) => {
    const m: Mock = { tests: [], st: null, testAnswer: () => ({ ok: false, code: 'source_forbidden', reason: 'vendor_auth_unsupported',
      transport: { scheme: 'http', auth: null, insecure: false }, warnings: ['vendor_auth_version'] }) };
    await mockBackend(page, m);
    await open(page, scheme);
    const form = await fill(page, 'http');
    await form.locator('[data-conn-test]').click();
    await expect(form.locator('[data-conn-test-result]')).toBeVisible();
    if (!BEFORE) {
      const box = form.locator('[data-conn-outcome="vendor_auth_unsupported"]');
      await expect(box).toBeVisible();
      await expect(box).toHaveAttribute('role', 'alert');
      await expect(box).toContainText('„שרת API > סוג הצפנה” ל־Base64');
      await expect(box.locator('button')).toHaveCount(0);
      await expect(form.locator('[data-conn-warning="vendor_auth_version"]')).toHaveCount(0);
      await expect(form.locator('[data-conn-test-result]')).toContainText('AuthVersion 1.1');
    }
    await shot(page, 'vendor-auth', scheme);
    await noOverflow(page);
  });

  test(`2590 (${scheme}): an old device TLS stack - the OpenSSL word, and "turn on compatibility and pin" sends tls_legacy with the pin`, async ({ page }) => {
    const m: Mock = { tests: [], st: null, testAnswer: (b) => {
      const extra = (b.extra ?? {}) as Record<string, unknown>;
      if (extra.tls_legacy === true) return { ok: true, code: 'ok', model: 'NVR8-16400AN', firmware: 'fake', channels: 16, transport: { scheme: 'https', auth: 'basic', insecure: false }, warnings: [],
        certificate: { sha256: PIN, self_signed: true, matches_pin: extra.tls_pin === PIN } };
      return { ok: false, code: 'source_unavailable', reason: 'tls_weak_crypto', tls_error: 'DH_KEY_TOO_SMALL', tls_compat_available: true,
        certificate: { sha256: PIN, self_signed: true, matches_pin: null }, transport: { scheme: 'https', auth: null, insecure: false }, warnings: [] };
    } };
    await mockBackend(page, m);
    await open(page, scheme);
    const form = await fill(page, 'https');
    await form.locator('[data-conn-test]').click();
    await expect(form.locator('[data-conn-test-result]')).toBeVisible();
    if (!BEFORE) {
      await expect(form.locator('[data-conn-test-result]')).toContainText('תאימות ה־TLS');
      await expect(form.locator('[data-conn-tls-error]')).toHaveText('TLS: DH_KEY_TOO_SMALL');
      await expect(form.locator('[data-conn-tls-compat]')).toBeVisible();
    }
    await shot(page, 'tls-old', scheme);
    if (!BEFORE) {
      await form.locator('[data-conn-tls-compat-enable]').click();
      await form.locator('[data-conn-test]').click();
      await expect(form.locator('[data-conn-test-result]')).toHaveText('מחובר · NVR8-16400AN · 16 ערוצים');
      expect(m.tests.at(-1)!.extra).toMatchObject({ scheme: 'https', tls_mode: 'pin', tls_pin: PIN, tls_legacy: true });
      await shot(page, 'tls-compat-on', scheme);
    }
    await noOverflow(page);
  });
}
