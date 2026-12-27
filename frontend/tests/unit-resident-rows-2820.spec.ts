import { test, expect, type Page } from '@playwright/test';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

// RESIDENT-ROWS-2820: "my bookings" and the list of the rooms are cut into pages by the height of the rows that are drawn. The entries are not equally
// high (a displaced one has a sentence and two buttons, an ended one has neither), so a page of the list settles on one length for every
// height of the screen, and shows every entry whole.
//   npx playwright test -c playwright.unit.config.ts tests/unit-resident-rows-2820.spec.ts --workers=1
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ORIGIN = 'http://arx.test';
const LOADERS = { '.glb': 'empty', '.png': 'empty', '.jpg': 'empty', '.svg': 'text', '.css': 'text', '.woff2': 'empty', '.hdr': 'empty', '.ktx2': 'empty', '.wasm': 'empty' } as const;
test.use({ serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem' });

let js = '';
test.beforeAll(async () => {
  const out = await build({
    stdin: { contents: "import '../design/boot';\nimport '../calendars/resident';\n(window as unknown as { up: boolean }).up = true;", resolveDir: path.join(HERE, '../src/shell'), loader: 'ts' },
    bundle: true, write: false, format: 'esm', platform: 'browser', target: 'es2022', tsconfig: path.join(HERE, '../tsconfig.json'), loader: LOADERS,
    define: { 'import.meta.env.BASE_URL': '"/app/"', 'import.meta.env.DEV': 'false', __ARX_BUILD__: '"test"' },
  });
  js = out.outputFiles[0].text;
});

type Case = { states: string[]; past?: boolean; letters?: number; until?: 'start' | '24h'; every?: number };
async function open(page: Page, width: number, { states, past = false, letters = 100, until = 'start', every = 5 }: Case): Promise<void> {
  await page.setViewportSize({ width, height: 900 });
  await page.route(`${ORIGIN}/**`, (route) => new URL(route.request().url()).pathname === '/app/'
    ? route.fulfill({ contentType: 'text/html', body: `<!doctype html><html lang="he" dir="rtl" style="font-size:${letters}%"><head><title>t</title></head><body style="margin:0"></body></html>` })
    : route.fulfill({ contentType: 'application/json', body: '{}' }));
  await page.goto(`${ORIGIN}/app/`);
  await page.addScriptTag({ content: js, type: 'module' });
  await page.waitForFunction(() => 'up' in window);
  await page.evaluate(({ list, ended, limit, hours }) => {
    const now = new Date(2026, 11, 26, 9, 0);
    const items = Array.from({ length: 24 }, (_, i) => {
      const start = new Date(now.getTime() + (ended ? -(24 - i) : i + 1) * hours * 3_600_000);
      return { occurrence_id: `o${i}`, event_id: `e${i}`, calendar_id: 'r', room_calendar_ids: ['r'], start: start.toISOString(), end: new Date(start.getTime() + 3_600_000).toISOString(), title: `פגישה ${i}`,
        on_behalf_label: null, organizer: null, recurring: false, state: list[i % list.length], kind: 'booking' };
    });
    const ui = { resident_pending_display: 'count', resident_cancel_until: limit, resident_rooms: 'bookable' };
    const el = document.createElement('cal-resident') as HTMLElement & { ctx: unknown };
    el.style.cssText = 'block-size:700px;padding:8px;box-sizing:border-box';
    el.ctx = { api: { roomsDay: () => Promise.resolve({ rooms: [] }), mine: () => Promise.resolve({ occurrences: items }) }, access: { ui }, cals: [{ id: 'r', name: 'חדר ישיבות', my_role: 'book' }], now, device: 'phone' };
    document.body.append(el);
  }, { list: states, ended: past, limit: until, hours: every });
  await page.locator('[data-res-tab="mine"]').click();
  if (past) await page.locator('[data-res-past]').click();
  await expect(page.locator('.bk').first()).toBeVisible();
}

/** What the list does at each height: how often its length changes after it had time to settle, and the entries that are cut. */
const sweep = (page: Page) => page.evaluate(async () => {
  const host = document.querySelector('cal-resident') as unknown as HTMLElement & { page: number };
  const root = host.shadowRoot as ShadowRoot;
  const rows = () => [...root.querySelectorAll<HTMLElement>('.bk')];
  const frames = async (n: number, each?: () => void) => { for (let i = 0; i < n; i++) { await new Promise(requestAnimationFrame); each?.(); } };
  const moves: string[] = [];
  const cut: string[] = [];
  const seen: number[] = [];
  const high = new Set<number>();
  for (let h = 460; h <= 860; h += 20) {
    host.style.blockSize = `${h}px`;
    for (const at of [1, 2]) {
      host.page = at;
      await frames(12);
      let changes = 0;
      let last = rows().length;
      await frames(20, () => { if (rows().length !== last) changes += 1; last = rows().length; });
      for (const r of rows()) high.add(r.offsetHeight);
      if (changes) moves.push(`${h}px page ${at}: ${changes}`);
      const box = root.querySelector('.list')?.getBoundingClientRect() as DOMRect;
      const bottom = rows().at(-1)?.getBoundingClientRect().bottom ?? 0;
      if (!changes && rows().length > 1 && bottom > box.bottom + 1) cut.push(`${h}px page ${at}: ${Math.round(bottom - box.bottom)}px`);
      if (at === 1) seen.push(last);
    }
  }
  return { moves, cut, seen, high: [...high].sort((a, b) => a - b) };
});

const CASES: Record<string, Case> = {
  'what comes next, one displaced among the approved': { states: ['confirmed', 'confirmed', 'displaced', 'confirmed', 'pending'] },
  'approved ones that can no longer be cancelled beside those that can': { states: ['confirmed'], until: '24h' },
  'one that waits before those that can no longer be cancelled': { states: ['pending', 'confirmed', 'confirmed'], until: '24h', every: 1 },
  'one that can no longer be cancelled after some that wait': { states: ['pending', 'pending', 'confirmed', 'pending', 'pending', 'pending', 'displaced'], until: '24h', every: 1 },
  'letters of 150%, one displaced': { states: ['confirmed', 'confirmed', 'displaced', 'confirmed', 'pending'], letters: 150 },
};
for (const width of [390, 360]) {
  for (const [name, what] of Object.entries(CASES)) {
    if (width === 360 && what.every !== 1) continue; // the two orders that flickered, on the narrow phone too
    test(`the list settles and cuts nothing: ${name}, ${width}`, async ({ page }) => {
      test.setTimeout(120_000); // it stands for half a second at every height
      await open(page, width, what);
      const got = await sweep(page);
      console.log(`[bk] ${width} ${name}: heights ${got.high} rows ${got.seen}`);
      expect.soft(got.moves).toEqual([]);
      expect(got.cut).toEqual([]);
      expect(got.seen.at(-1), 'a higher screen holds more').toBeGreaterThan(got.seen[0] as number);
    });
  }
}
