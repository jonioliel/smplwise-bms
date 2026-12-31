import { expect, test, type Page } from '@playwright/test';
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// TABLE-MARK-2880: the mark of the keyboard in the shared table (components/sw-table.ts) belongs to an item and not to a place in the list. When a row comes in above it, or
// it moves, the same item is marked, and Enter opens that one. Only the element, on a mocked page; the names are invented.
//   npx playwright test -c playwright.unit.config.ts tests/unit-table-mark-2880.spec.ts --workers=1
test.use({ serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem' });
const TESTS = path.dirname(fileURLToPath(import.meta.url));
const ORIGIN = 'http://arx.test';
const task = (n: number) => ({ id: `m${n}`, kind: 'preventive', title: `משימה ${n}`, category: '', place: null, place_path: [], checklist_count: 0, entity_id: null, elevator_id: null, generator_id: null,
  vendor_id: null, doc_type: null, owner_user_id: null, interval: null, anchor_date: null, due_date: '2027-01-10', lead_days: 7, state: 'ok', days_left: 10, active: true, auto_ticket: false,
  department_id: null, ticket_id: null, last_done_at: null, revision: 1, can: { complete: false, edit: false } });
const tasks = (added: number) => JSON.stringify({ items: Array.from({ length: 40 + added }, (_, i) => task(40 + added - i)), counts: {}, truncated: false, today: '2026-12-31' });

let script = '';
async function open(page: Page) {
  script ||= (await build({
    stdin: { contents: "import './design/boot';\nimport './components/sw-table';\nimport './maintenance/list-page';\nimport { html } from 'lit';\nObject.assign(window, { html });\n", resolveDir: path.join(TESTS, '../src'), loader: 'ts' },
    bundle: true, write: false, format: 'esm', platform: 'browser', target: 'es2022', tsconfig: path.join(TESTS, '../tsconfig.json'), logLevel: 'error',
    loader: { '.glb': 'empty', '.png': 'empty', '.jpg': 'empty', '.svg': 'text', '.css': 'text', '.woff2': 'empty', '.hdr': 'empty', '.ktx2': 'empty', '.wasm': 'empty' },
    define: { 'import.meta.env.BASE_URL': '"/arx/"', 'import.meta.env.DEV': 'false', __ARX_BUILD__: '"test"' },
  })).outputFiles[0].text;
  const css = readFileSync(path.join(TESTS, '../src/styles/base.css'), 'utf8');
  // about half a row to spare on every screen density: at 700 a tenth row fits by one pixel, and is counted or not by the moment (docs/changes/TABLE-MARK-2880.md)
  await page.setViewportSize({ width: 1440, height: 720 });
  await page.route(`${ORIGIN}/**`, (r) => {
    const p = new URL(r.request().url()).pathname;
    if (p === '/arx/') return r.fulfill({ contentType: 'text/html; charset=utf-8', body: `<!doctype html><html lang="he" dir="rtl"><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}</style></head><body style="margin:0;display:flex;flex-direction:column;block-size:100vh"></body></html>` });
    const list = p.endsWith('/maintenance/tasks');
    return r.fulfill({ status: list ? 200 : 404, contentType: 'application/json', body: list ? tasks(0) : '{"code":"not_found"}' });
  });
  await page.goto(`${ORIGIN}/arx/`);
  await page.addScriptTag({ content: script, type: 'module' });
}
/** The key of the row that has the focus, or that holds what has it; '' : none. */
const marked = (page: Page) => page.evaluate(() => {
  let at = document.activeElement;
  while (at?.shadowRoot?.activeElement) at = at.shadowRoot.activeElement;
  return at?.closest('tr')?.dataset['rowId'] ?? '';
});
/** The table alone, with a button in every row; it writes down what was opened and what was pressed. */
async function table(page: Page, ids: string[]) {
  await open(page);
  await page.evaluate((ids) => {
    const w = window as unknown as { html: (s: TemplateStringsArray, ...v: unknown[]) => unknown; said: string[]; rows(ids: string[]): Promise<unknown> };
    const el = document.createElement('sw-table') as HTMLElement & { columns: unknown; rows: unknown; updateComplete: Promise<unknown> };
    w.said = [];
    el.columns = [{ key: 'name', label: 'שם' }, { key: 'do', label: '', render: (r: { id: string }) => w.html`<button type="button" @click=${(e: Event) => { e.stopPropagation(); w.said.push(`press ${r.id}`); }}>ביצוע</button>` }];
    el.addEventListener('row-select', (e) => w.said.push(`open ${(e as CustomEvent<{ id: string }>).detail.id}`));
    w.rows = (ids) => { el.rows = ids.map((id) => ({ id, name: `פריט ${id}` })); return el.updateComplete; };
    document.body.append(el);
    return w.rows(ids);
  }, ids);
}
const rows = (page: Page, ids: string[]) => page.evaluate((ids) => (window as unknown as { rows(ids: string[]): Promise<unknown> }).rows(ids).then(() => undefined), ids);
const said = (page: Page) => page.evaluate(() => (window as unknown as { said: string[] }).said);

test('a row that comes in above the marked one: the same item is marked, and Enter opens it', async ({ page }) => {
  await table(page, ['a', 'b', 'c']);
  await page.locator('tr[data-row-id="b"]').focus();
  await rows(page, ['new', 'a', 'b', 'c']);
  expect(await marked(page)).toBe('b');
  await page.keyboard.press('Enter');
  expect(await said(page)).toEqual(['open b']);
});

test('a button in a row acts on its own item after a row came in above it', async ({ page }) => {
  await table(page, ['a', 'b', 'c']);
  await page.locator('tr[data-row-id="b"] button').focus();
  await rows(page, ['new', 'a', 'b', 'c']);
  expect(await marked(page)).toBe('b');
  await page.keyboard.press('Enter');
  expect(await said(page)).toEqual(['press b']);
});

test('the marked row moves to the head of the list and to its end: it is still the marked one', async ({ page }) => {
  await table(page, ['a', 'b', 'c', 'd']);
  await page.locator('tr[data-row-id="c"]').focus();
  for (const order of [['c', 'a', 'b', 'd'], ['a', 'b', 'd', 'c'], ['d', 'c', 'b', 'a']]) {
    await rows(page, order);
    expect(await marked(page), order.join()).toBe('c');
  }
});

test('the marked row is gone: no other row is marked in its place', async ({ page }) => {
  await table(page, ['a', 'b', 'c']);
  await page.locator('tr[data-row-id="b"]').focus();
  await rows(page, ['a', 'c']);
  expect(await marked(page)).toBe('');
});

test('rows with the same key, or without one, are all drawn', async ({ page }) => {
  await table(page, ['a', 'a', '', '']);
  await expect(page.locator('tbody tr')).toHaveCount(4);
  await rows(page, ['a', '', 'a', 'a', '']);
  await expect(page.locator('tbody tr')).toHaveCount(5);
});

test('maintenance, the second page: a new task at the head does not change the task that is marked, or the one that is open', async ({ page }) => {
  await open(page);
  await page.evaluate(() => document.body.append(Object.assign(document.createElement('maint-list-page'), {
    page: 'plans', access: { enabled: true, view: true, perform: false, manage: false, request: false, ticketsOn: false, roundView: 'step' } })));
  const row = page.locator('[data-maint-row]');
  const reads = async (added: number) => {
    await page.route(`${ORIGIN}/**/maintenance/tasks*`, (r) => r.fulfill({ contentType: 'application/json', body: tasks(added) }));
    await page.evaluate(() => (document.querySelector('maint-list-page') as unknown as { load(): Promise<void> }).load());
  };
  await page.locator('[data-maint-pager] [data-pager-next]').click();
  await expect(row.first()).not.toHaveAttribute('data-maint-row', 'm40');
  const [first, second] = await row.evaluateAll((all) => all.slice(0, 2).map((e) => (e as HTMLElement).dataset['maintRow']!));
  const after = (added: number) => `m${Number(first.slice(1)) + added}`;
  await page.locator(`[data-maint-row="${second}"]`).focus();
  await reads(1);
  await expect(row.first(), 'the second page, one row further').toHaveAttribute('data-maint-row', after(1));
  expect(await marked(page)).toBe(second);
  await page.keyboard.press('Enter');
  const sheet = page.locator('[data-maint-sheet]');
  await expect(sheet).toHaveAttribute('data-maint-sheet', second);
  await reads(2);
  await expect(row.first()).toHaveAttribute('data-maint-row', after(2));
  await expect(sheet, 'the open task').toHaveAttribute('data-maint-sheet', second);
});
