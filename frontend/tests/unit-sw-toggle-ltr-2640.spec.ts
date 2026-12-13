import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expectKnobPlaced, knobs, type Knob } from './helpers/toggle-knob';

// SW-TOGGLE-LTR-2640: in the English interface (LTR) a sw-toggle that is ON drew its knob OUTSIDE the track, on the left. The knob starts
// at the track's inline start (`inset-inline-start`: the left edge in LTR, the right edge in RTL) and an ON switch moves it with a physical
// `translateX(-18px)` - right for Hebrew. The LTR rule meant to turn that into +18px, `:host-context([dir='ltr'][checked])`, never matched:
// `[checked]` sits on the host, while :host-context() needs ONE element (the host or an ancestor) carrying both attributes. The compact
// size (`size="sm"`, 14 px) and the Arx Soft skin's 51 x 31 switch (`:host(sw-toggle[checked][dir='ltr'])`, 20 px) had the same fault.
// The fix reads the host's own direction, `:dir(ltr)`, as sw-field / sw-pill / sw-load-bar do.
//
// Each case renders the REAL component in the app (demo mode, no backend) and measures where its knob is drawn
// (tests/helpers/toggle-knob.ts). The knob must sit inside the track, at the inline end when ON and at the inline start when OFF, in both
// directions, both sizes, in the classic and the Arx Soft skin, in a direction island and inside a shadow root. The Hebrew transforms
// are pinned to the values they had (-18 / -14 / -20 px): Hebrew must stay pixel-identical. A page spec (the built app or the Vite dev server):
//   SW_UNIT_PAGES=1 SW_BASE_URL=http://127.0.0.1:5173/ npx playwright test -c playwright.unit.config.ts tests/unit-sw-toggle-ltr-2640.spec.ts --workers=1

type Skin = 'classic' | 'soft';

async function openApp(page: Page, skin: Skin) {
  await page.goto(`/?skin=${skin}`);
  await page.waitForFunction(() => !!customElements.get('sw-toggle'), undefined, { timeout: 60_000 });
  await page.evaluate(() => {
    if (customElements.get('tgl2640-host')) return;
    // a host with a shadow root, as every screen nests its switches
    customElements.define('tgl2640-host', class extends HTMLElement {
      constructor() {
        super();
        this.attachShadow({ mode: 'open' }).innerHTML =
          '<div><sw-toggle data-id="shadow-md-on" checked label="x" labelHidden></sw-toggle><sw-toggle data-id="shadow-sm-on" size="sm" checked label="x" labelHidden></sw-toggle></div>';
      }
    });
  });
}

/** The fixture: switches in several direction contexts, built ON (no transition runs: the first style is the final one). */
async function mount(page: Page, htmlDir: 'rtl' | 'ltr') {
  await page.evaluate((d) => {
    document.getElementById('tgl2640')?.remove();
    document.documentElement.dir = d;
    const root = document.createElement('div');
    root.id = 'tgl2640';
    root.style.cssText = 'position: fixed; inset-block-start: 8px; inset-inline-start: 8px; z-index: 2147483647; display: grid; gap: 8px; padding: 12px; background: #fff;';
    const t = (id: string, attrs: string) => `<sw-toggle data-id="${id}" ${attrs} label="x" labelHidden></sw-toggle>`;
    root.innerHTML = `
      <div data-case="plain">${t('md-off', '')}${t('md-on', 'checked')}${t('sm-off', 'size="sm"')}${t('sm-on', 'size="sm" checked')}${t('md-on-disabled', 'checked disabled')}
        <sw-toggle data-id="md-on-label" checked label="Email"></sw-toggle></div>
      <div data-case="ltr-island" dir="ltr">${t('ltr-md-on', 'checked')}${t('ltr-sm-on', 'size="sm" checked')}</div>
      <div data-case="rtl-island" dir="rtl">${t('rtl-md-on', 'checked')}${t('rtl-sm-on', 'size="sm" checked')}</div>
      <div data-case="shadow"><tgl2640-host></tgl2640-host></div>`;
    document.body.appendChild(root);
  }, htmlDir);
  await page.evaluate(async () => {
    const all = [...document.querySelectorAll('#tgl2640 sw-toggle'), ...[...document.querySelectorAll('#tgl2640 tgl2640-host')].flatMap((h) => [...h.shadowRoot!.querySelectorAll('sw-toggle')])];
    await Promise.all(all.map((el) => (el as HTMLElement & { updateComplete: Promise<unknown> }).updateComplete));
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null))));
  });
}

async function byId(page: Page): Promise<Record<string, Knob>> {
  const list = await knobs(page, '#tgl2640');
  expect(list.length, 'every fixture switch is drawn').toBe(12);
  return Object.fromEntries(list.map((k) => [k.id, k]));
}

const MD = { classic: 18, soft: 20 } as const;

for (const skin of ['classic', 'soft'] as const) {
  test.describe(`skin ${skin}`, () => {
    // passes before and after the fix: the Hebrew switches are drawn exactly as they were
    test('a Hebrew page (html dir=rtl): every Hebrew knob inside its track, at the transforms it always had', async ({ page }) => {
      await openApp(page, skin);
      await mount(page, 'rtl');
      const k = await byId(page);
      const hebrew = ['md-off', 'md-on', 'sm-off', 'sm-on', 'md-on-disabled', 'md-on-label', 'rtl-md-on', 'rtl-sm-on', 'shadow-md-on', 'shadow-sm-on'];
      for (const id of hebrew) {
        expect(k[id].dir, id).toBe('rtl');
        expectKnobPlaced(k[id]);
      }
      for (const id of ['md-on', 'md-on-disabled', 'md-on-label', 'rtl-md-on', 'shadow-md-on']) expect(k[id].tx, `${id}: the Hebrew ON transform is unchanged`).toBe(-MD[skin]);
      for (const id of ['sm-on', 'rtl-sm-on', 'shadow-sm-on']) expect(k[id].tx, `${id}: the Hebrew ON transform is unchanged`).toBe(-14);
      for (const id of ['md-off', 'sm-off']) expect(k[id].tx, `${id}: OFF is not moved`).toBe(0);
    });

    test('an LTR block inside a Hebrew page (an English text area) follows its own direction', async ({ page }) => {
      await openApp(page, skin);
      await mount(page, 'rtl');
      const k = await byId(page);
      for (const id of ['ltr-md-on', 'ltr-sm-on']) expectKnobPlaced(k[id]);
      expect(k['ltr-md-on'].dir).toBe('ltr');
      expect(k['ltr-md-on'].tx).toBe(MD[skin]);
      expect(k['ltr-sm-on'].tx).toBe(14);
    });

    test('an English page (html dir=ltr): every ON knob moves right and stays inside its track', async ({ page }) => {
      await openApp(page, skin);
      await mount(page, 'ltr');
      const k = await byId(page);
      for (const v of Object.values(k)) expectKnobPlaced(v);
      for (const id of ['md-on', 'md-on-disabled', 'md-on-label', 'ltr-md-on', 'shadow-md-on']) {
        expect(k[id].dir, id).toBe('ltr');
        expect(k[id].tx, id).toBe(MD[skin]);
      }
      for (const id of ['sm-on', 'ltr-sm-on', 'shadow-sm-on']) expect(k[id].tx, id).toBe(14);
      for (const id of ['md-off', 'sm-off']) expect(k[id].tx, `${id}: OFF is not moved`).toBe(0);
      // a Hebrew block inside an English page keeps the Hebrew transform
      expect(k['rtl-md-on'].dir).toBe('rtl');
      expect(k['rtl-md-on'].tx).toBe(-MD[skin]);
      expect(k['rtl-sm-on'].tx).toBe(-14);
    });
  });
}

test('a press in the English interface moves the knob to the right end (after the switch spring settles)', async ({ page }) => {
  await openApp(page, 'classic');
  await mount(page, 'ltr');
  const off = page.locator('#tgl2640 sw-toggle[data-id="md-off"]');
  await off.locator('button').click();
  await expect(off).toHaveAttribute('checked', '');
  await expect.poll(async () => (await byId(page))['md-off'].tx, { timeout: 5_000 }).toBe(18);
  expectKnobPlaced((await byId(page))['md-off']);
});

// The same fault in the area quick sheet: `:host-context([dir='ltr']) :host([mode='drawer']) .panel` never matched (and in Safari /
// Firefox dropped its rule, with the data-ltr fallback). The REAL rule, read from the source, on a test host: the English drawer hides
// towards the inline start (-100%) by :dir(ltr) alone (no data-ltr), the Hebrew one keeps the default (+100%).
test('the area quick sheet drawer rule: an LTR drawer hides to the inline start by :dir(ltr) alone, an RTL one is unchanged', async ({ page }) => {
  const src = readFileSync(fileURLToPath(new URL('../src/screens/area-quick-sheet-css.ts', import.meta.url)), 'utf8');
  const rule = /[^{}]*\{\s*--qc-out: -100%;\s*\}/.exec(src)?.[0];
  expect(rule, 'the drawer LTR rule').toBeTruthy();
  await openApp(page, 'classic');
  const out = await page.evaluate((css) => {
    if (!customElements.get('qc2640-host')) {
      customElements.define('qc2640-host', class extends HTMLElement {
        constructor() {
          super();
          const root = this.attachShadow({ mode: 'open' });
          const sheet = new CSSStyleSheet();
          sheet.replaceSync(css);
          root.adoptedStyleSheets = [sheet];
          root.innerHTML = '<div class="panel"></div>';
        }
      });
    }
    const read = (dir: string, mode: string) => {
      const box = document.createElement('div');
      box.dir = dir;
      const host = document.createElement('qc2640-host');
      host.setAttribute('mode', mode);
      box.append(host);
      document.body.append(box);
      const v = getComputedStyle(host.shadowRoot!.querySelector('.panel')!).getPropertyValue('--qc-out').trim();
      box.remove();
      return v;
    };
    return { ltr: read('ltr', 'drawer'), rtl: read('rtl', 'drawer'), ltrSheet: read('ltr', 'sheet') };
  }, rule!);
  expect(out).toEqual({ ltr: '-100%', rtl: '', ltrSheet: '' });
});
