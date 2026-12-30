import type { Page } from '@playwright/test';
import { build, type Plugin } from 'esbuild';
import { globSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FRONT_SETTLE_MS } from '../../src/components/incoming-call-logic';

/** The whole application, bundled with esbuild, on a mocked page: no backend and no dev server (as unit-home-confirm-double-2830). */
const TESTS = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const ORIGIN = 'http://arx.test';

/** `import.meta.glob('...', { eager: true })` belongs to Vite: here it becomes the imports it stands for (the pages of electricity and water). */
const globs: Plugin = {
  name: 'eager-globs',
  setup: (b) =>
    b.onLoad({ filter: /[\\/]src[\\/]screens[\\/][a-z-]+\.ts$/ }, ({ path: file }) => {
      const text = readFileSync(file, 'utf8');
      if (!text.includes('import.meta.glob(')) return undefined;
      const contents = text.replace(/import\.meta\.glob\('([^']+)', \{ eager: true \}\);/g, (_, pattern: string) =>
        globSync(pattern, { cwd: path.dirname(file) }).sort().map((f) => `import './${f.replaceAll('\\', '/')}';`).join(' '));
      return { contents, loader: 'ts' };
    }),
};

const bundled = new Map<string, string>();
/** The files of the application by address; in parts, because modules that wait for one another do not start inside one file. */
async function bundle(): Promise<Map<string, string>> {
  if (!bundled.size)
    for (const f of (await build({
      entryPoints: { app: path.join(TESTS, '../src/main.ts') },
      bundle: true, plugins: [globs], splitting: true, outdir: TESTS, write: false, format: 'esm', platform: 'browser', target: 'es2022', tsconfig: path.join(TESTS, '../tsconfig.json'), logLevel: 'error',
      loader: { '.glb': 'empty', '.png': 'empty', '.jpg': 'empty', '.svg': 'text', '.css': 'text', '.woff2': 'empty', '.hdr': 'empty', '.ktx2': 'empty', '.wasm': 'empty' },
      define: { 'import.meta.env.BASE_URL': '"/"', 'import.meta.env.DEV': 'false', __ARX_BUILD__: '"test"' },
    })).outputFiles) bundled.set(`/${path.basename(f.path)}`, f.text);
  return bundled;
}

/** The page, its script and a clock that starts at `now`; the mocks a case installs after this answer the API. */
export async function serveApp(page: Page, now: string): Promise<void> {
  const files = await bundle();
  const css = readFileSync(path.join(TESTS, '../src/styles/base.css'), 'utf8');
  await page.clock.install({ time: new Date(now) });
  await page.routeWebSocket(/.*/, () => undefined);
  await page.route(`${ORIGIN}/**`, (r) => {
    const p = new URL(r.request().url()).pathname;
    if (files.has(p)) return r.fulfill({ contentType: 'text/javascript; charset=utf-8', body: files.get(p)! });
    if (p === '/') return r.fulfill({ contentType: 'text/html; charset=utf-8', body: `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}</style><script type="module" src="app.js"></script></head><body><sw-app></sw-app></body></html>` });
    return r.fulfill({ status: 404, body: '' });
  });
}

/** Stops the page's clock: from here only the test moves it. */
export const still = async (page: Page) => page.clock.pauseAt((await page.evaluate(() => Date.now())) + 10_000);
/** The question stands on the screen for the whole settle time. */
export const stand = (page: Page) => page.clock.runFor(FRONT_SETTLE_MS);
/** The middle of an element, for real taps in one place. */
export const spot = async (page: Page, sel: string) => {
  const b = (await page.locator(sel).first().boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};
