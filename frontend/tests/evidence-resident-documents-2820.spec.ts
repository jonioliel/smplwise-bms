import { test, expect, type Page, type Route, type TestInfo } from '@playwright/test';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { settle } from './helpers/settle';

// DOCUMENTS-APP-2820 evidence: the building's documents from the residents' page's BUILT bundle, under the gate's own headers (its CSP lets no
// element carry a style), the gate's routes answered from memory by the contract of docs/changes/TENANT-DOCUMENTS-2820.md. The card at
// home, the list, the pages as pictures, "I read it" said only after the gate's answer, a new version and a deletion while reading, no
// connection, long names, the four languages, dark. Invented data only.
//   npm run build:resident && npx playwright test -c playwright.resident-documents.config.ts --workers=1
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = process.env.SW_DOCS_OUT ?? path.resolve(HERE, '../test-results/resident-documents-2820');
const BUNDLE = [process.env.SW_RESIDENT_BUNDLE, path.resolve(HERE, '../dist-resident')].find((d) => d && fs.existsSync(path.join(d, 'index.html')));
const ORIGIN = 'https://res-demo.arx.example.test';
const HEADERS = {
  'content-security-policy': "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob:; connect-src 'self'; form-action 'none'; frame-ancestors 'none'; base-uri 'none'; manifest-src 'none'",
  'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff', 'cache-control': 'no-store',
};
const TYPES: Record<string, string> = { '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' };
type Lang = 'he' | 'en' | 'ar' | 'ru';
const NOW = '2026-12-24T14:05:00+02:00';

test.skip(!BUNDLE, 'the residents\' page is not built here (npm run build:resident)');

interface Doc { id: string; title: string; kind: string; building: string; version: number; published_at: string; pages: number; what_changed: string; ask_read: boolean; state: string; read_at: string | null; waiting: boolean; unseen: boolean; reminded_at: string | null }
const doc = (id: string, over: Partial<Doc> = {}): Doc => ({ unseen: over.state === 'new', id, title: 'תקנון הבית', kind: 'rules', building: 'מגדל האלה', version: 1, published_at: '2026-12-20T09:00:00Z', pages: 3, what_changed: '', ask_read: false, state: 'opened', read_at: null, waiting: false, reminded_at: null, ...over });
const DOCS = (): Doc[] => [
  doc('d1', { version: 3, pages: 12, what_changed: 'נוסף סעיף חניות אורחים, ועודכנו שעות המנוחה.', ask_read: true, state: 'new', waiting: true }),
  doc('d2', { title: 'אסיפת דיירים, דצמבר', kind: 'minutes', pages: 4, state: 'new' }),
  doc('d3', { title: 'מה עושים בשריפה', kind: 'guide', pages: 1, ask_read: true, state: 'read', read_at: '2026-12-02T08:00:00Z' }),
];
interface Gate { lang: Lang; docs: Doc[]; enabled: boolean; feature: boolean; calls: string[]; bodies: { route: string; body: Record<string, unknown> }[]; answer: Map<string, { status: number; code: string } | 'offline' | Promise<void>> }
const newGate = (over: Partial<Gate> = {}): Gate => ({ lang: 'he', docs: DOCS(), enabled: true, feature: true, calls: [], bodies: [], answer: new Map(), ...over });

const json = (route: Route, status: number, body: unknown) => route.fulfill({ status, headers: { ...HEADERS, 'content-type': 'application/json' }, body: JSON.stringify(body) });
const paper = (d: Doc, n: number) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 595 842" width="1190" height="1684"><rect width="595" height="842" fill="#fff"/><text x="540" y="80" font-size="24" text-anchor="end" font-family="sans-serif" fill="#1b2230">עמוד ${n}, גרסה ${d.version}</text>${Array.from({ length: 20 }, (_, i) => `<rect x="${60 + (i % 5) * 16}" y="${120 + i * 33}" width="${480 - (i % 5) * 16}" height="9" fill="#c5cbd5"/>`).join('')}</svg>`;

async function serve(page: Page, gate: Gate): Promise<void> {
  let session: string | null = null;
  const he = gate.lang !== 'en';
  await page.route(`${ORIGIN}/**`, async (route) => {
    const req = route.request();
    const p = new URL(req.url()).pathname;
    if (p === '/home/') return route.fulfill({ status: 200, headers: { ...HEADERS, 'content-type': 'text/html; charset=utf-8' }, body: fs.readFileSync(path.join(BUNDLE!, 'index.html')) });
    const asset = /^\/home\/assets\/([^/]+)$/.exec(p);
    if (asset) {
      gate.calls.push(`asset ${asset[1]}`);
      const file = path.join(BUNDLE!, 'assets', asset[1]);
      if (!fs.existsSync(file)) return json(route, 404, { code: 'not_found' });
      return route.fulfill({ status: 200, headers: { ...HEADERS, 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' }, body: fs.readFileSync(file) });
    }
    if (!p.startsWith('/home/api/')) return json(route, 404, { code: 'not_found' });
    const name = `${req.method()} ${p.slice('/home/api'.length)}`;
    gate.calls.push(name);
    const body = req.postData() ? JSON.parse(req.postData()!) as Record<string, unknown> : null;
    if (body) gate.bodies.push({ route: name, body });
    if (name === 'POST /session') {
      session = 's1';
      return json(route, 200, { session, expires_in: 900, device_id: 'd1' });
    }
    if (req.headers()['x-gate-session'] !== session) return json(route, 401, { code: 'session_required' });
    const forced = gate.answer.get(name);
    if (forced === 'offline') return route.abort('failed');
    if (forced instanceof Promise) await forced;
    else if (forced) return json(route, forced.status, { code: forced.code });
    if (name === 'GET /me') {
      return json(route, 200, { device: { id: 'd1', kind: 'browser', label: 'Android · Chrome', paired_at: '2026-06-12T09:00:00Z' },
        cards: [{ id: 'c1', name: he ? 'דנה לוי' : 'Dana Levi', role: 'tenant', building: he ? 'מגדל האלה' : 'Oak Tower', unit: '23', unit_name: { he: 'דירה 23', en: 'Apartment 23', ar: 'شقة 23', ru: 'Квартира 23' }, lang: gate.lang }],
        consent: { asked: false, answer: 'yes' }, consent_editable: true, new_devices: 0, features: ['messages', ...(gate.feature ? ['documents'] : [])] });
    }
    if (name === 'GET /messages') return json(route, 200, { messages: [], next: null });
    if (name === 'GET /documents') return json(route, 200, { enabled: gate.enabled, waiting: gate.docs.filter((d) => d.waiting).length, documents: gate.enabled ? gate.docs : [] });
    const one = /^(GET|POST) \/documents\/([^/]+)(?:\/(read)|\/versions\/(\d+)\/pages\/(\d+))?$/.exec(name);
    const d = gate.docs.find((x) => x.id === one?.[2]);
    if (!one || !d) return json(route, 404, { code: 'not_found' });
    if (one[4]) return Number(one[4]) === d.version && Number(one[5]) <= d.pages ? route.fulfill({ status: 200, headers: { ...HEADERS, 'content-type': 'image/svg+xml' }, body: paper(d, Number(one[5])) }) : json(route, 404, { code: 'not_found' });
    if (one[3]) {
      if (!d.ask_read) return json(route, 409, { code: 'not_asked' });
      if (body?.['version'] !== d.version) return json(route, 409, { code: 'document_changed' });
      Object.assign(d, { state: 'read', read_at: '2026-12-24T12:05:00Z', waiting: false });
      return json(route, 200, { ok: true, id: d.id, version: d.version, read_at: d.read_at });
    }
    if (d.state === 'new') d.state = 'opened';
    d.unseen = false;
    return json(route, 200, { document: d });
  });
}

async function open(page: Page, gate: Gate): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.clock.setFixedTime(new Date(NOW));
  await page.addInitScript(() => {
    (window as unknown as { __csp: string[] }).__csp = [];
    document.addEventListener('securitypolicyviolation', (e) => (window as unknown as { __csp: string[] }).__csp.push(`${e.violatedDirective} ${e.blockedURI}`));
  });
  await serve(page, gate);
  await page.goto(`${ORIGIN}/home/`);
  await expect(page.locator('[data-screen="home"]')).toBeVisible({ timeout: 30_000 });
  if (gate.lang === 'ar' || gate.lang === 'ru') {
    await page.locator('nav.tabs [data-tab="settings"]').click();
    await page.locator(`[data-action="lang-${gate.lang}"]`).click();
    await expect(page.locator('html')).toHaveAttribute('lang', gate.lang);
    await page.locator('nav.tabs [data-tab="home"]').click();
  }
  return errors;
}
const tap = (page: Page, sel: string) => page.locator(sel).first().click();

/** Fits the width, every control is a finger wide, the gate's CSP refused nothing, axe finds nothing; then the picture. */
async function shot(page: Page, info: TestInfo, name: string, full = false): Promise<void> {
  await settle(page);
  const r = await page.evaluate((width) => {
    const small = Array.from(document.querySelectorAll<HTMLElement>('main button')).map((el) => ({ el, b: el.getBoundingClientRect() })).filter(({ b }) => b.width > 0 && (b.height < 44 || b.width < 44)).map(({ el, b }) => `${el.textContent} ${b.width}x${b.height}`);
    return { side: document.documentElement.scrollWidth - width, small, csp: (window as unknown as { __csp: string[] }).__csp };
  }, page.viewportSize()!.width);
  fs.mkdirSync(OUT, { recursive: true });
  await page.screenshot({ path: path.join(OUT, `${name}-${info.project.name}.png`), animations: 'disabled', fullPage: full });
  expect(r.side, `${name}: no sideways scroll`).toBeLessThanOrEqual(0);
  expect(r.small, `${name}: touch targets`).toEqual([]);
  expect(r.csp, `${name}: no CSP refusal`).toEqual([]);
  await page.evaluate(fs.readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8'));
  const bad = await page.evaluate(async () => (await (window as unknown as { axe: { run: (c: unknown, o: unknown) => Promise<{ violations: { id: string; nodes: { target: unknown }[] }[] }> } }).axe
    .run(document.querySelector('main'), { runOnly: ['wcag2a', 'wcag2aa'] })).violations.flatMap((v) => v.nodes.map((n) => `${v.id} ${JSON.stringify(n.target)}`)));
  expect(bad, `${name}: accessibility`).toEqual([]);
}

for (const lang of ['he', 'en', 'ar', 'ru'] as const) {
  test(`${lang}: the card, the document page by page, "I read it", the list`, async ({ page }, info) => {
    const gate = newGate({ lang });
    const errors = await open(page, gate);
    await expect(page.locator('[data-card="to-read"]')).toContainText('תקנון הבית');
    await expect(page.locator('nav.tabs .tab')).toHaveCount(2); // no tab of its own
    await shot(page, info, `${lang}-1-home`);
    await tap(page, '[data-action="doc-open"]');
    await expect(page.locator('img[data-page="1"]')).toBeVisible();
    await expect(page.locator('[data-docs-head]')).toBeFocused();
    await expect(page.locator('[data-changed]')).toContainText('חניות אורחים');
    expect(gate.bodies.filter((b) => b.route.endsWith('/read'))).toEqual([]); // opening is not reading
    await shot(page, info, `${lang}-2-document`);
    await tap(page, '[data-action="doc-next"]');
    await expect(page.locator('img[data-page="2"]')).toBeVisible();
    expect(gate.calls.filter((c) => c.includes('/pages/'))).toEqual(['GET /documents/d1/versions/3/pages/1', 'GET /documents/d1/versions/3/pages/2']);
    // said only once the gate has answered
    let answer!: () => void;
    gate.answer.set('POST /documents/d1/read', new Promise<void>((r) => { answer = r; }));
    await tap(page, '[data-action="doc-read"]');
    await expect(page.locator('[data-action="doc-read"]')).toBeDisabled();
    await expect(page.locator('[data-read]')).toHaveCount(0);
    answer();
    await expect(page.locator('[data-read]')).toBeVisible();
    await expect(page.locator('[data-action="doc-read"]')).toHaveCount(0);
    expect(gate.bodies.filter((b) => b.route.endsWith('/read')).map((b) => b.body.version)).toEqual([3]);
    await shot(page, info, `${lang}-3-read`);
    await tap(page, '[data-action="doc-back"]');
    await expect(page.locator('[data-doc]')).toHaveCount(3);
    await shot(page, info, `${lang}-4-list`);
    await tap(page, '[data-action="doc-back"]');
    await expect(page.locator('[data-action="docs-all"]')).toBeVisible();
    await expect(page.locator('[data-card="to-read"]')).toHaveCount(0);
    expect(errors).toEqual([]);
  });
}

test('"I read it" that did not arrive is not said, and the next press is the same request', async ({ page }, info) => {
  const gate = newGate();
  await open(page, gate);
  await tap(page, '[data-action="doc-open"]');
  await expect(page.locator('img[data-page="1"]')).toBeVisible();
  gate.answer.set('POST /documents/d1/read', { status: 503, code: 'busy' });
  await tap(page, '[data-action="doc-read"]');
  await expect(page.locator('.confirm-bar [role="alert"]')).toBeVisible();
  await expect(page.locator('[data-read]')).toHaveCount(0);
  await shot(page, info, 'he-read-failed');
  gate.answer.clear();
  await tap(page, '[data-action="doc-read"]');
  await expect(page.locator('[data-read]')).toBeVisible();
  const ids = gate.bodies.filter((b) => b.route.endsWith('/read')).map((b) => b.body.client_request_id);
  expect(ids).toHaveLength(2);
  expect(ids[0]).toBe(ids[1]);
});

test('a new version while reading: said, shown, and read under its own number', async ({ page }, info) => {
  const gate = newGate();
  await open(page, gate);
  await tap(page, '[data-action="doc-open"]');
  await expect(page.locator('img[data-page="1"]')).toBeVisible();
  Object.assign(gate.docs[0], { version: 4, what_changed: 'שעות הבריכה השתנו.', pages: 2 });
  await tap(page, '[data-action="doc-read"]');
  await expect(page.locator('[data-note="changed"]')).toBeVisible();
  await expect(page.locator('[data-changed]')).toContainText('הבריכה');
  await expect(page.locator('[data-read]')).toHaveCount(0);
  await shot(page, info, 'he-new-version');
  await tap(page, '[data-action="doc-read"]');
  await expect(page.locator('[data-read]')).toBeVisible();
  expect(gate.bodies.filter((b) => b.route.endsWith('/read')).map((b) => b.body.version)).toEqual([3, 4]);
});

test('deleted while it is open; pages not ready; a page that did not load', async ({ page }, info) => {
  const gate = newGate();
  await open(page, gate);
  gate.answer.set('GET /documents/d1/versions/3/pages/1', { status: 409, code: 'document_preparing' });
  await tap(page, '[data-action="doc-open"]');
  await expect(page.locator('[data-page-trouble="preparing"]')).toBeVisible();
  await expect(page.locator('[data-action="doc-read"]')).toBeDisabled(); // nothing of it was seen yet
  await shot(page, info, 'he-preparing');
  gate.answer.clear();
  await tap(page, '[data-action="retry"]');
  await expect(page.locator('img[data-page="1"]')).toBeVisible();
  gate.answer.set('GET /documents/d1/versions/3/pages/2', 'offline');
  await tap(page, '[data-action="doc-next"]');
  await expect(page.locator('[data-page-trouble="failed"]')).toBeVisible();
  gate.answer.clear();
  gate.docs.shift();
  await tap(page, '[data-action="retry"]');
  await expect(page.locator('[data-gone]')).toBeVisible();
  await expect(page.locator('[data-action="doc-read"], .paper')).toHaveCount(0);
  await shot(page, info, 'he-gone');
  await tap(page, '[data-action="doc-back"]');
  await expect(page.locator('[data-doc]')).toHaveCount(2);
});

test('nothing where there is nothing: no documents, turned off, not carried by the gate', async ({ page }) => {
  const gate = newGate({ docs: [] });
  await open(page, gate);
  await expect.poll(() => gate.calls.includes('GET /documents')).toBe(true);
  await expect(page.locator('[data-card="to-read"], [data-action="docs-all"]')).toHaveCount(0);
  await page.unrouteAll({ behavior: 'ignoreErrors' });
  const off = newGate({ feature: false });
  await serve(page, off);
  await page.reload();
  await expect(page.locator('[data-screen="home"]')).toBeVisible();
  expect(off.calls.filter((c) => c.includes('/documents') || /asset documents/.test(c))).toEqual([]);
});

test('the connection is lost while reading: what is open stays, "I read it" says why it did not go, and goes when it is back', async ({ page }, info) => {
  const gate = newGate();
  await open(page, gate);
  await tap(page, '[data-action="doc-open"]');
  await expect(page.locator('img[data-page="1"]')).toBeVisible();
  gate.answer.set('POST /documents/d1/read', 'offline');
  await tap(page, '[data-action="doc-read"]');
  await expect(page.locator('.confirm-bar [role="alert"]')).toBeVisible();
  await expect(page.locator('[data-read]')).toHaveCount(0);
  await expect(page.locator('img[data-page="1"]')).toBeVisible();
  await shot(page, info, 'he-offline');
  gate.answer.clear();
  await tap(page, '[data-action="doc-read"]');
  await expect(page.locator('[data-read]')).toBeVisible();
});

test('worst case: long names, 40 documents, two buildings, dark', async ({ page }, info) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  const long = 'תקנון מפורט מאוד לשימוש בשטחים המשותפים, בחניון ובגינה כולל נספחים, הבהרות ונוהלי חירום';
  const docs = [doc('d1', { title: long, version: 12, pages: 100, ask_read: true, state: 'new', waiting: true, reminded_at: NOW, what_changed: `${long}. ${long}` }), doc('d2', { title: 'Supercalifragilisticexpialidocious_document_without_any_space_final_v2', building: 'בניין התמר', ask_read: true, waiting: true, state: 'new' }),
    ...Array.from({ length: 38 }, (_, i) => doc(`x${i}`, { title: `מסמך ${i + 3}` }))];
  await open(page, newGate({ docs }));
  await expect(page.locator('[data-card="to-read"]')).toBeVisible();
  await shot(page, info, 'dark-worst-home');
  await tap(page, '[data-action="docs-all"]');
  await expect(page.locator('[data-doc]')).toHaveCount(12);
  await shot(page, info, 'dark-worst-list', true);
  await tap(page, '[data-action="docs-more"]');
  await expect(page.locator('[data-doc]')).toHaveCount(24);
  await tap(page, '[data-doc="d1"]');
  await expect(page.locator('img[data-page="1"]')).toBeVisible();
  await shot(page, info, 'dark-worst-document');
});
