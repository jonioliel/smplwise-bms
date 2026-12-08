import { test, expect, type Page } from '@playwright/test';

// RTL-CHEVRON-2600: sw-icon's chevrons follow the reading direction in every engine. Chromium mirrors them with
// `:host-context([dir='rtl'])` (unchanged); Safari (WebKit) and Firefox have no :host-context(), so there the icon reflects the same
// rule into `data-rtl` (src/components/dir-context.ts). The app is only the host of the custom element (no backend: demo mode); every
// case builds its own markup. A page spec (the built app or the Vite dev server):
//   SW_UNIT_PAGES=1 SW_BASE_URL=http://127.0.0.1:5173/ npx playwright test -c playwright.unit.config.ts tests/unit-rtl-chevron-page-2600.spec.ts --workers=1
//   ... --browser=webkit / --browser=firefox   (after `npx playwright install webkit firefox`)
// The "forced fallback" cases hide :host-context from CSS.supports in Chromium, so the fallback path runs (and is compared with the
// native rule) on every engine the PC has.

const FLIPPED = 'matrix(-1, 0, 0, 1, 0, 0)';

async function openApp(page: Page, forceFallback: boolean) {
  if (forceFallback) {
    await page.addInitScript(() => {
      const real = CSS.supports.bind(CSS);
      CSS.supports = ((...a: [string] | [string, string]) =>
        String(a[0]).includes(':host-context') ? false : (real as (...x: unknown[]) => boolean)(...a)) as typeof CSS.supports;
    });
  }
  await page.goto('/');
  await page.waitForFunction(() => !!customElements.get('sw-icon'), undefined, { timeout: 30_000 });
  // a host with a shadow root, as sw-pager / a screen nests sw-icon; defined once per page
  await page.evaluate(() => {
    if (customElements.get('rtl2600-host')) return;
    customElements.define('rtl2600-host', class extends HTMLElement {
      constructor() {
        super();
        this.attachShadow({ mode: 'open' }).innerHTML =
          '<div class="box"><sw-icon name="chevronBack"></sw-icon><sw-icon name="chevron"></sw-icon><sw-icon name="info"></sw-icon></div>';
      }
    });
  });
}

/** The fixture: icons in several direction contexts. Returns nothing; read with `state()`. */
async function mount(page: Page, htmlDir: 'rtl' | 'ltr') {
  await page.evaluate((d) => {
    document.getElementById('rtl2600')?.remove();
    document.documentElement.dir = d;
    const root = document.createElement('div');
    root.id = 'rtl2600';
    root.innerHTML = `
      <div data-case="plain"><sw-icon name="chevron"></sw-icon><sw-icon name="chevronBack"></sw-icon><sw-icon name="info"></sw-icon></div>
      <div data-case="flip"><sw-icon name="chevron" flip></sw-icon></div>
      <div data-case="ltr-island" dir="ltr"><sw-icon name="chevron"></sw-icon></div>
      <div data-case="rtl-island" dir="rtl"><sw-icon name="chevron"></sw-icon></div>
      <div data-case="shadow"><rtl2600-host></rtl2600-host></div>
      <div data-case="shadow-rtl-host"><rtl2600-host dir="rtl"></rtl2600-host></div>`;
    document.body.appendChild(root);
  }, htmlDir);
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => r(null))));
}

type IconState = { name: string; transform: string; dataRtl: boolean };

async function state(page: Page): Promise<Record<string, IconState[]>> {
  await page.evaluate(() => new Promise((r) => setTimeout(r, 0)));   // the fallback's microtask batch
  return page.evaluate(() => {
    const out: Record<string, { name: string; transform: string; dataRtl: boolean }[]> = {};
    const read = (icon: Element) => {
      const svg = icon.shadowRoot?.querySelector('svg');
      return { name: icon.getAttribute('name') ?? '', transform: svg ? getComputedStyle(svg).transform : 'no svg', dataRtl: icon.hasAttribute('data-rtl') };
    };
    for (const box of Array.from(document.querySelectorAll('#rtl2600 [data-case]'))) {
      const icons = [...Array.from(box.querySelectorAll('sw-icon')), ...Array.from(box.querySelectorAll('rtl2600-host')).flatMap((h) => Array.from(h.shadowRoot!.querySelectorAll('sw-icon')))];
      out[box.getAttribute('data-case')!] = icons.map(read);
    }
    return out;
  });
}

const flips = (s: IconState[]) => s.map((i) => i.transform === FLIPPED);

/** Where the fallback runs (no native :host-context, or forced), data-rtl must say the context of EVERY icon of the case - in a forced
 *  Chromium run the native rule still draws the mirror, so this is what proves the fallback itself. Native engines never set it. */
async function expectRtl(page: Page, s: Record<string, IconState[]>, want: Record<string, boolean[]>) {
  const native = await page.evaluate(() => CSS.supports('selector(:host-context(*))'));
  for (const [k, v] of Object.entries(want)) {
    expect(s[k].map((i) => i.dataRtl), `data-rtl of case ${k}`).toEqual(native ? v.map(() => false) : v);
  }
}

for (const forced of [false, true]) {
  test.describe(forced ? 'forced fallback (CSS.supports hides :host-context)' : 'the engine as it is', () => {
    test('a Hebrew page (html dir=rtl): chevron and chevronBack mirror, other icons never; flip + rtl is still one mirror', async ({ page }) => {
      await openApp(page, forced);
      await mount(page, 'rtl');
      const s = await state(page);
      expect(flips(s.plain)).toEqual([true, true, false]);
      expect(flips(s.flip)).toEqual([true]);
      expect(flips(s['rtl-island'])).toEqual([true]);
      expect(flips(s.shadow)).toEqual([true, true, false]);           // inside a shadow root (sw-pager's nesting)
      // the Chromium rule: ANY rtl ancestor - an LTR island inside a Hebrew page still mirrors (kept as it was)
      expect(flips(s['ltr-island'])).toEqual([true]);
      await expectRtl(page, s, { plain: [true, true, true], flip: [true], 'rtl-island': [true], shadow: [true, true, true], 'ltr-island': [true] });
    });

    test('an English page (html dir=ltr): nothing mirrors except under an rtl block or an rtl shadow host', async ({ page }) => {
      await openApp(page, forced);
      await mount(page, 'ltr');
      const s = await state(page);
      expect(flips(s.plain)).toEqual([false, false, false]);
      expect(flips(s.flip)).toEqual([true]);                         // the explicit flip attribute, as before
      expect(flips(s['ltr-island'])).toEqual([false]);
      expect(flips(s['rtl-island'])).toEqual([true]);
      expect(flips(s.shadow)).toEqual([false, false, false]);
      expect(flips(s['shadow-rtl-host'])).toEqual([true, true, false]);
      await expectRtl(page, s, { plain: [false, false, false], flip: [false], 'ltr-island': [false], 'rtl-island': [true], shadow: [false, false, false],
                                 'shadow-rtl-host': [true, true, true] });
    });

    test('a direction change follows at once: the page language, a block, an element inside a shadow root', async ({ page }) => {
      await openApp(page, forced);
      await mount(page, 'rtl');
      expect(flips((await state(page)).plain)).toEqual([true, true, false]);
      await page.evaluate(() => { document.documentElement.dir = 'ltr'; });
      let s = await state(page);
      expect(flips(s.plain)).toEqual([false, false, false]);
      await expectRtl(page, s, { plain: [false, false, false], shadow: [false, false, false] });
      await page.evaluate(() => { document.querySelector('#rtl2600 [data-case="plain"]')!.setAttribute('dir', 'rtl'); });
      s = await state(page);
      expect(flips(s.plain)).toEqual([true, true, false]);
      await expectRtl(page, s, { plain: [true, true, true] });
      await page.evaluate(() => {
        const box = (document.querySelector('#rtl2600 [data-case="shadow"] rtl2600-host') as HTMLElement).shadowRoot!.querySelector('.box')!;
        box.setAttribute('dir', 'rtl');
      });
      s = await state(page);
      expect(flips(s.shadow)).toEqual([true, true, false]);
      await expectRtl(page, s, { shadow: [true, true, true] });
      await page.evaluate(() => { document.documentElement.dir = 'rtl'; });
    });

    test('which mechanism ran: :host-context where the engine has it, data-rtl everywhere else (never both)', async ({ page }) => {
      await openApp(page, forced);
      const native = await page.evaluate(() => CSS.supports('selector(:host-context(*))'));
      await mount(page, 'rtl');
      const s = await state(page);
      const attrs = [...s.plain, ...s.shadow].map((i) => i.dataRtl);
      if (native) expect(attrs.every((a) => !a)).toBe(true);
      else expect(attrs.every((a) => a)).toBe(true);
      test.info().annotations.push({ type: 'engine', description: `${test.info().project.use.browserName ?? 'chromium'}: :host-context ${native ? 'native' : 'missing -> data-rtl'}` });
      if (forced) expect(native).toBe(false);
    });
  });
}
