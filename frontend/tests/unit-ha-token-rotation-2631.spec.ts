import { test, expect, type BrowserContext, type Frame, type Page } from '@playwright/test';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

// HA-TOKEN-ROTATION-2631 (HA 2027.1 early scan, row 2): from HA 2027.1 (home-assistant/core#195110) the answer to a refresh
// (`/auth/token`, grant_type=refresh_token) carries `refresh_token`, and clients must store it - the same token for now, a rotated one
// once HA rotates refresh tokens. arx/auth.ts is bundled as it is (esbuild) and run on mocked same-origin pages; the sign-in service is
// a fake (below) in three modes, the Arx session exchange is mocked. No real HA, no real tokens.
//   legacy = HA up to 2026.12: a refresh answer has no refresh_token
//   same   = HA 2027.1: the same refresh token comes back
//   rotate = the announced rotation, strict: each refresh token is accepted ONCE, its successor comes back, a spent one is invalid_grant
// Covered: no refresh_token (unchanged); a returned one stored in the same write as the access token, seeded into HA's entry and used
// next time; concurrent refreshes in one page (one token request) and in two tabs (with the Web Lock: one token request; without it:
// the refused tab adopts the winner's token); the WisKey frame (HA's own page) rotating our token; a refresh that meets the second
// factor (memory only, no revoke of the replaced token); the server unreachable right after a rotation; a storage write that fails.
//   npx playwright test -c playwright.unit.config.ts tests/unit-ha-token-rotation-2631.spec.ts

const HERE = path.dirname(fileURLToPath(import.meta.url));
/** Not a secure context: no Web Locks (navigator.locks is [SecureContext]). */
const PLAIN = 'http://arx.test';
/** A secure context (a *.localhost host is potentially trustworthy): Web Locks, as on the HTTPS remote channel. */
const SECURE = 'http://arx.localhost';
const KEY = 'arx.auth.v1';
const HASS = 'hassTokens';

test.use({ serviceWorkers: 'block' });

let bundled = '';
async function bundle(): Promise<string> {
  if (bundled) return bundled;
  const out = await build({
    stdin: { contents: "import * as A from './auth';\n(window as unknown as { ArxAuth: typeof A }).ArxAuth = A;\n", resolveDir: path.join(HERE, '../src/arx'), loader: 'ts' },
    bundle: true, write: false, format: 'esm', platform: 'browser', target: 'es2022',
  });
  bundled = out.outputFiles[0].text;
  return bundled;
}

type Mode = 'legacy' | 'same' | 'rotate';

/** The fake sign-in service (`/auth/token`) and Arx session exchange. */
class Fake {
  live = new Set<string>(['REFRESH-1']);
  n = 1;
  /** The refresh tokens presented to the token endpoint, in arrival order. */
  used: string[] = [];
  refused: string[] = [];
  revoked: string[] = [];
  delayMs = 0;
  session: 200 | 'second_factor' | 'abort' = 200;
  exchanges: string[] = [];
  constructor(public mode: Mode) {}

  /** Decided on arrival (a parallel request with the same token is refused once the first one spent it); answered after delayMs. */
  token(form: URLSearchParams): { status: number; body: Record<string, unknown> } {
    if (form.get('action') === 'revoke') {
      const tok = form.get('token') ?? '';
      this.revoked.push(tok);
      this.live.delete(tok);
      return { status: 200, body: {} };
    }
    if (form.get('grant_type') !== 'refresh_token') return { status: 400, body: { error: 'unsupported_grant_type' } };
    const rt = form.get('refresh_token') ?? '';
    this.used.push(rt);
    if (!this.live.has(rt)) {
      this.refused.push(rt);
      return { status: 400, body: { error: 'invalid_grant' } };
    }
    const n = ++this.n;
    const body: Record<string, unknown> = { access_token: `ACCESS-${n}`, expires_in: 1800, token_type: 'Bearer' };
    if (this.mode === 'same') body.refresh_token = rt;
    if (this.mode === 'rotate') {
      this.live.delete(rt);
      this.live.add(`REFRESH-${n}`);
      body.refresh_token = `REFRESH-${n}`;
    }
    return { status: 200, body };
  }
}

const PAGE_HTML = '<!doctype html><html><head><title>t</title></head><body></body></html>';

async function serve(context: BrowserContext, origin: string, fake: Fake): Promise<void> {
  await context.route(`${origin}/**`, async (route) => {
    const req = route.request();
    const p = new URL(req.url()).pathname;
    if (p === '/arx/' || p === '/frame/') return route.fulfill({ contentType: 'text/html', body: PAGE_HTML });
    if (p === '/auth/token') {
      const answer = fake.token(new URLSearchParams(req.postData() ?? ''));
      if (fake.delayMs) await new Promise((r) => setTimeout(r, fake.delayMs));
      return route.fulfill({ status: answer.status, contentType: 'application/json', body: JSON.stringify(answer.body) });
    }
    if (p === '/arx/api/v1/auth/session' && req.method() === 'POST') {
      fake.exchanges.push((req.headers().authorization ?? '').replace('Bearer ', ''));
      if (fake.session === 'abort') return route.abort('internetdisconnected');
      if (fake.session === 'second_factor') {
        return route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ code: 'second_factor_required', user_message: 'x', details: {} }) });
      }
      return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ user: { id: 'u1', username: 'dana', display_name: 'דנה' }, session_expires_in: 1800 }) });
    }
    return route.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
  });
}

/** Write the stored sign-in (REFRESH-1) and HA's seed of it; `left` = ms until the access token's end. */
async function seedStored(page: Page, origin: string, left: number): Promise<void> {
  await page.evaluate(([o, ms, key, hass]) => {
    const t = { hassUrl: o, clientId: `${o}/arx/`, access_token: 'ACCESS-1', refresh_token: 'REFRESH-1', expires: Date.now() + Number(ms), expires_in: 1800, user_id: 'u1' };
    window.localStorage.setItem(String(key), JSON.stringify(t));
    window.localStorage.setItem(String(hass), JSON.stringify({ hassUrl: o, clientId: t.clientId, expires: t.expires, refresh_token: t.refresh_token, access_token: t.access_token, expires_in: 1800 }));
  }, [origin, left, KEY, HASS] as const);
}

async function load(page: Page): Promise<void> {
  await page.addScriptTag({ content: await bundle(), type: 'module' });
  await page.waitForFunction(() => 'ArxAuth' in window);
}

/** A page of the remote channel with the bundle loaded; `left` writes the stored sign-in first (null = keep what is stored). */
async function open(page: Page, origin: string, left: number | null): Promise<string[]> {
  const logs: string[] = [];
  page.on('console', (m) => logs.push(m.text()));
  await page.goto(`${origin}/arx/`);
  if (left !== null) await seedStored(page, origin, left);
  await load(page);
  return logs;
}

type Auth = { refreshOutcome(): Promise<string>; refreshNow(): Promise<boolean>; resume(): Promise<string>; hasPendingSecondFactor(): boolean; completeSecondFactor(c: string): Promise<unknown>; takeSignOutReason(): string | null };
const auth = (page: Page, call: (A: Auth) => Promise<unknown> | unknown) =>
  page.evaluate(`(${call.toString()})(window.ArxAuth)`);
const refresh = (page: Page) => page.evaluate(() => (window as unknown as { ArxAuth: Auth }).ArxAuth.refreshOutcome());
const resume = (page: Page) => page.evaluate(() => (window as unknown as { ArxAuth: Auth }).ArxAuth.resume());
const entry = (page: Page, key: string = KEY) => page.evaluate((k) => JSON.parse(window.localStorage.getItem(k) ?? 'null') as Record<string, string | number> | null, key);
const NEAR = 60_000; // the access token is near its end: resume() refreshes
const FRESH = 20 * 60_000; // still fresh: resume() only exchanges

/** No token value anywhere in the console (HA-TOKEN-ROTATION-2631: "never log it"). */
function noTokensLogged(logs: string[]): void {
  for (const line of logs) expect(line).not.toMatch(/REFRESH-\d|ACCESS-\d/);
}

for (const mode of ['legacy', 'same'] as const) {
  test(`${mode}: a refresh ${mode === 'legacy' ? 'without' : 'with the same'} refresh_token keeps the stored token (no change)`, async ({ page, context }) => {
    const fake = new Fake(mode);
    await serve(context, PLAIN, fake);
    const logs = await open(page, PLAIN, NEAR);
    expect(await refresh(page)).toBe('ok');
    const e = await entry(page);
    expect(e?.refresh_token).toBe('REFRESH-1');
    expect(e?.access_token).toBe('ACCESS-2');
    const seed = await entry(page, HASS);
    expect(seed?.refresh_token).toBe('REFRESH-1');
    expect(seed?.access_token).toBe('ACCESS-2');
    expect(await refresh(page)).toBe('ok');
    expect(fake.used).toEqual(['REFRESH-1', 'REFRESH-1']);
    expect(fake.revoked).toEqual([]);
    noTokensLogged(logs);
  });
}

test('rotate: the returned refresh token replaces the stored one in the same write, is seeded into HA\'s entry and used next time', async ({ page, context }) => {
  const fake = new Fake('rotate');
  await serve(context, PLAIN, fake);
  const logs = await open(page, PLAIN, NEAR);
  expect(await refresh(page)).toBe('ok');
  const e = await entry(page);
  expect([e?.refresh_token, e?.access_token]).toEqual(['REFRESH-2', 'ACCESS-2']);
  const seed = await entry(page, HASS);
  expect([seed?.refresh_token, seed?.access_token]).toEqual(['REFRESH-2', 'ACCESS-2']); // still "ours": it held the token just replaced
  expect(Object.keys(seed ?? {}).sort()).toEqual(['access_token', 'clientId', 'expires', 'expires_in', 'hassUrl', 'refresh_token']);
  expect(await refresh(page)).toBe('ok');
  expect(fake.used).toEqual(['REFRESH-1', 'REFRESH-2']);
  expect((await entry(page))?.refresh_token).toBe('REFRESH-3');
  expect(fake.refused).toEqual([]);
  expect(fake.revoked).toEqual([]);
  noTokensLogged(logs);
});

test('rotate: a later sign-in in HA\'s own page (another client id, another token) is never overwritten', async ({ page, context }) => {
  const fake = new Fake('rotate');
  await serve(context, PLAIN, fake);
  await open(page, PLAIN, NEAR);
  await page.evaluate((hass) => window.localStorage.setItem(hass, JSON.stringify({ hassUrl: 'x', clientId: 'http://arx.test/', expires: 1, refresh_token: 'HA-OWN-UI', access_token: 'HA-OWN-ACCESS', expires_in: 1800 })), HASS);
  expect(await refresh(page)).toBe('ok');
  expect((await entry(page, HASS))?.refresh_token).toBe('HA-OWN-UI');
  expect((await entry(page))?.refresh_token).toBe('REFRESH-2');
});

test('rotate: concurrent refreshes in one page are single-flight - one token request, every caller renewed', async ({ page, context }) => {
  const fake = new Fake('rotate');
  fake.delayMs = 200;
  await serve(context, PLAIN, fake);
  await open(page, PLAIN, NEAR);
  const r = await page.evaluate(() => {
    const A = (window as unknown as { ArxAuth: Auth }).ArxAuth;
    return Promise.all([A.refreshOutcome(), A.refreshOutcome(), A.refreshNow()]);
  });
  expect(r).toEqual(['ok', 'ok', true]);
  expect(fake.used).toEqual(['REFRESH-1']);
  expect((await entry(page))?.refresh_token).toBe('REFRESH-2');
});

test('rotate: two tabs refreshing at once with the Web Lock - one token request, the second tab adopts the first one\'s token', async ({ context }) => {
  const fake = new Fake('rotate');
  fake.delayMs = 200;
  await serve(context, SECURE, fake);
  const a = await context.newPage();
  const b = await context.newPage();
  await open(a, SECURE, FRESH);
  await open(b, SECURE, null);
  expect(await a.evaluate(() => window.isSecureContext && 'locks' in navigator)).toBe(true);
  expect([await resume(a), await resume(b)]).toEqual(['ok', 'ok']); // both tabs run, holding REFRESH-1
  const [ra, rb] = await Promise.all([refresh(a), refresh(b)]);
  expect([ra, rb]).toEqual(['ok', 'ok']);
  expect(fake.used).toEqual(['REFRESH-1']); // the waiting tab found the renewed entry and spent no token
  expect(fake.refused).toEqual([]);
  expect((await entry(a))?.refresh_token).toBe('REFRESH-2');
  // both tabs now hold the newest token: each next refresh presents it (no tab falls back to a spent one)
  expect(await refresh(b)).toBe('ok');
  expect(fake.used.at(-1)).toBe('REFRESH-2');
  await expect.poll(async () => (await entry(a))?.refresh_token).toBe('REFRESH-3');
  expect(await refresh(a)).toBe('ok');
  expect(fake.used.at(-1)).toBe('REFRESH-3');
  expect(fake.refused).toEqual([]);
  expect(fake.revoked).toEqual([]);
});

test('rotate: two tabs without Web Locks - the refused tab adopts the winner\'s token and stays signed in', async ({ context }) => {
  const fake = new Fake('rotate');
  fake.delayMs = 200;
  await serve(context, PLAIN, fake);
  const a = await context.newPage();
  const b = await context.newPage();
  await open(a, PLAIN, FRESH);
  await open(b, PLAIN, null);
  expect(await a.evaluate(() => 'locks' in navigator)).toBe(false);
  expect([await resume(a), await resume(b)]).toEqual(['ok', 'ok']);
  const [ra, rb] = await Promise.all([refresh(a), refresh(b)]);
  expect([ra, rb]).toEqual(['ok', 'ok']);
  expect(fake.used).toEqual(['REFRESH-1', 'REFRESH-1']);
  expect(fake.refused).toEqual(['REFRESH-1']); // one of them lost the race ...
  expect((await entry(a))?.refresh_token).toBe('REFRESH-2'); // ... and the stored sign-in survived it
  expect(await refresh(a)).toBe('ok');
  expect(await refresh(b)).toBe('ok');
  expect(fake.refused).toEqual(['REFRESH-1']);
  expect(fake.used.slice(2)).toEqual(['REFRESH-2', 'REFRESH-3']);
});

/** What HA's own page (home-assistant-js-websocket in the WisKey frame) does: refresh with the seed's token, store the answer. */
async function frameRefresh(frame: Frame, write: boolean): Promise<string> {
  return frame.evaluate(async ([hass, doWrite]) => {
    const cur = JSON.parse(window.localStorage.getItem(String(hass)) ?? '{}') as Record<string, unknown>;
    const res = await fetch('/auth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: String(cur.refresh_token), client_id: String(cur.clientId) }).toString(),
    });
    if (!res.ok) return 'refused';
    const d = (await res.json()) as Record<string, unknown>;
    const next = { ...cur, access_token: d.access_token, expires: Date.now() + Number(d.expires_in) * 1000, expires_in: d.expires_in, refresh_token: d.refresh_token ?? cur.refresh_token };
    (window as unknown as { __next: string }).__next = JSON.stringify(next);
    if (doWrite) window.localStorage.setItem(String(hass), JSON.stringify(next));
    return 'ok';
  }, [HASS, write] as const);
}

async function withFrame(page: Page, origin: string): Promise<Frame> {
  await page.evaluate((o) => new Promise<void>((resolve) => {
    const f = document.createElement('iframe');
    f.src = `${o}/frame/`;
    f.onload = () => resolve();
    document.body.appendChild(f);
  }), origin);
  const frame = page.frames().find((f) => f.url().endsWith('/frame/'));
  if (!frame) throw new Error('no frame');
  return frame;
}

test('rotate: the WisKey frame (HA\'s own page) refreshing our token - Arx adopts the rotated token from HA\'s entry', async ({ page, context }) => {
  const fake = new Fake('rotate');
  await serve(context, SECURE, fake);
  await open(page, SECURE, FRESH);
  expect(await resume(page)).toBe('ok');
  const frame = await withFrame(page, SECURE);
  expect(await frameRefresh(frame, true)).toBe('ok');
  await expect.poll(async () => (await entry(page))?.refresh_token).toBe('REFRESH-2');
  expect(await refresh(page)).toBe('ok');
  expect(fake.used).toEqual(['REFRESH-1', 'REFRESH-2']);
  expect(fake.refused).toEqual([]);
});

test('rotate: Arx refused because the WisKey frame spent the token a moment earlier - it waits for the frame\'s token and stays signed in', async ({ page, context }) => {
  const fake = new Fake('rotate');
  await serve(context, SECURE, fake);
  await open(page, SECURE, FRESH);
  expect(await resume(page)).toBe('ok');
  const frame = await withFrame(page, SECURE);
  expect(await frameRefresh(frame, false)).toBe('ok'); // the frame spent REFRESH-1; its write is still to come
  const pending = refresh(page); // Arx presents the spent REFRESH-1 (the frame takes no Arx lock)
  await expect.poll(() => fake.refused, { intervals: [20] }).toEqual(['REFRESH-1']); // Arx now waits up to 1 s for a newer token
  await frame.evaluate((hass) => window.localStorage.setItem(String(hass), (window as unknown as { __next: string }).__next), HASS);
  expect(await pending).toBe('ok');
  expect((await entry(page))?.refresh_token).toBe('REFRESH-2');
  expect(fake.revoked).toEqual([]);
});

test('rotate: a refresh that meets the second factor keeps the rotated token in memory only; answering it does not revoke the token it replaced', async ({ page, context }) => {
  const fake = new Fake('rotate');
  fake.session = 'second_factor';
  await serve(context, PLAIN, fake);
  await open(page, PLAIN, NEAR);
  expect(await refresh(page)).toBe('ended');
  expect(await auth(page, (A) => A.hasPendingSecondFactor())).toBe(true);
  const dump = await page.evaluate(() => JSON.stringify([{ ...window.localStorage }, { ...window.sessionStorage }]));
  expect(dump).not.toContain('REFRESH-2'); // security review 2.2.0 I3: tokens that have not passed the Arx factor stay out of storage
  expect(dump).not.toContain('ACCESS-2');
  expect(dump).toContain('REFRESH-1');
  fake.session = 200;
  await auth(page, (A) => A.completeSecondFactor('123456'));
  expect((await entry(page))?.refresh_token).toBe('REFRESH-2');
  expect(fake.revoked).toEqual([]); // the same sign-in, rotated - never revoked as if it were an older one
});

test('rotate: the server unreachable right after a rotation - the new token is held in memory (not stored) and the retry uses it', async ({ page, context }) => {
  const fake = new Fake('rotate');
  fake.session = 'abort';
  await serve(context, PLAIN, fake);
  await open(page, PLAIN, NEAR);
  expect(await refresh(page)).toBe('retry');
  const e = await entry(page);
  expect([e?.refresh_token, e?.access_token]).toEqual(['REFRESH-1', 'ACCESS-1']); // nothing unconfirmed in storage
  fake.session = 200;
  expect(await refresh(page)).toBe('ok');
  expect(fake.used).toEqual(['REFRESH-1', 'REFRESH-2']); // not the spent REFRESH-1
  expect((await entry(page))?.refresh_token).toBe('REFRESH-3');
});

test('rotate: a storage write that fails keeps the session (memory), says so without the token, retries the write; an end it causes is named', async ({ page, context }) => {
  const fake = new Fake('rotate');
  await serve(context, PLAIN, fake);
  const logs = await open(page, PLAIN, FRESH);
  expect(await resume(page)).toBe('ok');
  await page.evaluate((key) => {
    const w = window as unknown as { __block: boolean };
    w.__block = true;
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k: string, v: string) {
      if (w.__block && k === key) throw new DOMException('full', 'QuotaExceededError');
      return orig.call(this, k, v);
    };
  }, KEY);
  expect(await refresh(page)).toBe('ok'); // the session goes on
  expect((await entry(page))?.refresh_token).toBe('REFRESH-1'); // the write was refused
  expect(await page.evaluate(() => window.sessionStorage.getItem('arx.unsaved'))).toBe('1');
  expect(logs.filter((l) => l.includes('could not save the sign-in'))).toHaveLength(1);
  expect(await refresh(page)).toBe('ok'); // memory holds the live token: this refresh presents it
  expect(fake.used).toEqual(['REFRESH-1', 'REFRESH-2']);
  expect(logs.filter((l) => l.includes('could not save the sign-in'))).toHaveLength(1); // said once, not on every refresh
  await page.evaluate(() => {
    (window as unknown as { __block: boolean }).__block = false;
    window.dispatchEvent(new Event('pagehide'));
  });
  expect((await entry(page))?.refresh_token).toBe('REFRESH-3'); // written again once the browser allowed it
  expect(await page.evaluate(() => window.sessionStorage.getItem('arx.unsaved'))).toBeNull();
  noTokensLogged(logs);

  // the write keeps failing and the page is reloaded: the stored (spent) token is refused - the sign-in page names the cause
  await page.evaluate(() => {
    (window as unknown as { __block: boolean }).__block = true;
  });
  expect(await refresh(page)).toBe('ok');
  expect((await entry(page))?.refresh_token).toBe('REFRESH-3');
  await page.reload();
  await load(page);
  expect(await resume(page)).toBe('ok'); // the stored access token still works ...
  await page.evaluate((key) => {
    const e = JSON.parse(window.localStorage.getItem(key) ?? '{}') as Record<string, number>;
    window.localStorage.setItem(key, JSON.stringify({ ...e, expires: Date.now() + 60_000 }));
  }, KEY);
  expect(await page.evaluate(() => (window as unknown as { ArxAuth: Auth }).ArxAuth.resume())).toBe('ended'); // ... its refresh token is spent
  expect(await auth(page, (A) => A.takeSignOutReason())).toBe('unsaved');
});
