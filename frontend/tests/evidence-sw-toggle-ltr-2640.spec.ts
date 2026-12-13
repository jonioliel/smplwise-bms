import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expectKnobPlaced, knobs } from './helpers/toggle-knob';

// SW-TOGGLE-LTR-2640 evidence: the shared switch in the Hebrew (RTL) and the English (LTR) interface, demo mode (every /api call is
// aborted; the English run also answers the language preference). Two views per language:
//   - the style guide screen (#/styleguide), whose component row holds a real ON switch;
//   - a specimen sheet drawn with the app's tokens: OFF / ON, the compact size, disabled ON, a settings row with its text, in the
//     classic and the Arx Soft skin (the soft skin draws its own 51 x 31 switch).
// Before the fix every ON knob in English sat outside the track, on the left. The shots are taken BEFORE the assertions, so a run on
// the unfixed code still leaves its "before" pictures. SW_SHOTS_PHASE=before | after names them (default after); they go to
// docs/evidence/SW-TOGGLE-LTR-2640/. Desktop project only (the switch is the same component on every width).
//   SW_BASE_URL=http://127.0.0.1:5173/ SW_SHOTS_PHASE=after npx playwright test tests/evidence-sw-toggle-ltr-2640.spec.ts --project=desktop --workers=1

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../docs/evidence/SW-TOGGLE-LTR-2640');
const PHASE = process.env.SW_SHOTS_PHASE === 'before' ? 'before' : 'after';

type Lang = 'he' | 'en';

async function open(page: Page, lang: Lang, skin: 'classic' | 'soft', hash: string) {
  await page.route('**/api/v1/**', (route) => route.abort());
  if (lang === 'en') {
    await page.route('**/api/v1/me/prefs', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ prefs: { 'ui.lang': 'en' }, stored: ['ui.lang'], updated_at: null }) }));
    await page.addInitScript(() => localStorage.setItem('sw.ui.lang', 'en'));
  }
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  await page.goto(`/?design=a&fit=off&look=performance:full&skin=${skin}&scheme=light#${hash}`);
  await page.waitForSelector('sw-app', { timeout: 60_000 });
  await page.waitForFunction(() => !!customElements.get('sw-toggle'), undefined, { timeout: 60_000 });
  await expect(page.locator('html')).toHaveAttribute('dir', lang === 'en' ? 'ltr' : 'rtl');
}

async function shot(page: Page, name: string, clip: { x: number; y: number; width: number; height: number }) {
  fs.mkdirSync(OUT, { recursive: true });
  await page.screenshot({ path: path.join(OUT, `${name}-${PHASE}.png`), clip, animations: 'disabled' });
}

test.beforeEach(({}, info) => {
  test.skip(info.project.name !== 'desktop', 'one project is enough: the switch is the same component on every width');
  test.skip(process.env.SW_LIVE === '1', 'demo-mode spec');
});

for (const lang of ['he', 'en'] as const) {
  test(`style guide (${lang}): the ON switch keeps its knob inside the track`, async ({ page }) => {
    await open(page, lang, 'classic', '/styleguide');
    const on = page.locator('styleguide-screen sw-toggle[checked]').first();
    await expect(on).toBeVisible({ timeout: 30_000 });
    await on.scrollIntoViewIfNeeded();
    await page.mouse.move(0, 0);
    await page.evaluate(() => document.fonts.ready);
    const box = (await on.boundingBox())!;
    const vp = page.viewportSize()!;
    const width = Math.min(560, vp.width);
    const x = Math.max(0, Math.min(vp.width - width, box.x + box.width / 2 - width / 2));
    const y = Math.max(0, box.y - 40);
    await shot(page, `styleguide-${lang}`, { x, y, width, height: Math.min(120, vp.height - y) });
    const all = await knobs(page, 'styleguide-screen');
    expect(all.filter((k) => k.checked).length, 'the style guide draws an ON switch').toBeGreaterThan(0);
    for (const k of all) {
      expect(k.dir).toBe(lang === 'en' ? 'ltr' : 'rtl');
      expectKnobPlaced(k);
    }
  });

  for (const skin of ['classic', 'soft'] as const) {
    test(`specimen ${skin} (${lang}): every state of the switch, the knob inside the track`, async ({ page }) => {
      await open(page, lang, skin, '/styleguide');
      await page.evaluate((l) => {
        const he = l === 'he';
        const sheet = document.createElement('div');
        sheet.setAttribute('data-toggle-specimen', '');
        sheet.style.cssText =
          'position:fixed;inset-block-start:0;inset-inline-start:0;z-index:2147483647;padding:18px 20px;box-sizing:border-box;display:flex;flex-direction:column;gap:12px;' +
          'inline-size:520px;background:var(--sw-surface-solid);color:var(--sw-text);font-family:var(--sw-font, inherit);font-size:var(--sw-fs-base);border:1px solid var(--sw-border);';
        const cap = (text: string) => {
          const c = document.createElement('div');
          c.textContent = text;
          c.style.cssText = 'font-size:var(--sw-fs-xs);color:var(--sw-text-3);';
          sheet.append(c);
        };
        const row = () => {
          const r = document.createElement('div');
          r.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;gap:10px 22px;';
          sheet.append(r);
          return r;
        };
        const sw = (into: HTMLElement, attrs: Record<string, string | true>) => {
          const el = document.createElement('sw-toggle');
          for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v === true ? '' : v);
          into.append(el);
          return el;
        };
        cap(he ? 'גודל רגיל: כבוי · פעיל · פעיל מושבת' : 'Regular size: off · on · on, disabled');
        const a = row();
        sw(a, { label: he ? 'כבוי' : 'Off' });
        sw(a, { label: he ? 'פעיל' : 'On', checked: true });
        sw(a, { label: he ? 'מושבת' : 'Disabled', checked: true, disabled: true });
        cap(he ? 'גודל קטן (size="sm"): כבוי · פעיל' : 'Compact size (size="sm"): off · on');
        const b = row();
        sw(b, { label: he ? 'כבוי' : 'Off', size: 'sm' });
        sw(b, { label: he ? 'פעיל' : 'On', size: 'sm', checked: true });
        cap(he ? 'שורת הגדרה: הטקסט בצד אחד, המתג בצד השני' : 'A settings row: the text on one side, the switch on the other');
        for (const [t, on] of [[he ? 'התראות בדוא״ל' : 'Email notifications', true], [he ? 'התראות בוואטסאפ' : 'WhatsApp notifications', false]] as const) {
          const r = document.createElement('div');
          r.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:12px;padding:8px 12px;border:1px solid var(--sw-border);border-radius:var(--sw-r-md);';
          const s = document.createElement('span');
          s.textContent = t;
          r.append(s);
          sw(r, { label: t, labelHidden: true, ...(on ? { checked: true } : {}) });
          sheet.append(r);
        }
        document.body.append(sheet);
      }, lang);
      await page.evaluate(async () => {
        const all = [...document.querySelectorAll('[data-toggle-specimen] sw-toggle')] as (HTMLElement & { updateComplete: Promise<unknown> })[];
        await Promise.all(all.map((el) => el.updateComplete));
        await document.fonts.ready;
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null))));
      });
      await page.mouse.move(0, 0);
      const box = (await page.locator('[data-toggle-specimen]').boundingBox())!;
      await shot(page, `specimen-${skin}-${lang}`, { x: box.x, y: box.y, width: Math.ceil(box.width), height: Math.ceil(box.height) });
      const all = await knobs(page, '[data-toggle-specimen]');
      expect(all.length).toBe(7);
      for (const k of all) {
        expect(k.dir).toBe(lang === 'en' ? 'ltr' : 'rtl');
        expectKnobPlaced(k);
      }
    });
  }
}
