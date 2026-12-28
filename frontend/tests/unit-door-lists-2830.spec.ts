import { expect, test, type Page } from '@playwright/test';
import { build } from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// DOOR-LISTS-2830 (docs/changes/DOOR-LISTS-2830.md): after a save the lists of the panel show what the next save will send.
// An option somebody picked by hand no longer follows its `selected` attribute. So a list goes wrong when its value returns to an option that was picked before:
// another one, the first one, another one again.
// The real component, bundled with esbuild, on a mocked page (no backend, no dev server; nothing is saved anywhere).
//   npx playwright test -c playwright.unit.config.ts tests/unit-door-lists-2830.spec.ts
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ORIGIN = 'http://arx.test';
test.use({ serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem', viewport: { width: 1440, height: 900 } });

let bundled = '';
async function bundle(): Promise<string> {
  bundled ||= (await build({
    stdin: { contents: "import '../design/boot';\nimport '../door-windows/emergency-grants';", resolveDir: path.join(HERE, '../src/shell'), loader: 'ts' },
    bundle: true, write: false, format: 'esm', platform: 'browser', target: 'es2022', tsconfig: path.join(HERE, '../tsconfig.json'), logLevel: 'error',
    loader: { '.glb': 'empty', '.png': 'empty', '.jpg': 'empty', '.svg': 'text', '.css': 'text', '.woff2': 'empty', '.hdr': 'empty', '.ktx2': 'empty', '.wasm': 'empty' },
    define: { 'import.meta.env.BASE_URL': '"/"', 'import.meta.env.DEV': 'false', __ARX_BUILD__: '"test"' },
  })).outputFiles[0]!.text;
  return bundled;
}
const PLACES = [
  { scope_type: 'installation', scope_id: '*', name: 'כל ההתקנה' },
  { scope_type: 'building', scope_id: 'b1', name: 'בניין א' },
  { scope_type: 'building', scope_id: 'b2', name: 'בניין ב' },
];
type Sent = { user_id: string; scope_type: string; scope_id: string };

/** The panel over three people and three places; `sent`: what was saved; with `refuse` the server refuses a save. */
async function panel(page: Page) {
  const site = { sent: [] as string[][], refuse: false };
  const holders: Record<string, unknown>[] = [];
  await page.route(`${ORIGIN}/**`, (r) => {
    const req = r.request();
    const p = new URL(req.url()).pathname.replace('/api/v1/doors/emergency/', '');
    const json = (body: unknown, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    const no = (status: number) => json({ code: 'refused', user_message: 'x', retryable: false, correlation_id: 'c', details: {} }, status);
    if (p === '/') return r.fulfill({ contentType: 'text/html; charset=utf-8', body: '<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"></head><body></body></html>' });
    if (p === 'grants' && req.method() === 'GET')
      return json({ basis: 'system_admin', default_hours: 8, max_hours: 24, can_no_expiry: true, role_name: 'x', holders, scopes: PLACES, candidates: ['u1', 'u2', 'u3'].map((id) => ({ id, name: `משתמש ${id.slice(1)}` })) });
    if (site.refuse) return no(409);
    if (p === 'grants') {
      const b = req.postDataJSON() as Sent;
      site.sent.push([b.user_id, `${b.scope_type}:${b.scope_id}`]);
      holders.push({ id: `h${site.sent.length}`, subject_kind: 'user', subject_id: b.user_id, name: b.user_id, scope_type: b.scope_type, scope_id: b.scope_id, scope_name: PLACES.find((x) => x.scope_id === b.scope_id)!.name,
        expires_at: null, created_at: '2026-12-28T08:00:00Z', assigned_by: null, assigned_by_name: '', role_name: 'x' });
      return json({ grant: { id: `h${site.sent.length}`, user_id: b.user_id, scope_type: b.scope_type, scope_id: b.scope_id, expires_at: null, revision: 1 } });
    }
    const gone = /^grants\/(.+)\/revoke$/.exec(p)?.[1];
    if (!gone) return no(404);
    holders.splice(holders.findIndex((h) => h.id === gone), 1);
    return json({ ok: true });
  });
  await page.goto(`${ORIGIN}/`);
  await page.addScriptTag({ content: await bundle(), type: 'module' });
  await page.evaluate(async () => {
    await customElements.whenDefined('door-emergency-grants');
    document.body.append(Object.assign(document.createElement('door-emergency-grants'), { open: true }));
  });
  const person = page.locator('[data-dw-grant-person]');
  const place = page.locator('[data-dw-grant-place]');
  const add = page.locator('[data-dw-grant-add]');
  await expect(place).toHaveValue('installation:*');
  return { site, person, place, add };
}

const rows = (page: Page, n: number) => expect(page.locator('[data-dw-grant-revoke]')).toHaveCount(n);

test('one pick: the next save sends the place the list shows', async ({ page }) => {
  const { site, person, place, add } = await panel(page);
  await person.selectOption('u1');
  await place.selectOption('building:b2');
  await add.click();
  await rows(page, 1);
  await expect(person, 'nobody is chosen').toHaveValue('');
  await person.selectOption('u2');
  const shown = await place.inputValue();
  await add.click();
  await rows(page, 2);
  expect(site.sent).toEqual([['u1', 'building:b2'], ['u2', shown]]);
});

test('a pick, the first place, the pick again: the next save sends the place the list shows', async ({ page }) => {
  const { site, person, place, add } = await panel(page);
  await person.selectOption('u1');
  for (const p of ['building:b2', 'installation:*', 'building:b2']) await place.selectOption(p);
  await add.click();
  await rows(page, 1);
  await person.selectOption('u2');
  const shown = await place.inputValue();
  await add.click();
  await rows(page, 2);
  expect(site.sent, 'sent, and shown').toEqual([['u1', 'building:b2'], ['u2', shown]]);
});

test('nobody is chosen after a save, also when the empty line was picked before', async ({ page }) => {
  const { person, add } = await panel(page);
  for (const p of ['u1', '', 'u1']) await person.selectOption(p);
  await add.click();
  await rows(page, 1);
  await expect(person).toHaveValue('');
});

test('the chosen place stays after a save, a refusal and a row taken off the list', async ({ page }) => {
  const { site, person, place, add } = await panel(page);
  await person.selectOption('u1');
  await place.selectOption('building:b2');
  site.refuse = true;
  await add.click();
  await expect(page.locator('[data-dw-grants-error]')).toBeVisible();
  await expect(person).toHaveValue('u1');
  await expect(place).toHaveValue('building:b2');
  site.refuse = false;
  await add.click();
  await rows(page, 1);
  await expect.soft(place, 'after a save').toHaveValue('building:b2');
  await place.selectOption('building:b1');
  await person.selectOption('u3');
  await page.locator('[data-dw-grant-revoke]').click();
  await page.locator('[data-dw-grant-revoke-confirm]').click();
  await expect(page.locator('[data-dw-grants-none]')).toBeVisible();
  await expect.soft(place, 'after a row was taken off').toHaveValue('building:b1');
  await expect(person).toHaveValue('u3');
  await add.click();
  await rows(page, 1);
  expect(site.sent).toEqual([['u1', 'building:b2'], ['u3', 'building:b1']]);
  // opened again, the panel starts as it always did
  const show = (open: boolean) => page.evaluate((o) => { (document.querySelector('door-emergency-grants') as unknown as { open: boolean }).open = o; }, open);
  await show(false);
  await expect(place).toHaveCount(0);
  await show(true);
  await expect(place).toHaveValue('installation:*');
});
