import type { Locator, Page, Route } from '@playwright/test';
import { build } from 'esbuild';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

// The real forms of the application on a mocked page: bundled with esbuild (as unit-fix-fe3-2571-ui.spec.ts), in the product's own font, no
// server. Shared by unit-form-error-seen-2820.spec.ts and unit-required-field-seen-2830.spec.ts.
// SW_FORM_SRC=<a src directory>: the same tests on other code, to see them fail on the code before a change.

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = process.env.SW_FORM_SRC ? path.resolve(process.env.SW_FORM_SRC) : path.join(HERE, '../../src');
const ORIGIN = 'http://arx.test';
const LOADERS = { '.glb': 'empty', '.png': 'empty', '.jpg': 'empty', '.svg': 'text', '.css': 'text', '.woff2': 'empty', '.hdr': 'empty', '.ktx2': 'empty', '.wasm': 'empty' } as const;

export const SIZES = [['tablet', { width: 1024, height: 768 }], ['phone', { width: 390, height: 844 }], ['small phone', { width: 360, height: 640 }]] as const;

const bundled = new Map<string, string>();
async function bundle(lines: string[]): Promise<string> {
  const key = lines.join('\n');
  const had = bundled.get(key);
  if (had) return had;
  const out = await build({
    stdin: {
      contents: [
        "import '../design/boot';",
        "import * as S from '../api/session';",
        "import { refreshWaterVisibility } from '../water/access';",
        ...lines,
        'Object.assign(window as unknown as Record<string, unknown>, { T: { S, refreshWaterVisibility } });',
      ].join('\n'),
      resolveDir: path.join(SRC, 'shell'), loader: 'ts',
    },
    bundle: true, write: false, format: 'esm', platform: 'browser', target: 'es2022', tsconfig: path.join(SRC, '../tsconfig.json'), loader: LOADERS,
    define: { 'import.meta.env.BASE_URL': '"/app/"', 'import.meta.env.DEV': 'false', __ARX_BUILD__: '"test"' },
    plugins: [{
      name: 'without-the-demo-store', // as in unit-fix-fe3-2571-ui.spec.ts: it and electricity-billing.ts wait for each other in one bundle
      setup(b) {
        b.onResolve({ filter: /electricity-billing-mock$/ }, () => ({ path: 'demo-store', namespace: 'left-out' }));
        b.onLoad({ filter: /.*/, namespace: 'left-out' }, () => ({ contents: 'module.exports = {};', loader: 'js' }));
      },
    }],
  });
  bundled.set(key, out.outputFiles[0].text);
  return out.outputFiles[0].text;
}

const PERMS = ['energy.view', 'energy.manage', 'energy.bills', 'water.view', 'water.manage', 'water.bills', 'system.configure'];
const ME = {
  user: { id: 'u-admin', username: 'admin', display_name: 'מנהל', source: 'ingress' }, channel: 'local', remote: null, active: true,
  bindings: [{ id: 'b1', role_id: 'system_admin', role_name: 'מנהל מערכת', scope_type: 'installation', scope_id: '*', scope_name: 'כל ההתקנה', effect: 'allow' }],
  permissions_installation: PERMS, permissions_any: PERMS, has_access: true, permission_revision: 1, permissions_fingerprint: 'fp', permissions_changed: false, bootstrap_state: 'done', mode: 'full',
};

export type Answer = { status?: number; body: unknown };
export type Sent = { method: string; path: string; body: Record<string, unknown> | null };

/** A page with the forms that `lines` import, signed in; `handler` answers the API. A module that this code does not have yet is left out. */
export async function openForms(page: Page, lines: string[], handler: (s: Sent) => Answer | undefined, perms: string[] = PERMS): Promise<void> {
  await page.routeWebSocket(/.*/, () => undefined);
  await page.route(`${ORIGIN}/**`, async (route: Route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.pathname === '/app/') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><html lang="he" dir="rtl"><head><meta name="viewport" content="width=device-width, initial-scale=1"><title>t</title></head><body></body></html>' });
    const p = url.pathname.replace('/app/api/v1/', '');
    if (p === 'me') return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ ...ME, permissions_installation: perms, permissions_any: perms }) });
    const a = handler({ method: req.method(), path: p, body: req.postData() ? (req.postDataJSON() as Record<string, unknown>) : null });
    return route.fulfill({ status: a ? (a.status ?? 200) : 404, contentType: 'application/json', body: JSON.stringify(a?.body ?? { code: 'not_found', user_message: 'x', retryable: false, correlation_id: 'c', details: {} }) });
  });
  await page.goto(`${ORIGIN}/app/`);
  const fonts = path.join(HERE, '../../public');
  const css = readFileSync(path.join(fonts, 'fonts.css'), 'utf8').replace(/url\('\.\/(fonts\/[^']+)'\)/g, (_, f: string) => `url('data:font/woff2;base64,${readFileSync(path.join(fonts, f)).toString('base64')}')`);
  await page.addStyleTag({ content: `${css}\nbody { font-family: Heebo, sans-serif; }` });
  await page.addScriptTag({ content: await bundle(lines.filter((l) => { const m = /^import '(\.\.\/components\/[^']+)';$/.exec(l); return !m || existsSync(path.join(SRC, 'shell', `${m[1]}.ts`)); })), type: 'module' });
  await page.waitForFunction(() => 'T' in window);
  await page.evaluate(async () => {
    const t = (window as unknown as { T: { S: { loadSession(): Promise<unknown> }; refreshWaterVisibility(): Promise<unknown> } }).T;
    await t.S.loadSession();
    await t.refreshWaterVisibility();
  });
}

export const mount = (page: Page, tag: string, props: Record<string, unknown>) => page.evaluate(([t, p]) => {
  document.body.append(Object.assign(document.createElement(t as string), p));
}, [tag, props] as const);

type Place = { shown: number; under: boolean; room: number; tall: number };
/** How much of the message is inside the part that scrolls it, and whether anything lies over it. */
export const place = (msg: Locator): Promise<Place> => msg.evaluate((el: HTMLElement) => {
  const up = (n: Node): Element | null => (n instanceof Element && n.assignedSlot) || n.parentElement || ((n.getRootNode() as ShadowRoot).host ?? null);
  let box: Element | null = up(el);
  while (box && !/auto|scroll/.test(getComputedStyle(box).overflowY)) box = up(box);
  const r = el.getBoundingClientRect();
  const b = box ? box.getBoundingClientRect() : new DOMRect(0, 0, innerWidth, innerHeight);
  const top = Math.max(r.top, b.top, 0);
  const bottom = Math.min(r.bottom, b.bottom, innerHeight);
  const over = (x: number, y: number): boolean => {
    let hit = document.elementFromPoint(x, y);
    for (let inner = hit?.shadowRoot?.elementFromPoint(x, y); inner && inner !== hit; inner = hit?.shadowRoot?.elementFromPoint(x, y)) hit = inner;
    return !(hit && (hit === el || el.contains(hit)));
  };
  const under = [0.1, 0.5, 0.9].some((x) => [r.top + 4, (r.top + r.bottom) / 2, r.bottom - 4].some((y) => over(r.left + r.width * x, y)));
  return { shown: Math.round((Math.max(0, bottom - top) / r.height) * 100) / 100, under, room: box?.clientHeight ?? 0, tall: box?.scrollHeight ?? 0 };
});

const WATER = { enabled: true, can_view: true, can_manage: true, can_configure: true, can_ack: true, can_bills: true, meters: 4, time_zone: 'Asia/Jerusalem' };
const plus = (ids: string[]) => ids.slice(1).reduce<Record<string, unknown>>((a, id) => ({ op: '+', args: [a, { m: id }] }), { m: ids[0] });
const W_METERS = ['w1', 'w2', 'w3', 'w4'].map((id, i) => ({ id, display_name: `מונה ${i + 1}`, kind: 'sub' }));
const ACCOUNT = {
  id: 'B', name: 'חשבון בית', customer: { id: 'c1', customer_number: '1', name: 'לקוח', address: '' }, formula: { ast: plus(W_METERS.map((m) => m.id)), sentence_he: '' }, tariff: { id: 't1', name: 'תעריף' },
  period_months: 1, period_anchor_day: 1, period_anchor_month: 1, first_period_start: '2026-01-01', timezone: 'Asia/Jerusalem', auto_mode: 'draft', status: 'active', revision: 7, created_at: '', updated_at: '',
  next_period: null, last_bill: null, stale_meters: [],
};
const CUSTOMER = {
  id: 'c1', revision: 2, customer_number: '1', name: 'לקוח', tax_id: '', address: 'קומה 2', phone: '', email: '', notes: '', account_count: 6, energy_account_count: 0,
  accounts: Array.from({ length: 6 }, (_, i) => ({ id: `a${i}`, name: `חשבון ${i + 1}`, status: 'active' })), bills: [], created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z',
};
/** The account and the customer of the water; `refusal` answers whatever is saved. */
export const waterForms = (refusal: Answer) => (s: Sent): Answer | undefined => {
  if (s.path === 'infra/water/status') return { body: WATER };
  if (s.method === 'PATCH') return refusal;
  if (s.path === 'infra/water/accounts/B') return { body: ACCOUNT };
  if (s.path === 'infra/water/customers/c1') return { body: CUSTOMER };
  if (s.path === 'infra/water/customers') return { body: { items: [CUSTOMER], total: 1 } };
  if (s.path === 'infra/water/tariffs') return { body: { items: [{ id: 't1', name: 'תעריף', versions: [] }], total: 1 } };
  if (s.path === 'infra/water/meters') return { body: { items: W_METERS, total: 4 } };
  return undefined;
};
