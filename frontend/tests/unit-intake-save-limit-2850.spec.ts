import { expect, test, type Page } from '@playwright/test';
import { build } from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// INTAKE-SAVE-LIMIT-2850 (docs/changes/INTAKE-SAVE-LIMIT-2850.md): an edit or a decision in the approval queue waits 20 seconds for its answer. When none came the
// request is read once: it was saved, or it is not known whether it was saved. The real component on a mocked page; nothing is ever sent twice.
test.use({ serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem' });
test.setTimeout(90_000);

const SRC = path.join(path.dirname(fileURLToPath(import.meta.url)), '../src');
const ORIGIN = 'http://arx.test';
const AT = '2026-12-28T09:00:00Z';
const UNKNOWN = 'לא ידוע אם נשמר';
const SIZES = [{ name: 'phone', width: 390, height: 844 }, { name: 'tablet', width: 1024, height: 768 }, { name: 'desktop', width: 1440, height: 900 }];
const ME = {
  user: { id: 'u-1', username: 'user1', display_name: 'משתמש 1', source: 'ingress' }, channel: 'local', remote: null, active: true, bindings: [], permissions_installation: ['tickets.manage'],
  permissions_any: ['tickets.manage'], has_access: true, permission_revision: 1, permissions_fingerprint: 'fp', permissions_changed: false, bootstrap_state: 'done', mode: 'full',
};

let code: Promise<string> | null = null;
const bundle = () => (code ??= build({
  stdin: { contents: "import './design/boot'; import * as S from './api/session'; import './tickets/intake-queue'; Object.assign(window, { S });", resolveDir: SRC, loader: 'ts', sourcefile: 'app.ts' },
  bundle: true, write: false, format: 'esm', platform: 'browser', target: 'es2022', tsconfig: path.join(SRC, '../tsconfig.json'), logLevel: 'error',
  loader: { '.glb': 'empty', '.png': 'empty', '.jpg': 'empty', '.svg': 'text', '.css': 'text', '.woff2': 'empty', '.hdr': 'empty', '.ktx2': 'empty', '.wasm': 'empty' },
  define: { 'import.meta.env.BASE_URL': '"/app/"', 'import.meta.env.DEV': 'false', __ARX_BUILD__: '"test"' },
}).then((r) => r.outputFiles[0].text));

/** `answer`: 'never' - no answer comes; 'lost' - the link drops; 'now'. `done`: the server did carry it out. `stale`: this many saves are refused first. */
interface Site { answer: 'now' | 'never' | 'lost'; done: boolean; read: 'now' | 'never'; stale: number; state: string; revision: number; edited: Record<string, string | null>; sent: string[]; reads: number }

async function open(page: Page, size: (typeof SIZES)[number], first: Partial<Site> = {}): Promise<Site> {
  const s: Site = { answer: 'now', done: true, read: 'now', stale: 0, state: 'open', revision: 1, edited: {}, sent: [], reads: 0, ...first };
  const none = { value: null, confidence: 'none', evidence: [] };
  const draft = () => ({
    id: 'i1', state: s.state, revision: s.revision, received_at: AT, last_message_at: AT, message_count: 1, urgency: 'normal', flags: [], first_line: 'המזגן מטפטף', ticket_id: null, reject_reason: null,
    requester: { name: 'גיא', org: '', phone_masked: '052•••0000' }, department_id: 'd1', category_id: null, text: 'המזגן מטפטף', edited: s.edited, duplicates: { drafts: [], ticket_numbers: [] },
    suggestion: { department_id: 'd1', category: { ...none, candidates: [] }, location: none, place: { ...none, text: 'לובי' }, urgency: { value: 'normal', confidence: 'low', evidence: [] }, title: 'מזגן', flags: [] },
  });
  const js = await bundle();
  await page.setViewportSize(size);
  await page.clock.install({ time: new Date(AT) });
  await page.routeWebSocket(/.*/, () => undefined);
  await page.route(`${ORIGIN}/**`, async (r) => {
    const req = r.request();
    const p = new URL(req.url()).pathname.replace(/^\/app\/(api\/v1\/)?/, '');
    const json = (body: unknown, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) }).catch(() => undefined);
    if (!p) return r.fulfill({ contentType: 'text/html; charset=utf-8', body: '<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><script type="module" src="app.js"></script></head><body></body></html>' });
    if (p === 'app.js') return r.fulfill({ contentType: 'text/javascript; charset=utf-8', body: js });
    if (p === 'me') return json(ME);
    if (p === 'tickets/intake/summary') return json({ open: s.state === 'open' ? 1 : 0, can: true, enabled: true });
    if (p === 'tickets/intake/drafts') return json({ drafts: s.state === 'open' ? [draft()] : [], total: s.state === 'open' ? 1 : 0, enabled: true });
    if (p === 'tickets/meta') return json({ departments: [{ id: 'd1', name: 'אחזקה', categories: [] }] });
    const act = /^tickets\/intake\/drafts\/i1(?:\/(approve|merge|reject))?$/.exec(p);
    if (!act) return json({ code: 'not_found', user_message: 'x', retryable: false, correlation_id: 'c', details: {} }, 404);
    if (req.method() === 'GET') {
      s.reads += 1;
      return s.read === 'never' ? undefined : json(draft());
    }
    s.sent.push(act[1] ?? 'edit');
    if (s.stale > 0) {
      s.stale -= 1;
      s.revision += 1;
      return json({ code: 'draft_changed', user_message: 'x', retryable: false, correlation_id: 'c', details: {} }, 409);
    }
    if (s.done) {
      s.revision += 1;
      if (act[1]) s.state = { approve: 'approved', merge: 'merged', reject: 'rejected' }[act[1]]!;
      else s.edited = { ...s.edited, ...(req.postDataJSON() as { values: Record<string, string | null> }).values };
    }
    if (s.answer === 'never') return undefined;
    if (s.answer === 'lost') return r.abort('connectionreset');
    return json(act[1] === 'approve' ? { ticket_id: 't1', number: 12, reply_queued: false } : act[1] ? { ok: true, blocked: false, ticket_id: 't1' } : draft());
  });
  await page.goto(`${ORIGIN}/app/`);
  await page.waitForFunction(() => 'S' in window, undefined, { timeout: 45_000 });
  await page.evaluate(async () => {
    await (window as unknown as { S: { loadSession(): Promise<unknown> } }).S.loadSession();
    document.body.append(document.createElement('tickets-intake-chip'));
  });
  await page.locator('[data-intake-chip]').click();
  await page.locator('[data-intake-row="i1"]').click();
  await expect(page.locator('[data-intake-detail]')).toBeVisible();
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 5_000);
  s.reads = 0;
  return s;
}

const title = (page: Page) => page.locator('[data-intake-field="title"]');
const error = (page: Page) => page.locator('[data-intake-error]');
async function type(page: Page, text: string) {
  await title(page).fill(text);
  await title(page).blur();
}
const sent = (s: Site, n: number) => expect.poll(() => s.sent.length).toBe(n);
const pass = (page: Page, s: number) => page.clock.runFor(s * 1000);
async function decide(page: Page, what: 'approve' | 'merge' | 'reject') {
  if (what === 'merge') await page.locator('[data-intake-merge-number]').fill('7');
  await page.locator(`[data-intake-${what}]`).click();
  if (what === 'reject') await page.locator('[data-intake-reason="spam"]').click();
}
const STATE = { approve: 'הבקשה נפתחה', merge: 'הפנייה צורפה', reject: 'הפנייה נדחתה' } as const;

for (const size of SIZES) {
  test.describe(size.name, () => {
    test('a field: no answer in 20 seconds and it was saved - the value stands, with no error', async ({ page }) => {
      const s = await open(page, size, { answer: 'never' });
      await type(page, 'מזגן מטפטף');
      await sent(s, 1);
      await pass(page, 19);
      expect(s.reads).toBe(0);
      await pass(page, 2);
      await expect.poll(() => s.reads).toBe(1);
      await expect(page.locator('[data-intake-approve]')).not.toHaveAttribute('disabled');
      await expect(error(page)).toHaveCount(0);
      await expect(title(page)).toHaveValue('מזגן מטפטף');
      expect(s.sent).toEqual(['edit']);
    });

    test('a field: no answer and it was not saved - not known, and the field shows what the server has', async ({ page }) => {
      const s = await open(page, size, { answer: 'never', done: false });
      await type(page, 'מזגן מטפטף');
      await sent(s, 1);
      await pass(page, 21);
      await expect(error(page)).toHaveText(UNKNOWN);
      await expect(title(page)).toHaveValue('מזגן');
      s.answer = 'now';
      s.done = true;
      await type(page, 'מזגן מטפטף'); // he can write it again
      await expect(error(page)).toHaveCount(0);
      expect(s.sent).toEqual(['edit', 'edit']);
    });

    test('a field: the server cannot be read either - not known, 10 seconds later', async ({ page }) => {
      const s = await open(page, size, { answer: 'lost' });
      s.read = 'never';
      await type(page, 'מזגן מטפטף');
      await expect.poll(() => s.reads).toBe(1);
      await expect(error(page)).toHaveCount(0);
      await pass(page, 11);
      await expect(error(page)).toHaveText(UNKNOWN);
      await expect(page.locator('[data-intake-approve]')).not.toHaveAttribute('disabled');
      expect(s.sent).toEqual(['edit']);
    });

    test('a field: the save after "the request changed" gets no answer - the same rule', async ({ page }) => {
      const s = await open(page, size, { answer: 'never', done: false, stale: 1 });
      await type(page, 'מזגן מטפטף');
      await sent(s, 2);
      await pass(page, 21);
      await expect(error(page)).toHaveText(UNKNOWN);
      expect(s.sent).toEqual(['edit', 'edit']);
    });

    test('a request that he left while the save waited stays closed', async ({ page }) => {
      const s = await open(page, size, { answer: 'never' });
      await type(page, 'מזגן מטפטף');
      await sent(s, 1);
      await page.locator('[data-intake-back]').click();
      await pass(page, 21);
      await expect.poll(() => s.reads).toBe(1);
      await expect(page.locator('[data-intake-list]')).toBeVisible();
      await expect(page.locator('[data-intake-detail]')).toHaveCount(0);
    });

    for (const what of ['approve', 'merge', 'reject'] as const) {
      test(`${what}: no answer and it was done - said as done, and it left the queue`, async ({ page }) => {
        const s = await open(page, size, { answer: 'never' });
        await decide(page, what);
        await sent(s, 1);
        await pass(page, 21);
        await expect(page.locator('[data-intake-ok]')).toHaveText(STATE[what]);
        await expect(error(page)).toHaveCount(0);
        await expect(page.locator('[data-intake-empty]')).toBeVisible();
        expect(s.sent).toEqual([what]);
      });

      test(`${what}: no answer and it was not done - not known, the request stays and can be decided`, async ({ page }) => {
        const s = await open(page, size, { answer: 'never', done: false });
        await decide(page, what);
        await sent(s, 1);
        await pass(page, 21);
        await expect(error(page)).toHaveText(UNKNOWN);
        await expect(page.locator('[data-intake-detail]')).toBeVisible();
        s.answer = 'now';
        s.done = true;
        await (what === 'reject' ? page.locator('[data-intake-reason="spam"]') : page.locator(`[data-intake-${what}]`)).click();
        await expect(page.locator('[data-intake-ok]')).toContainText(STATE[what]);
        expect(s.sent).toEqual([what, what]);
      });
    }

    test('a decision with no answer, and somebody else decided otherwise: the request changed', async ({ page }) => {
      const s = await open(page, size, { answer: 'never', done: false });
      await decide(page, 'approve');
      await sent(s, 1);
      s.state = 'rejected';
      await pass(page, 21);
      await expect(error(page)).toContainText('הפנייה השתנתה');
      await expect(page.locator('[data-intake-detail]')).toHaveCount(0);
    });
  });
}
