import { test, expect, type Page, type Route } from '@playwright/test';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

// REVIEW-2600B-FIXES (docs/changes/REVIEW-2600B-FIXES.md; review private/planning/review_2600b_fable.md findings 5 and 6), on the REAL
// code - bundled with esbuild (as unit-fe5-2580-ui.spec.ts) and run on a mocked page (no backend, no dev server):
// - finding 5: the phone sheet of the player's explanation panel (sw-player-pop) and sw-sheet keep Tab inside themselves, and a slotted
//   component with its own shadow root (sw-arrival-panel's action buttons) counts as inside: Tab goes close -> action 1 -> action 2 ->
//   close. Before the fix the second action was unreachable with Tab (close -> action 1 -> close -> ...).
// - finding 6: a camera card's default title (the camera's name) fits the server's title rule: at most 60 code points, no control
//   characters (routers/device_layouts.py LayoutItem.title).
//   npx playwright test -c playwright.unit.config.ts tests/unit-review-2600b-fixes.spec.ts --workers=1

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ORIGIN = 'http://arx.test';

test.use({ serviceWorkers: 'block' });

let bundled = '';
async function bundle(): Promise<string> {
  if (bundled) return bundled;
  const out = await build({
    stdin: {
      contents: [
        "import '../design/boot';",
        "import '../components/sw-player-pop';",
        "import '../components/sw-arrival-panel';",
        "import '../components/sw-sheet';",
        "import { cameraCardDefinition, layoutTitle, LAYOUT_TITLE_MAX } from '../screens/devices-camera-card';",
        // a slotted component with its own shadow root and two buttons (the shape of sw-arrival-panel, for sw-sheet)
        "class XTwo extends HTMLElement { constructor() { super(); const r = this.attachShadow({ mode: 'open' }); r.innerHTML = '<button type=\"button\" data-b=\"one\">1</button><button type=\"button\" data-b=\"two\">2</button>'; } }",
        "customElements.define('x-two', XTwo);",
        'Object.assign(window as unknown as Record<string, unknown>, { T: { cameraCardDefinition, layoutTitle, LAYOUT_TITLE_MAX } });',
      ].join('\n'),
      resolveDir: path.join(HERE, '../src/shell'),
      loader: 'ts',
    },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'browser',
    target: 'es2022',
    tsconfig: path.join(HERE, '../tsconfig.json'),
    loader: { '.glb': 'empty', '.png': 'empty', '.jpg': 'empty', '.svg': 'text', '.css': 'text', '.woff2': 'empty', '.hdr': 'empty', '.ktx2': 'empty', '.wasm': 'empty' },
    define: { 'import.meta.env.BASE_URL': '"/app/"', 'import.meta.env.DEV': 'false', __ARX_BUILD__: '"test"' },
  });
  bundled = out.outputFiles[0].text;
  return bundled;
}

async function setup(page: Page): Promise<void> {
  await page.routeWebSocket(/.*/, () => undefined);
  await page.route(`${ORIGIN}/**`, async (route: Route) => {
    const url = new URL(route.request().url());
    // the viewport meta of the app's index.html: without it a mobile emulation (the gate's Pixel 7 project, isMobile) lays the page
    // out 980 px wide, window.innerWidth is 980 and the explanation panel opens as the desktop popover instead of the phone sheet
    if (url.pathname === '/app/') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><html lang="he" dir="rtl"><head><meta name="viewport" content="width=device-width, initial-scale=1"><title>t</title></head><body></body></html>' });
    return route.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ code: 'not_found', user_message: 'x', retryable: false, correlation_id: 'c', details: {} }) });
  });
  await page.goto(`${ORIGIN}/app/`);
  await page.addScriptTag({ content: await bundle(), type: 'module' });
  await page.waitForFunction(() => 'T' in window);
}

/** Which control holds the focus (through shadow roots): `close`, an action name or a button's data-b. */
function focused(page: Page): Promise<string> {
  return page.evaluate(() => {
    let a: Element | null = document.activeElement;
    while (a?.shadowRoot?.activeElement) a = a.shadowRoot.activeElement;
    if (!a || a === document.body) return 'body';
    if (a.hasAttribute('data-pop-close') || a.hasAttribute('data-sheet-close')) return 'close';
    return a.getAttribute('data-arrival-action') ?? a.getAttribute('data-b') ?? a.tagName.toLowerCase();
  });
}

async function tabs(page: Page, n: number, shift = false): Promise<string[]> {
  const seen: string[] = [];
  for (let i = 0; i < n; i++) {
    await page.keyboard.press(shift ? 'Shift+Tab' : 'Tab');
    seen.push(await focused(page));
  }
  return seen;
}

test.describe('finding 5: Tab reaches every action of a slotted component with its own shadow root', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('the player explanation panel as a phone sheet: close -> action 1 -> action 2 -> close, and back with Shift+Tab', async ({ page }) => {
    await setup(page);
    await page.evaluate(() => {
      const anchor = document.createElement('button');
      anchor.textContent = 'i';
      anchor.setAttribute('data-anchor', '');
      document.body.append(anchor);
      const pop = document.createElement('sw-player-pop') as HTMLElement & { anchor: HTMLElement | null; heading: string; open: boolean };
      pop.heading = 'איך הווידאו מגיע';
      const panel = document.createElement('sw-arrival-panel') as HTMLElement & { facts: unknown };
      panel.facts = {
        lead: 'הווידאו עבר לערוץ הרגיל.', tone: 'warn', link: 'MSE', quality: 'רגילה', delay: '2 שניות', method: 'MSE', why: '',
        actions: [{ action: 'retry-direct', label: 'נסה שוב קו ישיר', primary: true }, { action: 'economy', label: 'עבור לאיכות חסכונית', primary: false }],
      };
      pop.append(panel);
      document.body.append(pop);
      pop.anchor = anchor;
      pop.open = true;
    });
    // the sheet (390 px wide) moves the focus to its close button on the next frame
    await expect.poll(() => focused(page)).toBe('close');
    expect(await page.evaluate(() => document.querySelector('sw-player-pop')?.shadowRoot?.querySelector('.layer')?.classList.contains('sheet'))).toBe(true);
    expect(await tabs(page, 5)).toEqual(['retry-direct', 'economy', 'close', 'retry-direct', 'economy']);
    expect(await tabs(page, 3, true)).toEqual(['retry-direct', 'close', 'economy']);
  });

  test('sw-sheet with a slotted component that keeps its buttons in its own shadow root: both buttons, then the close button', async ({ page }) => {
    await setup(page);
    await page.evaluate(() => {
      const opener = document.createElement('button');
      opener.textContent = 'open';
      document.body.append(opener);
      opener.focus();
      const sheet = document.createElement('sw-sheet') as HTMLElement & { heading: string; open: boolean };
      sheet.heading = 'בדיקה';
      sheet.append(document.createElement('x-two'));
      document.body.append(sheet);
      sheet.open = true;
    });
    // the sheet moves the focus to its first control that is not the close button
    await expect.poll(() => focused(page)).toBe('one');
    expect(await tabs(page, 4)).toEqual(['two', 'close', 'one', 'two']);
    expect(await tabs(page, 3, true)).toEqual(['one', 'close', 'two']);
  });
});

test.describe('finding 6: the default title of a camera card fits the server rule', () => {
  test('layoutTitle cuts to 60 code points, drops control characters, keeps an ordinary name as it is', async ({ page }) => {
    await setup(page);
    const r = await page.evaluate(() => {
      type T = { layoutTitle(n: string | null | undefined): string | null; LAYOUT_TITLE_MAX: number; cameraCardDefinition(): { toLayoutItem(s: unknown, at: { x: number; y: number }, t?: string | null): { title: string | null } } };
      const t = (window as unknown as { T: T }).T;
      const long = 'מצלמה'.repeat(14); // 70 characters
      const emoji = '📷'.repeat(70); // 70 code points, 140 UTF-16 units
      const item = t.cameraCardDefinition().toLayoutItem({ kind: 'nvr', recorder_id: 'nvr-1', channel: 3 }, { x: 0, y: 0 }, long);
      return {
        max: t.LAYOUT_TITLE_MAX,
        plain: t.layoutTitle('  כניסה ראשית  '),
        long: t.layoutTitle(long),
        item: item.title,
        emoji: t.layoutTitle(emoji),
        ctrl: t.layoutTitle('חניון\t-1\n\u0007צפון\u007f'),
        bidi: t.layoutTitle('‫לובי‬ ⁧B⁩'),
        empty: [t.layoutTitle(''), t.layoutTitle(null), t.layoutTitle(undefined), t.layoutTitle('\n\t ‮')],
        none: t.cameraCardDefinition().toLayoutItem({ kind: 'nvr', recorder_id: 'nvr-1', channel: 3 }, { x: 0, y: 0 }).title,
      };
    });
    expect(r.max).toBe(60);
    expect(r.plain).toBe('כניסה ראשית');
    expect([...(r.long ?? '')].length).toBe(60);
    expect(r.long).toBe('מצלמה'.repeat(12));
    expect(r.item).toBe(r.long);
    expect([...(r.emoji ?? '')].length).toBe(60);
    expect(r.emoji).toBe('📷'.repeat(60));
    expect(r.ctrl).toBe('חניון -1 צפון');
    expect(r.bidi).toBe('לובי B');
    expect(r.empty).toEqual([null, null, null, null]);
    expect(r.none).toBeNull();
    // the server's refusal rule (routers/device_layouts.py CONTROL_RE): none of these characters is left
    for (const s of [r.plain, r.long, r.emoji, r.ctrl, r.bidi]) expect(/[\u0000-\u001f\u007f‪-‮⁦-⁩]/.test(s ?? '')).toBe(false);
  });
});
