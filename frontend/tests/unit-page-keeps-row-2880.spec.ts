import { expect, test, type Locator, type Page } from '@playwright/test';
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// PAGE-KEEPS-ROW-2880: a list that turns pages keeps the row a person turned to, in the three places its screens share: components/page-fit.ts (through the reminder
// log), customer-card/base.ts (through the customers list) and the values of a committee. Only the element, on a mocked page; the names are invented.
//   npx playwright test -c playwright.unit.config.ts tests/unit-page-keeps-row-2880.spec.ts --workers=1
test.use({ serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem' });
const TESTS = path.dirname(fileURLToPath(import.meta.url));
const ORIGIN = 'http://arx.test';
const N = 40;
const LOG = { reminders_enabled: true, keep_days: 90, items: Array.from({ length: N }, (_, i) => ({
  id: `r${i}`, task_id: `t${i}`, title: `משימה ${i}`, task_kind: 'task', event: 'request', due_date: '2026-12-30', detail: '', at: '2026-12-30T08:00:00Z' })) };
const VALUES = { building_id: 'b1', can: { expose: false, approve: true }, items: Array.from({ length: N }, (_, i) => ({
  id: `v${i}`, building_id: 'b1', schedule_id: `s${i}`, schedule_name: `תזמון ${i}`, slot_index: 0, field: 'start', kind: 'time', value: 480, min: 420, max: 540, step: 15,
  name_he: `ערך ${i}`, name_en: `Value ${i}`, sensitive: false, lowering: false, state: 'active', exposed_by: 'u1', exposed_at: '2026-12-30T08:00:00Z', updated_at: '2026-12-30T08:00:00Z', revision: 1 })) };
const CUSTOMERS = Array.from({ length: N }, (_, i) => ({
  key: `c${i}`, company: false, name: `לקוח ${i}`, number: String(100 + i), phone: '', email: '', accounts: 1, where: 'בניין א', owes: null, late: false, href: '#' }));
/** Tickets, newest first: `added` of them came in after the page was opened. */
const ticket = (n: number) => ({ id: `k${n}`, number: n, title: `פנייה ${n}`, excerpt: '', status: 'new', origin: 'user', department: null, category: null, priority: null, place_text: '', device_name: '',
  created_by: { id: 'u1', name: 'דנה' }, created_at: '2026-12-30T08:00:00Z', last_activity_at: '2026-12-30T08:00:00Z', assignee: null, last_assignee_name: null, eta_at: null, waiting_on: 'none',
  waiting_reason: null, reopen_count: 0, external_stale: false, closed_at: null, revision: 1, view: 'full', sla: null, stuck: null, transitions: [], can: { manage: true, assign: false, assign_external: false } });
const newest = (added = 0) => Array.from({ length: N + added }, (_, i) => ticket(N + added - i));

let script = '';
async function mount(page: Page, tag: string, props: Record<string, unknown>) {
  script ||= (await build({
    stdin: { contents: "import './design/boot';\nimport './maintenance/log-page';\nimport './customer-card/list-view';\nimport './tenants/committee-items-panel';\nimport './screens/tickets-table';\nimport { tableApi } from './api/tickets-table';\nObject.assign(window, { tableApi });\n", resolveDir: path.join(TESTS, '../src'), loader: 'ts' },
    bundle: true, write: false, format: 'esm', platform: 'browser', target: 'es2022', tsconfig: path.join(TESTS, '../tsconfig.json'), logLevel: 'error',
    loader: { '.glb': 'empty', '.png': 'empty', '.jpg': 'empty', '.svg': 'text', '.css': 'text', '.woff2': 'empty', '.hdr': 'empty', '.ktx2': 'empty', '.wasm': 'empty' },
    define: { 'import.meta.env.BASE_URL': '"/arx/"', 'import.meta.env.DEV': 'false', __ARX_BUILD__: '"test"' },
  })).outputFiles[0].text;
  const css = readFileSync(path.join(TESTS, '../src/styles/base.css'), 'utf8');
  await page.route(`${ORIGIN}/**`, (r) => {
    const p = new URL(r.request().url()).pathname;
    if (p === '/arx/') return r.fulfill({ contentType: 'text/html; charset=utf-8', body: `<!doctype html><html lang="he" dir="rtl"><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}</style></head><body style="margin:0;display:flex;flex-direction:column;block-size:100vh"></body></html>` });
    const answer = p.endsWith('/reminder-log') ? LOG : p.endsWith('/tenants/committee/items') ? VALUES : null;
    return r.fulfill({ status: answer ? 200 : 404, contentType: 'application/json', body: JSON.stringify(answer ?? { code: 'not_found' }) });
  });
  await page.goto(`${ORIGIN}/arx/`);
  await page.addScriptTag({ content: script, type: 'module' });
  await page.evaluate(([tag, props]) => document.body.append(Object.assign(document.createElement(tag), props)), [tag, props] as const);
}

/** The numbers of the rows the list shows (from their keys), once they are the same for ten frames. */
async function shown(page: Page, row: string): Promise<number[]> {
  let now: number[] = [];
  const read = () => page.locator(row).evaluateAll((all) => all.map((e) => Number(Object.values((e as HTMLElement).dataset).map((v) => /^[a-z](\d+)$/.exec(v ?? '')?.[1]).find(Boolean))));
  await expect.poll(async () => {
    now = await read();
    await page.evaluate(async () => { for (let i = 0; i < 10; i++) await new Promise((done) => requestAnimationFrame(done)); });
    return now.length > 0 && now.join() === (await read()).join();
  }, { message: 'the list measured itself, and is not empty' }).toBe(true);
  return now;
}
async function next(page: Page, pager: Locator, row: string) {
  const was = await shown(page, row);
  await pager.locator('[data-pager-next]').click();
  await expect.poll(async () => (await shown(page, row)).join(), { message: 'the next page is drawn' }).not.toBe(was.join());
}

type Size = readonly [number, number];
const PLACES: readonly { name: string; tag: string; props: Record<string, unknown>; row: string; pager: string; from: Size; to: Size }[] = [
  { name: 'the reminder log (components/page-fit.ts)', tag: 'maint-log-page', props: { access: { ticketsOn: false } }, row: '[data-maint-log-row]', pager: '[data-maint-log-pager]', from: [1440, 600], to: [1440, 900] },
  { name: 'the customers list (customer-card/base.ts)', tag: 'customer-list-view', props: { rows: CUSTOMERS, layout: 'wide' }, row: '[data-customer-row]', pager: 'sw-pager', from: [1440, 600], to: [1440, 900] },
  { name: 'the values of a committee', tag: 'tenants-committee-items', props: { buildingId: 'b1' }, row: '[data-item-list] [data-item]', pager: '[data-item-pager]', from: [1440, 800], to: [1440, 900] },
];
for (const p of PLACES)
  test(`${p.name}: the row turned to stays in a window of another height, and turning back shows the page that was there`, async ({ page }) => {
    const size = ([width, height]: Size) => page.setViewportSize({ width, height });
    await size(p.from);
    await mount(page, p.tag, p.props);
    const first = await shown(page, p.row);
    for (let i = 0; i < 3; i++) await next(page, page.locator(p.pager), p.row);
    const before = await shown(page, p.row);
    expect(before[0], 'three pages on').toBe(first.length * 3);
    await size(p.to);
    await expect.poll(async () => (await shown(page, p.row)).length, { message: 'the higher window has another number of rows' }).toBeGreaterThan(before.length);
    await expect.poll(() => shown(page, p.row), { message: 'the row is still seen' }).toContain(before[0]);
    await size(p.from);
    await expect.poll(() => shown(page, p.row), { message: 'the page that was there' }).toEqual(before);
  });

test('the customers list: when most of the customers are gone, the nearest page is shown and not an empty one', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 600 });
  await mount(page, 'customer-list-view', { rows: CUSTOMERS, layout: 'wide' });
  const per = (await shown(page, '[data-customer-row]')).length;
  for (let i = 0; i < 3; i++) await next(page, page.locator('sw-pager'), '[data-customer-row]');
  await page.evaluate((n) => { const list = document.querySelector('customer-list-view') as unknown as { rows: unknown[] }; list.rows = list.rows.slice(0, n); }, per * 2);
  await expect.poll(() => shown(page, '[data-customer-row]')).toEqual(Array.from({ length: per }, (_, i) => per + i));
});

test('the reminder log: a row that is gone at the next reading does not send the reader back to the first page', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 600 });
  await mount(page, 'maint-log-page', { access: { ticketsOn: false } });
  for (let i = 0; i < 2; i++) await next(page, page.locator('[data-maint-log-pager]'), '[data-maint-log-row]');
  const before = await shown(page, '[data-maint-log-row]');
  await page.route(`${ORIGIN}/**/reminder-log*`, (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ...LOG, items: LOG.items.filter((x) => x.id !== `r${N - 1}`) }) }));
  await page.evaluate(() => (document.querySelector('maint-log-page') as unknown as { load(): Promise<void> }).load());
  await expect(page.locator('[data-maint-sub]')).toContainText(String(N - 1));
  await expect.poll(() => shown(page, '[data-maint-log-row]')).toEqual(before);
});

// A person on the second page, and a new item comes in at the head of the list. Every row moves by one; the item that is marked or open stays the same item.
test('tickets: a new ticket at the head does not change the ticket that is marked, chosen or open', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 700 });
  await mount(page, 'sw-pager', {}); // the page and the script; the table comes when its answers are ready
  const answer = (added: number) => page.evaluate((items) => Object.assign((window as unknown as { tableApi(): object }).tableApi(), {
    prefs: async () => ({}), views: async () => ({ items: [] }), page: async () => ({ items, next_cursor: null, sort: 'activity:desc', limit: 50 }) }), newest(added));
  await answer(0);
  await page.evaluate(() => {
    document.body.replaceChildren(Object.assign(document.createElement('tickets-table'), { fill: true, meta: { departments: [], can: { manage: true } } }));
    document.querySelector<HTMLElement>('tickets-table')!.style.cssText = 'flex:1;min-block-size:0';
  });
  const row = 'tr[data-row]';
  await next(page, page.locator('[data-table-pager]'), row);
  const before = await shown(page, row), id = `k${before[1]}`;
  await page.evaluate((id) => Object.assign(document.querySelector('tickets-table')!, { picked: id }), id);
  await page.locator(`tr[data-row="${id}"]`).focus();
  await page.keyboard.press('Space');
  await expect(page.locator('tr[aria-selected="true"]')).toHaveAttribute('data-row', id);
  const now = await shown(page, row); // the line of what was chosen took a row of the page
  expect(now).toContain(before[1]);
  await answer(1);
  await page.evaluate(() => (document.querySelector('tickets-table') as unknown as { refresh(): void }).refresh());
  await expect(page.locator(row).first(), 'the second page, one row further').toHaveAttribute('data-row', `k${now[0] + 1}`);
  await expect(page.locator('tr[aria-selected="true"]'), 'chosen').toHaveAttribute('data-row', id);
  await expect(page.locator('tr[data-picked]'), 'open in the drawer').toHaveAttribute('data-row', id);
  await expect.soft(page.locator('tr:focus'), 'marked').toHaveAttribute('data-row', id);
  await page.keyboard.press('Enter');
  await expect.poll(() => page.evaluate(() => location.hash), { message: 'Enter opens the marked ticket' }).toBe(`#/tickets/${id}`);
});
