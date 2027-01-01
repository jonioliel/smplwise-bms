import { expect, test, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

// ALARM-STATE-FULL-2870: the state of the alarm on the home screen is read whole, in every state and in every language of the interface: its card
// ("Armed (a..." at 1024x768 before) and the narrow strip above the floors. The screen does not get taller for it. Demo data only; works on a
// preview build. SW_SHOTS=<dir> also writes a picture of the home per width and language.
const SIZES: Record<string, [number, number][]> = {
  desktop: [[1366, 768], [1440, 900]],
  tablet: [[1024, 768], [768, 1024], [1180, 820]],
  mobile: [[390, 844], [360, 740]],
};
const STATES = ['armed_away', 'armed_home', 'armed_night', 'armed_vacation', 'armed_custom_bypass', 'disarmed', 'arming', 'disarming', 'pending', 'triggered', 'unavailable',
  'Под охраной (в отъезде)']; // a state without a name is shown as it is: the length of a language that these words do not have yet

async function open(page: Page, lang: string, layout: string) {
  await page.route('**/api/v1/**', (route) => route.abort());
  await page.clock.setFixedTime(new Date('2026-10-01T13:00:00Z'));
  await page.addInitScript(([l, v]) => {
    localStorage.setItem('sw.ui.lang', l === 'en' ? 'en' : 'he');
    localStorage.setItem('sw.devices.layout', v);
    if (l !== 'ar' && l !== 'ru') return;
    // Arabic and Russian are not in the language list yet: the document carries the language, as a page that is opened in it would
    const set = () => { document.documentElement.lang = l; document.documentElement.dir = l === 'ar' ? 'rtl' : 'ltr'; };
    if (document.documentElement) set();
    else new MutationObserver((_, o) => { if (document.documentElement) { set(); o.disconnect(); } }).observe(document, { childList: true });
  }, [lang, layout]);
  await page.goto(`/?design=a&look=performance:full#${layout === 'tiles' ? '/devices/building' : '/devices'}`);
  await page.locator('devices-building [data-home-alarm-state]').first().waitFor({ state: 'attached' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(900);
}

/** Puts a state in the card / the strip and says what of its words is not seen, and how far the page scrolls. */
const look = (page: Page, state: string) =>
  page.evaluate(async (st) => {
    const all: Element[] = [];
    const walk = (r: Document | ShadowRoot) => r.querySelectorAll('*').forEach((e) => { all.push(e); if (e.shadowRoot) walk(e.shadowRoot); });
    walk(document);
    type Holder = HTMLElement & { data: { alarm: { state: string; available?: boolean } | null }; updateComplete: Promise<unknown> };
    const holders = all.filter((e) => /^HOME-(WIDGETS|AMBIENT-BAR)$/.test(e.tagName)) as Holder[];
    // the screen above draws again whenever it likes and hands its own data down: the state is written until it is still there when the words were fitted
    const theirs = () => holders.filter((h) => h.data?.alarm && h.data.alarm.state !== st);
    for (let i = 0; i < 30 && (!i || theirs().length); i++) {
      for (const h of theirs()) h.data = { ...h.data, alarm: { ...h.data.alarm, state: st, available: st !== 'unavailable' } };
      await Promise.all(holders.map((h) => h.updateComplete));
      for (let f = 0; f < 4; f++) await new Promise((r) => requestAnimationFrame(r));
    }
    if (theirs().length) throw new Error(`the state "${st}" did not stay on the screen`);
    const bad: string[] = [];
    let seen = 0;
    for (const h of holders) {
      const el = h.shadowRoot!.querySelector<HTMLElement>('[data-home-alarm-state]');
      if (!el || !el.getBoundingClientRect().width) continue;
      seen++;
      const range = document.createRange();
      range.selectNodeContents(el);
      const text = range.getBoundingClientRect();
      if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).display !== 'inline') bad.push(`${h.tagName} "${el.textContent}" ${el.scrollWidth}px in ${el.clientWidth}px`);
      for (let p: HTMLElement | null = el; p; p = p.parentElement) {
        if (getComputedStyle(p).overflow === 'visible') continue;
        const box = p.getBoundingClientRect(), line = parseFloat(getComputedStyle(el).fontSize) / 2; // the box of a glyph is higher than its line
        if (text.left < box.left - 1 || text.right > box.right + 1 || text.top < box.top - line || text.bottom > box.bottom + line) bad.push(`${h.tagName} "${el.textContent}" leaves .${p.className}`);
      }
      if (parseFloat(getComputedStyle(el).fontSize) < 11) bad.push(`${h.tagName} "${el.textContent}" is smaller than 11 px`);
    }
    const scroll = Math.max(0, ...all.filter((e) => ['auto', 'scroll'].includes(getComputedStyle(e).overflowY)).map((e) => e.scrollHeight - e.clientHeight));
    return { seen, bad, scroll, words: holders.map((h) => h.shadowRoot!.querySelector('[data-home-alarm-state]')?.textContent).find(Boolean) };
  }, state);

test.describe('the state of the alarm is read whole on the home screen', () => {
  for (const lang of ['he', 'en', 'ar', 'ru']) for (const layout of ['cards', 'tiles']) {
    test(`${lang}, ${layout}`, async ({ page }, info) => {
      test.setTimeout(120_000);
      const bad: string[] = [];
      let seen = 0;
      for (const [width, height] of SIZES[info.project.name] ?? SIZES.desktop) {
        await page.setViewportSize({ width, height });
        await open(page, lang, layout);
        const first = await look(page, 'disarmed');
        for (const state of STATES) {
          const r = await look(page, state);
          seen += r.seen;
          bad.push(...r.bad.map((b) => `${width}x${height} ${state}: ${b}`));
          if (info.project.name !== 'mobile' && r.scroll > Math.max(1, first.scroll)) bad.push(`${width}x${height} ${state}: the page scrolls by ${r.scroll}`);
        }
        const shown = await look(page, 'armed_away');
        if (shown.words) expect(shown.words, 'the words are of the language').toBe(lang === 'en' ? 'Armed (away)' : 'דרוכה (חוץ)'); // no Arabic or Russian of these words yet: they stay in Hebrew
        if (process.env.SW_SHOTS) {
          fs.mkdirSync(process.env.SW_SHOTS, { recursive: true });
          await page.screenshot({ path: path.join(process.env.SW_SHOTS, `${info.project.name}-${width}-${layout}-${lang}.png`) });
        }
      }
      expect(bad, bad.join('\n')).toEqual([]);
      if (info.project.name !== 'mobile') expect(seen, 'the state is on the screen').toBeGreaterThan(0);
    });
  }
});
