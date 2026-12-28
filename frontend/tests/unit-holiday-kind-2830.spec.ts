import { expect, test, type Page } from '@playwright/test';
import { build } from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// HOLIDAY-KIND-2830 (docs/changes/HOLIDAY-KIND-2830.md): the lists of the door calendar show the kind that is saved, or that the next save will save.
// An option somebody picked by hand no longer follows its `selected` attribute. So a list goes wrong when its value returns to an option that was picked before:
// another one, the first one, another one again.
// The real component, bundled with esbuild, on a mocked page (no backend, no dev server; nothing is saved anywhere).
//   npx playwright test -c playwright.unit.config.ts tests/unit-holiday-kind-2830.spec.ts
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ORIGIN = 'http://arx.test';
test.use({ serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem', viewport: { width: 1440, height: 900 } });

let bundled = '';
async function bundle(): Promise<string> {
  bundled ||= (await build({
    stdin: { contents: "import '../design/boot';\nimport '../door-windows/holidays';", resolveDir: path.join(HERE, '../src/shell'), loader: 'ts' },
    bundle: true, write: false, format: 'esm', platform: 'browser', target: 'es2022', tsconfig: path.join(HERE, '../tsconfig.json'), logLevel: 'error',
    loader: { '.glb': 'empty', '.png': 'empty', '.jpg': 'empty', '.svg': 'text', '.css': 'text', '.woff2': 'empty', '.hdr': 'empty', '.ktx2': 'empty', '.wasm': 'empty' },
    define: { 'import.meta.env.BASE_URL': '"/"', 'import.meta.env.DEV': 'false', __ARX_BUILD__: '"test"' },
  })).outputFiles[0]!.text;
  return bundled;
}
type Day = { date: string; kind: string; name_he: string; source: string; generated_kind: string | null };

/** The holiday list of door windows over `days`; `puts`: what was saved; with `refuse` the server refuses a save. */
async function calendar(page: Page, days: Day[] = []) {
  const site = { puts: [] as string[][], refuse: false };
  await page.routeWebSocket(/.*/, () => undefined);
  await page.route(`${ORIGIN}/**`, (r) => {
    const req = r.request();
    const p = new URL(req.url()).pathname;
    const json = (body: unknown, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    const no = (status: number) => json({ code: 'refused', user_message: 'x', retryable: false, correlation_id: 'c', details: {} }, status);
    if (p === '/') return r.fulfill({ contentType: 'text/html; charset=utf-8', body: '<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"></head><body></body></html>' });
    if (p !== '/api/v1/doors/windows/calendar') return no(404);
    if (req.method() !== 'PUT') return json({ generator: 'israel', holidays: days });
    if (site.refuse) return no(409);
    for (const d of (req.postDataJSON() as { days: { on_date: string; day_type: string; label: string }[] }).days) {
      site.puts.push([d.on_date, d.day_type]);
      const at = days.findIndex((x) => x.date === d.on_date);
      const was = at < 0 ? undefined : days.splice(at, 1)[0];
      days.push({ date: d.on_date, kind: d.day_type, name_he: d.label, source: 'manual', generated_kind: was?.generated_kind ?? null });
    }
    days.sort((a, b) => a.date.localeCompare(b.date));
    return json({ ok: true });
  });
  await page.goto(`${ORIGIN}/`);
  await page.addScriptTag({ content: await bundle(), type: 'module' });
  await page.evaluate(async () => {
    await customElements.whenDefined('door-holidays');
    document.body.append(Object.assign(document.createElement('door-holidays'), { open: true, canManage: true, today: '2026-12-20' }));
  });
  return site;
}
const row = (page: Page, date: string) => page.locator(`[data-dw-holiday="${date}"]`);
const question = (page: Page) => page.locator('[data-dw-confirm]');
const answer = async (page: Page, yes: boolean) => {
  await question(page).locator(`[slot="footer"] > sw-button${yes ? '[data-dw-confirm-btn]' : ':not([data-dw-confirm-btn])'}`).click();
  await expect(question(page)).toHaveCount(0);
};

/** Saves the day of the form and answers yes; the kind its list showed. */
async function add(page: Page, date: string, picks: string[] = []): Promise<string> {
  await page.locator('#dwh-date').fill(date);
  for (const k of picks) await page.locator('#dwh-kind').selectOption(k);
  const shown = await page.locator('#dwh-kind').inputValue();
  await page.locator('[data-dw-add-save]').click();
  await answer(page, true);
  await expect(row(page, date)).toBeVisible();
  await expect(page.locator('#dwh-date')).toHaveValue('');
  return shown;
}

test('one pick: the next day is saved with the kind the list shows', async ({ page }) => {
  const site = await calendar(page);
  await add(page, '2026-12-24', ['closed']);
  const shown = await add(page, '2026-12-25');
  expect(site.puts).toEqual([['2026-12-24', 'closed'], ['2026-12-25', shown]]);
});

test('a pick, the first kind, the pick again: the next day is saved with the kind the list shows', async ({ page }) => {
  const site = await calendar(page);
  await add(page, '2026-12-24', ['closed', 'holiday', 'closed']);
  const shown = await add(page, '2026-12-25');
  expect(site.puts, 'saved, and shown').toEqual([['2026-12-24', 'closed'], ['2026-12-25', shown]]);
});

test('a cancel and a refusal leave the form as it was', async ({ page }) => {
  const site = await calendar(page);
  const kind = page.locator('#dwh-kind');
  await page.locator('#dwh-date').fill('2026-12-24');
  for (const k of ['closed', 'holiday', 'closed']) await kind.selectOption(k);
  await page.locator('[data-dw-add-save]').click();
  await answer(page, false);
  await expect(kind).toHaveValue('closed');
  site.refuse = true;
  await page.locator('[data-dw-add-save]').click();
  await answer(page, true);
  await expect(kind).toHaveValue('closed');
  site.refuse = false;
  await page.locator('[data-dw-add-save]').click();
  await answer(page, true);
  await expect(row(page, '2026-12-24')).toBeVisible();
  expect(site.puts).toEqual([['2026-12-24', 'closed']]);
});

test('the list of a row shows the kind that was saved for its day', async ({ page }) => {
  const site = await calendar(page, [{ date: '2026-12-26', kind: 'holiday', name_he: 'חג', source: 'generated', generated_kind: 'holiday' }]);
  const day = row(page, '2026-12-26');
  await day.locator('select').selectOption('closed');
  await answer(page, true);
  await expect(day).toHaveAttribute('data-dw-kind', 'closed');
  expect(site.puts).toEqual([['2026-12-26', 'closed']]);
  await expect.soft(day.locator('select'), 'saved').toHaveValue('closed');
  // another day takes its place in the list: each row still shows its own kind
  await add(page, '2026-12-22', ['holiday_eve']);
  await expect(row(page, '2026-12-22').locator('select'), 'the day before it').toHaveValue('holiday_eve');
  await expect(day.locator('select'), 'the day itself').toHaveValue('closed');
});

test('the list of a row returns to the kind of its day after a cancel and a refusal', async ({ page }) => {
  const site = await calendar(page, [{ date: '2026-12-26', kind: 'holiday', name_he: 'חג', source: 'generated', generated_kind: 'holiday' }]);
  const list = row(page, '2026-12-26').locator('select');
  await list.selectOption('closed');
  await answer(page, false);
  await expect(list).toHaveValue('holiday');
  site.refuse = true;
  await list.selectOption('closed');
  await answer(page, true);
  await expect(list).toHaveValue('holiday');
  expect(site.puts).toEqual([]);
});
