import { expect, test, type Page } from '@playwright/test';
import { build } from 'esbuild';
import { appendFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installExternalMock, XNOW } from './access-external-mocks';
import { ORIGIN, serveApp } from './helpers/whole-app';

// PAGE-FIT-SETTLES-2871: a list that measures its pages (components/page-fit.ts) comes to rest, also where the height of the list follows the rows that are drawn: something over it
// can shrink, so every page gets another height, and measuring again for every height never ended. First a bare list built that way, then the external access screen, where the
// technicians that wait for a decision stand over the list. The names are invented.
//   npx playwright test -c playwright.unit.config.ts tests/unit-page-settles-2871.spec.ts --workers=1
test.use({ serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem' });
test.setTimeout(120_000);
const TESTS = path.dirname(fileURLToPath(import.meta.url));

/** The rows drawn in every one of `n` frames, one text for each frame. */
const frames = (page: Page, rows: string, n: number) => page.locator(rows).first().evaluate(async (row, n) => {
  const box = row.parentElement as HTMLElement;
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    await new Promise((done) => requestAnimationFrame(done));
    out.push(`${box.children.length} in ${Math.round(box.clientHeight)}`);
  }
  return out;
}, n);
/** How many of the rows on the screen are cut. */
const cut = (page: Page, rows: string) => page.locator(rows).evaluateAll((all) => {
  const end = (all[0]!.parentElement as HTMLElement).getBoundingClientRect().bottom + 1;
  return all.filter((r) => r.getBoundingClientRect().bottom > end).length;
});

async function bare(page: Page, height: number, over: number, rows: number) {
  const script = (await build({
    stdin: { contents: `import { LitElement, html, css } from 'lit';
import { PageFit } from './components/page-fit';
customElements.define('bare-list', class extends LitElement {
  static properties = { rows: {}, over: {} };
  static styles = css\`:host { display: flex; flex-direction: column; block-size: 100vh; } .over { flex: 0 1 auto; min-block-size: 0; overflow: auto; } .list { flex: 1 1 auto; min-block-size: 0; overflow: hidden; } .row { block-size: 50px; } .foot { flex: none; block-size: 20px; } .bar { flex: none; block-size: 0; transition: block-size 200ms linear; } :host([open]) .bar { block-size: 230px; }\`;
  fit = new PageFit(this, () => this.renderRoot.querySelector('.list'), () => true);
  draws = 0;
  updated() { this.draws++; }
  render() {
    this.fit.sync(this.rows, 'list');
    return html\`<div class="bar"></div><div class="over"><div style="block-size:\${this.over}px"></div></div><div class="list">\${Array.from({ length: this.rows }, (_, i) => i).filter((i) => this.fit.shows(i)).map((i) => html\`<div class="row" data-fit-item data-row=\${i}></div>\`)}</div>
      <div class="foot" data-pages=\${this.fit.pages}></div>\`;
  }
});`, resolveDir: path.join(TESTS, '../src'), loader: 'js' },
    bundle: true, write: false, format: 'esm', platform: 'browser', target: 'es2022', logLevel: 'error', define: { 'import.meta.env.BASE_URL': '"/arx/"', 'import.meta.env.DEV': 'false', __ARX_BUILD__: '"test"' },
  })).outputFiles[0]!.text;
  await page.setViewportSize({ width: 1280, height });
  await page.route(`${ORIGIN}/**`, (r) => (new URL(r.request().url()).pathname === '/arx/' ? r.fulfill({ contentType: 'text/html', body: '<!doctype html><html><body style="margin:0"></body></html>' }) : r.fulfill({ status: 404, body: '{}' })));
  await page.goto(`${ORIGIN}/arx/`);
  await page.addScriptTag({ content: script, type: 'module' });
  await page.evaluate(([rows, over]) => document.body.append(Object.assign(document.createElement('bare-list'), { rows, over })), [rows, over] as const);
  await expect(page.locator('[data-row]').first()).toBeAttached();
}
const draws = (page: Page) => page.locator('bare-list').evaluate((el) => (el as unknown as { draws: number }).draws);

for (const [height, over, rows] of [[620, 300, 40], [820, 200, 60], [620, 500, 12]] as const)
  test(`a bare list under something that can shrink comes to rest: ${rows} rows, ${height} high`, async ({ page }) => {
    await bare(page, height, over, rows);
    await frames(page, '[data-row]', 60);
    const before = await draws(page);
    const seen = await frames(page, '[data-row]', 60);
    expect([...new Set(seen)], 'the same rows in every frame').toHaveLength(1);
    expect(await draws(page), 'nothing is drawn again').toBe(before);
    expect(await cut(page, '[data-row]')).toBe(0);
    // a window of another height, and back: it is measured each time, and comes to rest each time
    for (const h of [height + 200, height]) {
      await page.setViewportSize({ width: 1280, height: h });
      await frames(page, '[data-row]', 60);
      const at = await draws(page);
      expect([...new Set(await frames(page, '[data-row]', 30))]).toHaveLength(1);
      expect(await draws(page)).toBe(at);
      expect(await cut(page, '[data-row]')).toBe(0);
    }
  });

for (const over of [0, 300])
  test(`a bar that opens and closes, slowly or before it was open, leaves the pages of the room that stayed${over ? ', also under something that can shrink' : ''}`, async ({ page }) => {
    await bare(page, 620, over, 40);
    const now = async () => {
      await frames(page, '[data-row]', 60);
      const seen = [...new Set(await frames(page, '[data-row]', 20))];
      expect(seen, 'at rest').toHaveLength(1);
      expect(await cut(page, '[data-row]')).toBe(0);
      return seen[0]!;
    };
    /** Opens and closes the bar, waiting this many frames after each. */
    const turn = (waits: number[]) => page.locator('bare-list').evaluate(async (el, waits) => {
      for (const n of waits) {
        el.toggleAttribute('open');
        for (let i = 0; i < n; i++) await new Promise((done) => requestAnimationFrame(done));
      }
    }, waits);
    const closed = await now();
    await turn([1]);
    const open = await now();
    if (!over) expect(open, 'the open bar leaves room for fewer rows').not.toBe(closed);
    await turn([1]);
    expect(await now(), 'closed again: the pages that were there').toBe(closed);
    for (const waits of [[3, 3, 3, 1], [5, 2, 4, 6, 2, 1], [1, 1, 1, 1], [8, 8, 2, 2, 1, 1]]) {
      await turn(waits);
      expect(await now(), `after ${waits.join()} frames`).toBe(closed);
    }
    await turn([4, 4, 1]);
    expect(await now()).toBe(open);
  });

const WAIT = [['pc-1', 'אבי כהן', 1042], ['pc-2', 'דנה לוי', null], ['pc-3', 'יוסי מזרחי', 1050], ['pc-4', 'רון ביטון', null], ['pc-5', 'משה פרץ', 1051], ['pc-6', 'גיא אזולאי', 1052], ['pc-7', 'עומר דהן', null], ['pc-8', 'שי מלכה', 1060]] as const;
/** Known limit, not covered here (EXTERNAL-LIST-ROOM-2880): in a low window the panel leaves the list less room than one row, on a tablet on its side next to nothing. The list is at rest there, and a
 * person still sees no whole row. These cases say it in their name, so that a pass is not read as "the list can be used"; the others must show at least one whole row. */
const NO_ROOM = ['a laptop', 'a tablet on its side'];
for (const [name, width, height] of [['a desktop', 1440, 900], ['a laptop', 1366, 768], ['a tablet on its side', 1024, 768], ['a tablet', 800, 1280], ['a phone', 390, 844]] as const)
  for (const waiting of [2, 8])
    test(`external access on ${name}: with ${waiting} technicians that wait, the list comes to rest${NO_ROOM.includes(name) ? ' (known limit: no whole row is seen)' : ''}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await serveApp(page, XNOW.toISOString());
      await installExternalMock(page, {});
      await page.route('**/api/v1/access-grants/pending-contacts**', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ pending: WAIT.slice(0, waiting).map(([contact_id, name, ticket_number]) => (
        { contact_id, name, vendor: 'שירות מעליות', ticket_number, since: '2026-10-12T08:00:00Z', days: 9, days_left: 81 })), retention_days: 90, max_per_vendor: 10, tickets_on: true }) }));
      await page.goto(`${ORIGIN}/?design=a&scheme=light#/wiskey/external`);
      const rows = 'access-external-screen [data-grant]';
      await expect(page.locator('access-external-screen [data-pending]')).toHaveCount(waiting);
      await expect(page.locator(rows).first()).toBeVisible();
      const seen = [...new Set((await frames(page, rows, 120)).slice(60))];
      const box = await page.locator(rows).evaluateAll((all) => {
        const list = all[0]!.parentElement as HTMLElement, end = list.getBoundingClientRect().bottom + 1;
        return { room: list.clientHeight, rows: all.length, whole: all.filter((r) => r.getBoundingClientRect().bottom <= end).length, row: Math.round(all[0]!.getBoundingClientRect().height) };
      });
      if (process.env.SW_SHOTS) { // a picture, and how much of the list a person sees
        await page.screenshot({ path: path.join(process.env.SW_SHOTS, `${width}x${height}-${waiting}.png`), fullPage: width < 1024 });
        const over = await page.locator('access-external-screen [data-pending-panel]').evaluate((el) => el.clientHeight);
        appendFileSync(path.join(process.env.SW_SHOTS, 'rows.txt'), `${width}x${height} waiting ${waiting}: ${JSON.stringify(box)} panel ${over}, at rest: ${seen.length === 1}\n`);
      }
      expect(seen, 'the same rows in every frame').toHaveLength(1);
      if (!NO_ROOM.includes(name)) expect(box.whole, 'a whole row is seen').toBeGreaterThan(0);
    });
