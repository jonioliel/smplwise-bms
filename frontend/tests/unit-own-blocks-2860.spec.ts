import { test, expect, type Page } from '@playwright/test';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

// ARX-SYSTEM-ADMIN-2860: My account > Security shows an administrator of the home system the blocks on him and ends them. The real component,
// bundled as it is, on a mocked page.
//   npx playwright test -c playwright.unit.config.ts tests/unit-own-blocks-2860.spec.ts --workers=1

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ORIGIN = 'http://arx.test';
const V1 = '/arx/api/v1';
const BLOCKS = [{ id: 'b-1', role_name: 'מנהל מערכת', scope_name: 'כל ההתקנה', group: null }, { id: 'b-2', role_name: 'צופה', scope_name: 'קומה 2', group: 'צוות לילה' }];

test.use({ serviceWorkers: 'block' });

async function open(page: Page, blocks: typeof BLOCKS | undefined, refuse = false): Promise<string[]> {
  const ended: string[] = [];
  let left = blocks;
  await page.route(`${ORIGIN}/**`, async (route) => {
    const req = route.request();
    const p = new URL(req.url()).pathname;
    const json = (status: number, body: unknown) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (p === '/arx/') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><html lang="he" dir="rtl"><head><title>t</title></head><body></body></html>' });
    if (p === `${V1}/me`) {
      return json(200, { user: { id: 'u-owner', username: 'owner', display_name: 'בעלים', source: 'ingress' }, has_access: false, permissions_installation: [], permissions_any: [], ...(left?.length ? { own_blocks: left } : {}) });
    }
    if (req.method() === 'DELETE') {
      if (refuse) return json(403, { code: 'system_admin_inside_only', user_message: 'רק מתוך הרשת של הבניין.', details: {} });
      const id = p.split('/').pop()!;
      ended.push(p);
      left = left?.filter((b) => b.id !== id);
      return route.fulfill({ status: 204 });
    }
    return json(404, { code: 'not_found', user_message: '', details: {} });
  });
  const code = (await build({
    stdin: { contents: "import '../design/boot';\nimport { loadSession } from '../api/session';\nimport '../components/sw-own-blocks';\nwindow.__ready = loadSession();\n", resolveDir: path.join(HERE, '../src/arx'), loader: 'ts' },
    bundle: true, write: false, format: 'esm', platform: 'browser', target: 'es2022', tsconfig: path.join(HERE, '../tsconfig.json'),
    define: { 'import.meta.env.BASE_URL': '"/arx/"' },
  })).outputFiles[0]!.text;
  await page.goto(`${ORIGIN}/arx/`);
  await page.addScriptTag({ content: code, type: 'module' });
  await page.evaluate(async () => {
    await (window as unknown as { __ready: Promise<unknown> }).__ready;
    document.body.appendChild(document.createElement('sw-own-blocks'));
  });
  return ended;
}

test('each block is named and ended, and the list follows', async ({ page }) => {
  const ended = await open(page, BLOCKS);
  const row = (id: string) => page.locator(`sw-own-blocks [data-own-block="${id}"]`);
  for (const words of ['מנהל מערכת', 'כל ההתקנה']) await expect(row('b-1')).toContainText(words);
  await expect(row('b-2')).toContainText('דרך הקבוצה "צוות לילה"');
  await row('b-1').getByRole('button').click();
  await expect(row('b-1')).toHaveCount(0);
  await expect(row('b-2')).toBeVisible();
  expect(ended).toEqual([`${V1}/access/bindings/b-1`]);
});

test('a refusal is said and the block stays', async ({ page }) => {
  await open(page, BLOCKS, true);
  await page.locator('sw-own-blocks [data-own-block="b-1"]').getByRole('button').click();
  await expect(page.locator('sw-own-blocks [role="alert"]')).toContainText('רק מתוך הרשת של הבניין');
  await expect(page.locator('sw-own-blocks [data-own-block="b-1"]')).toBeVisible();
});

test('without a block nothing is drawn', async ({ page }) => {
  await open(page, undefined);
  await expect(page.locator('sw-own-blocks')).toBeAttached();
  await expect(page.locator('sw-own-blocks section')).toHaveCount(0);
});
