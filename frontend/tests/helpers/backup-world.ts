import { expect, test, type Page, type Route } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { gotoApp } from './app-ready';

// BACKUP-SIZE-2820: הגדרות › גיבוי ושחזור against a MOCKED contract of routers/backup.py (invented names and sizes).
// SW_BILLS_OUT=<dir> also writes pictures there.

export const MB = 1024 ** 2;
const PERMS = ['video.live', 'map.read', 'entity.state.read', 'events.read', 'system.configure', 'backup.manage'];
export const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const refuse = (route: Route, status: number, code: string, details: unknown) => json(route, { code, user_message: `server: ${code}`, retryable: false, correlation_id: 'mock', details }, status);
export const backup = (name: string, bytes: number, kind = 'auto-daily') => ({ name, bytes, created_at: '2026-12-24T03:00:00Z', kind, note: '', app_version: '2.82.0', valid: true, tables: { sites: 1, floors: 4 }, files: 12, missing_files: 0, without_files: false,
  sensitive: { state: 'omitted', counts: { password_hashes: 0, settings: 0 } } });

/** What the list has unless a test brings its own. */
export const ROWS = [backup('auto-daily-20261224-030000.zip', 312.4 * MB), backup('manual-20261220-101500.zip', 48 * MB, 'manual')];

export interface World {
  max: number | null;
  failed: unknown;
  /** The answer of "create" / "upload" / "restore", when it is a refusal. */
  create?: [number, string, unknown];
  upload?: [number, string, unknown];
  restore?: [number, string, unknown];
  rows?: ReturnType<typeof backup>[];
  /** More fields of the list, and more addresses (true: answered here) - the upload in parts brings its own. */
  list?: Record<string, unknown>;
  more?: (route: Route, path: string, method: string) => Promise<boolean>;
  calls: string[];
  lang: 'he' | 'en';
  settings?: Record<string, unknown>;
  /** Permissions beside those of every test here. */
  perms?: string[];
}

export async function open(page: Page, over: Partial<World> = {}): Promise<World> {
  const w: World = { max: 1024 * MB, failed: null, calls: [], lang: 'he', ...over };
  await page.emulateMedia({ reducedMotion: 'reduce' });
  if (w.lang === 'en') await page.addInitScript(() => localStorage.setItem('sw.ui.lang', 'en'));
  await page.routeWebSocket(/\/me\/ws/, () => undefined);
  await page.routeWebSocket(/\/ha\/ws/, () => undefined);
  await page.route('**/api/v1/**', async (route) => {
    const req = route.request();
    const p = new URL(req.url()).pathname.replace(/^.*\/api\/v1\//, '');
    const method = req.method();
    if (method !== 'GET') w.calls.push(`${method} ${p}`);
    if (w.more && (await w.more(route, p, method))) return undefined;
    if (p === 'me') {
      return json(route, { user: { id: 'u-admin', username: 'admin', display_name: 'מנהל', source: 'ingress' }, channel: 'local', remote: null, active: true,
        bindings: [{ id: 'b1', role_id: 'system_admin', role_name: 'מנהל מערכת', scope_type: 'installation', scope_id: '*', scope_name: 'כל ההתקנה', effect: 'allow' }], permissions_installation: [...PERMS, ...(w.perms ?? [])], permissions_any: [...PERMS, ...(w.perms ?? [])],
        has_access: true, permission_revision: 1, permissions_fingerprint: 'fp', permissions_changed: false, bootstrap_state: 'done', mode: 'full' });
    }
    if (p === 'me/prefs') return json(route, { prefs: w.lang === 'en' ? { 'ui.lang': 'en' } : {}, stored: w.lang === 'en' ? ['ui.lang'] : [], updated_at: null });
    if (p === 'settings') return json(route, { settings: { 'ui.design': 'a', 'backup.password_min': 12, ...w.settings }, can_edit: true });
    if (p === 'health/summary') return json(route, { status: 'ok', items: [], checked_at: '2026-12-25T00:00:00Z', version: 'test' });
    if (p.startsWith('rules/alerts')) return json(route, { alerts: [], unacked: 0 });
    if (p.startsWith('notifications')) return json(route, { unread: 0, items: [] });
    if (p === 'sites') return json(route, { sites: [], can_create_site: false });
    if (p === 'backups' && method === 'GET') {
      return json(route, { backups: w.rows ?? ROWS, policy: { 'auto-daily': 7, 'auto-pre-upgrade': 5 },
        bytes: 360 * MB, schema_version: 200, free_bytes: 900 * MB, failed: w.failed, ...(w.max === null ? {} : { max_upload_bytes: w.max }), ...w.list });
    }
    if (p === 'backups') return w.create ? refuse(route, ...w.create) : json(route, backup('manual-20261225-060000.zip', 50 * MB, 'manual'), 201);
    if (p.endsWith('/restore') && w.restore) return refuse(route, ...w.restore);
    if (p === 'backups/upload') return w.upload ? refuse(route, ...w.upload) : json(route, backup('upload-20261225-060000.zip', 32, 'upload'), 201);
    return json(route, { code: 'not_found', user_message: 'לא נמצא (בדיקה)', retryable: false, correlation_id: 'mock', details: {} }, 404);
  });
  await gotoApp(page, '/?design=a#/system/diagnostics?tab=backup');
  await expect(page.locator('system-diagnostics [data-backup-row]')).toHaveCount(w.rows?.length ?? 2, { timeout: 20_000 }); // the first draw, on a busy machine
  return w;
}

export const screen = (page: Page) => page.locator('system-diagnostics');
/** The text without the direction marks that keep a number and its unit together. */
export const words = async (page: Page, sel: string) => (await screen(page).locator(sel).first().innerText()).replace(/[\u2066\u2069]/g, '').replace(/[\s\u00a0]+/g, ' ');
export const choose = (page: Page, name = 'copy.zip', bytes = 32) =>
  screen(page).locator('input[type="file"][accept*="zip"]').first().setInputFiles({ name, mimeType: 'application/zip', buffer: Buffer.alloc(bytes, 1) });
export async function shot(page: Page, name: string) {
  const out = process.env.SW_BILLS_OUT;
  if (!out) return;
  fs.mkdirSync(out, { recursive: true });
  await page.screenshot({ path: path.join(out, `${name}-${test.info().project.name}.png`) });
}
/** Neither the document nor the part of the shell that scrolls (its <main>): what is too wide there does not make the document wider. */
export async function noSideScroll(page: Page) {
  const over = await page.evaluate(() => [document.documentElement, document.querySelector('sw-app')?.shadowRoot?.querySelector('main')].map((e) => (e ? e.scrollWidth - e.clientWidth : null)));
  expect(over, 'the document, the main part of the shell').toEqual([0, 0]);
}
