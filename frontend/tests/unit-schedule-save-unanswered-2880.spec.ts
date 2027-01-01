import { expect, test, type Locator, type Page, type Route } from '@playwright/test';
import { build } from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ApiError, ApiUnreachable } from '../src/api/client';
import { SameSave } from '../src/api/schedule-unknown';
import { ScheduleDemoStore } from '../src/api/schedules-mock';

// SCREEN-FIXES-2880: a save, or the check before it, that the server never answers. The editor opens again after a time, says that it is not known whether it was saved, and
// the next press is the same save: a new schedule is never made twice. The real editor and client on a mocked server that keeps, as the real one, what each request id did.
//   npx playwright test -c playwright.unit.config.ts tests/unit-schedule-save-unanswered-2880.spec.ts --workers=1
test.use({ serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem', actionTimeout: 10_000 });
test.setTimeout(90_000);
const SRC = path.join(path.dirname(fileURLToPath(import.meta.url)), '../src');
const ORIGIN = 'http://arx.test';
const V1 = '/app/api/v1/';
const PERMS = ['video.live', 'devices.read', 'entity.state.read', 'schedule.view', 'schedule.manage', 'system.configure'];
const NEW = 'השרת לא ענה בזמן, ולכן לא ידוע אם התזמון נשמר. אפשר לשמור שוב: לא ייווצר תזמון כפול.';
const CHANGE = 'השרת לא ענה בזמן, ולכן לא ידוע אם השינויים נשמרו. אפשר לשמור שוב.';

let code: Promise<string> | null = null;
const bundle = () => (code ??= build({
  stdin: { contents: "import './design/boot'; import { loadSession } from './api/session'; import './screens/schedule-editor'; window.__ready = loadSession();", resolveDir: SRC, loader: 'ts' },
  bundle: true, write: false, format: 'esm', platform: 'browser', target: 'es2022', tsconfig: path.join(SRC, '../tsconfig.json'), logLevel: 'error',
  loader: { '.glb': 'empty', '.png': 'empty', '.jpg': 'empty', '.svg': 'text', '.css': 'text', '.woff2': 'empty', '.hdr': 'empty', '.ktx2': 'empty', '.wasm': 'empty' },
  define: { 'import.meta.env.BASE_URL': '"/app/"', 'import.meta.env.DEV': 'false', __ARX_BUILD__: '"test"' },
}).then((r) => r.outputFiles[0].text));

/** What the server does with the next save: answers, does it and is silent, does it and does not know that it did, or never gets it. `check`: the check before it. `lost`: what it did
 * without knowing; asked for the same schedule under another id it finds that one (`_same_create` of the server). */
interface Server { save: 'answers' | 'done, silent' | 'done, not known' | 'never got it'; lost: { draft: string; answer: unknown }[]; check: 'answers' | 'silent'; keys: string[]; done: Map<string, Promise<unknown>>; store: ScheduleDemoStore }
async function boot(page: Page): Promise<Server> {
  const js = await bundle();
  const s: Server = { save: 'answers', check: 'answers', keys: [], lost: [], done: new Map(), store: new ScheduleDemoStore() };
  const json = (r: Route, b: unknown, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(b) });
  await page.clock.install({ time: new Date('2026-10-05T09:00:00Z') });
  await page.routeWebSocket(/.*/, () => undefined);
  await page.route(`${ORIGIN}/**`, async (r) => {
    const { pathname } = new URL(r.request().url()), method = r.request().method();
    if (pathname === '/app/') return r.fulfill({ contentType: 'text/html; charset=utf-8', body: '<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><script type="module" src="app.js"></script></head><body></body></html>' });
    if (pathname === '/app/app.js') return r.fulfill({ contentType: 'text/javascript; charset=utf-8', body: js });
    if (!pathname.startsWith(V1)) return json(r, {}, 404);
    const p = pathname.slice(V1.length);
    if (p === 'me') return json(r, { channel: 'local', remote: null, user: { id: 'u-test', username: 'u-test', display_name: 'בודק', source: 'ingress' }, active: true, bindings: [], permissions_installation: PERMS, permissions_any: PERMS, has_access: true, permission_revision: 1, permissions_fingerprint: 'fp', permissions_changed: false, bootstrap_state: 'done', mode: 'full' });
    const body = (method === 'GET' ? {} : r.request().postDataJSON()) as { draft: never; enabled: boolean; base_revision: string; client_request_id: string };
    const id = p.split('/')[1] ?? '';
    try {
      if (p === 'schedules/status') return json(r, await s.store.status());
      if (p === 'schedules/catalog') return json(r, await s.store.catalog({}));
      if (p === 'schedules/preview') return s.check === 'silent' ? undefined : json(r, await s.store.preview(body.draft, null, 5));
      if (p === 'schedules' && method === 'GET') return json(r, await s.store.list({ limit: 500 }));
      if (p === 'schedules' || (/^schedules\/[0-9a-f]{6}$/.test(p) && method === 'PUT')) {
        const key = body.client_request_id, how = s.save, text = JSON.stringify(body.draft);
        s.keys.push(key);
        if (how === 'never got it') return undefined;
        if (!s.done.has(key)) s.done.set(key, (async () => {
          const answer = p !== 'schedules' ? await s.store.update(id, body.draft, body.base_revision, true) : s.lost.find((x) => x.draft === text)?.answer ?? (await s.store.create(body.draft, body.enabled, true));
          if (how !== 'done, not known') return answer;
          s.lost.push({ draft: text, answer });
          return { status: 'unknown', op_id: 'op1', message: '' };
        })());
        const answer = await s.done.get(key);
        return how === 'answers' ? json(r, answer, p === 'schedules' ? 201 : 200) : undefined;
      }
      if (/^schedules\/[0-9a-f]{6}$/.test(p)) return json(r, await s.store.get(id));
    } catch (e) {
      if (e instanceof ApiError) return json(r, e.body, e.status);
      throw e;
    }
    return json(r, { code: 'not_found', user_message: 'x', retryable: false, correlation_id: '', details: {} }, 404);
  });
  await page.goto(`${ORIGIN}/app/`);
  await page.waitForFunction(() => '__ready' in window, undefined, { timeout: 45_000 });
  await page.evaluate(() => (window as unknown as { __ready: Promise<unknown> }).__ready);
  return s;
}
async function editor(page: Page, id = ''): Promise<Locator> {
  await page.evaluate((id) => document.body.append(Object.assign(document.createElement('schedule-editor'), id ? { scheduleId: id } : { template: 'ac' })), id);
  const ed = page.locator('schedule-editor');
  await expect(ed.locator('[data-editor-name]')).toBeAttached();
  if (!id) {
    const picker = ed.locator('schedule-entity-picker');
    await picker.locator('[data-picker-item="climate.offices"] input').check();
    await picker.locator('[data-picker-ok]').click();
    await expect(ed.locator('[data-validation-status]')).toContainText('תקין');
  }
  const settings = ed.locator('[data-phone-tab="settings"]'); // on a phone the name is on a tab of its own
  if (await settings.isVisible()) await settings.click();
  return ed;
}
const name = (ed: Locator) => ed.locator('[data-editor-name]');
const press = (ed: Locator) => ed.locator('[data-editor-save]').click();
const named = async (s: Server, n: string) => (await s.store.list({ limit: 500 })).items.filter((x) => x.name === n).length;
const count = async (s: Server) => (await s.store.list({ limit: 500 })).items.length;
const made = (page: Page) => expect.poll(() => page.evaluate(() => location.hash)).toMatch(/^#\/devices\/schedules\/[0-9a-f]{6}/);
/** The save is on its way and the editor takes no changes; the time that it waits goes by. */
async function wait(page: Page, ed: Locator, ms = 61_000) {
  await expect(ed.locator('.layout')).toHaveAttribute('inert', '');
  await page.clock.fastForward(ms);
}
const isOpen = (ed: Locator) => expect(ed.locator('.layout'), 'the editor is open again').not.toHaveAttribute('inert', '');

for (const save of ['done, silent', 'never got it'] as const)
  for (const changed of [false, true])
    test(`a new schedule without an answer (${save})${changed ? ', then changed' : ''}: the editor opens and says so, and the next press leaves one schedule`, async ({ page }) => {
      const s = await boot(page), ed = await editor(page), before = await count(s);
      await name(ed).fill('מיזוג בוקר');
      s.save = save;
      await press(ed);
      await expect.poll(() => s.keys.length).toBe(1);
      await wait(page, ed);
      await isOpen(ed);
      await expect(ed.locator('[data-save-unsure]')).toHaveText(NEW);
      await expect(ed.locator('[data-save-error], [data-note]')).toHaveCount(0);
      if (changed) await name(ed).fill('מיזוג ערב');
      s.save = 'answers';
      await press(ed);
      await made(page);
      expect(s.keys[1], 'the same save').toBe(s.keys[0]);
      expect(await count(s), 'one schedule was made').toBe(before + 1);
      expect(await named(s, changed ? 'מיזוג ערב' : 'מיזוג בוקר'), 'with what is on the screen').toBe(1);
      await expect(ed.locator('[data-save-unsure]')).toHaveCount(0);
    });

for (const changed of [false, true])
  test(`a new schedule without an answer that the server does not know of either${changed ? ', then changed' : ''}: still one schedule`, async ({ page }) => {
    const s = await boot(page), ed = await editor(page), before = await count(s);
    await name(ed).fill('מיזוג בוקר');
    s.save = 'done, not known';
    await press(ed);
    await expect.poll(() => s.keys.length).toBe(1);
    await wait(page, ed);
    await expect(ed.locator('[data-save-unsure]')).toHaveText(NEW);
    if (changed) await name(ed).fill('מיזוג ערב');
    s.save = 'answers';
    await press(ed);
    await expect(ed.locator('[data-save-unsure]')).toHaveText('לא ידוע אם התזמון נקבע. כדאי לבדוק ברשימה.');
    await isOpen(ed);
    await press(ed);
    await made(page);
    expect(await count(s), 'one schedule was made').toBe(before + 1);
    expect(await named(s, changed ? 'מיזוג ערב' : 'מיזוג בוקר')).toBe(1);
  });

test('a change without an answer: the next press ends it, and it is not called a change by somebody else', async ({ page }) => {
  const s = await boot(page), ed = await editor(page, '5a13f2');
  await name(ed).fill('שם חדש');
  s.save = 'done, silent';
  await press(ed);
  await expect.poll(() => s.keys.length).toBe(1);
  await wait(page, ed);
  await isOpen(ed);
  await expect(ed.locator('[data-save-unsure]')).toHaveText(CHANGE);
  s.save = 'answers';
  await press(ed);
  await expect(ed.locator('[data-note]')).toHaveText('השינויים נשמרו.');
  await expect(ed.locator('[data-conflict-banner], [data-save-unsure]')).toHaveCount(0);
  expect(new Set(s.keys).size).toBe(1);
  expect(await named(s, 'שם חדש')).toBe(1);
});

test('the check before the save gets no answer: the editor opens, nothing was sent, and it is not called unknown', async ({ page }) => {
  const s = await boot(page), ed = await editor(page, '5a13f2');
  await name(ed).fill('שם חדש');
  s.check = 'silent';
  await press(ed);
  await wait(page, ed, 31_000);
  await isOpen(ed);
  await expect(ed.locator('[data-save-error]')).toBeVisible();
  await expect(ed.locator('[data-save-unsure]')).toHaveCount(0);
  expect(s.keys).toEqual([]);
});

const refused = (c: string, status = 409, outcome = '') => new ApiError(status, { code: c, user_message: c, retryable: false, correlation_id: '', details: outcome ? { outcome } : {} });
/** What each sending is sent with when it ends as `ends` says: the place of the first one with the same id, and what is saved under it. */
async function sends(ends: (Error | null)[], bodies: string[] = [], settle = true): Promise<string> {
  const saves = new SameSave<string>(), ids: string[] = [], seen: string[] = [], left = [...ends];
  for (let i = 0; left.length; i++) await saves.send(bodies[i] ?? 'a', async (id, first, changed) => {
    ids.push(id);
    seen.push(`${ids.indexOf(id)}${first}${changed ? '+' : ''}`);
    const e = left.shift();
    if (e) throw e;
  }, settle).catch(() => undefined);
  return seen.join(' ');
}
const silent = () => new ApiUnreachable('timeout'), lost = () => refused('scheduler_timeout', 504, 'unknown');
test('which save goes again, and under which id', async () => {
  expect(await sends([silent(), refused('op_pending'), null, null]), 'the same until it is known; then a save is a new one').toBe('0a 0a 0a 3a');
  expect(await sends([silent(), refused('op_failed'), null], ['a', 'b']), 'it was not done: sent anew at once').toBe('0a 0a+ 2b');
  expect(await sends([lost(), null]), 'the server looks for that one itself, by what it is').toBe('0a 1a');
  expect(await sends([silent(), lost(), null], ['a', 'b', 'b'])).toBe('0a 0a+ 2a+');
  expect(await sends([refused('validation', 422), null])).toBe('0a 1a');
  expect(await sends([silent(), silent(), null], ['a', 'b', 'a']), 'the change may have been written: it is written again').toBe('0a 0a+ 0a+');
  expect(await sends([silent(), null], ['a', 'b'], false), 'a change of a schedule that changed since is a new save').toBe('0a 1b');
});
