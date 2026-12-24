import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { mockHome } from './home-simple-mocks';
import { settlePage } from './pixel-settle';
import { UI_LANG_MIRROR } from '../src/i18n/ui-lang-boot';

// GUEST-UNTIL-HOUR-2820 - against a MOCKED backend (invented doors and names, nothing is sent). In the invitation of a guest each title stays
// beside its own hour: "from" with the start, "until" with the end, at every width, in the direction of the language, without scrolling.
// The home interface is offered in Hebrew and English. Arabic and Russian have no words of their own here yet: the page is put in their language
// and direction and the two titles are written into it, so the LAYOUT is proved for them, not a translation.
// Pictures: SW_SHOTS=<folder>.
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/guest-until-hour-2820.spec.ts

type Lang = 'he' | 'en' | 'ar' | 'ru';
const TITLES: Record<Lang, [string, string]> = { he: ['משעה', 'עד שעה'], en: ['From', 'Until'], ar: ['من الساعة', 'حتى الساعة'], ru: ['С какого часа', 'До какого часа'] };
const OUT = process.env.SW_SHOTS;
const json = (body: unknown) => ({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
const form = (page: Page) => page.locator('sw-home').locator('[data-home-guest-new]');

/** A few doors are keys in the form; many doors are one key that opens a list. The name of the first is long on purpose. */
const doors = (stations: number) => Array.from({ length: stations }, (_, i) => ({ station_id: `s${i + 1}`, relay: 1, name: i ? `כניסה ${i + 1}` : 'הכניסה הראשית של הבניין מכיוון החניון התחתון', station_name: 'לובי' }));

async function open(page: Page, lang: Lang, size: { width: number; height: number }, stations = 20, scheme: 'dark' | 'light' = 'dark') {
  await page.setViewportSize(size);
  await mockHome(page, { perms: ['access.visitor.invite', 'access.read', 'access.events.read', 'devices.read', 'video.live'], policy: { guests: true } });
  await page.route('**/api/v1/home/prefs', (r) => r.fulfill(json({ favourites: {}, layout: { welcomed: true, theme: scheme === 'dark' ? 'midnight' : 'classic', scheme }, seed: {} })));
  if (lang === 'en') {
    await page.addInitScript((k) => localStorage.setItem(k, 'en'), UI_LANG_MIRROR);
    await page.route('**/api/v1/me/prefs', (r) => r.fulfill(json({ prefs: { 'ui.lang': 'en' } })));
  }
  await page.route('**/api/v1/home/guest-doors', (r) => r.fulfill(json({ doors: doors(stations) })));
  await page.route('**/api/v1/access/visitors?**', (r) => r.fulfill(json({ visitors: [], settings: {} })));
  await page.goto('/#/home/intercom/guests');
  await page.locator('sw-home').locator('[data-act="guestNew"]').first().click();
  await expect(form(page)).toBeVisible({ timeout: 30_000 });
  if (lang === 'ar' || lang === 'ru') {
    await page.evaluate((l) => { document.documentElement.lang = l; document.documentElement.dir = l === 'ar' ? 'rtl' : 'ltr'; }, lang);
    for (const [k, i] of [['from', 0], ['to', 1]] as const) {
      await form(page).locator(`.stp:has([data-k="${k}"])`).evaluate((el, word) => {
        const title = el.previousElementSibling!;
        const text = [...title.childNodes].find((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim())!;
        text.textContent = word;
      }, TITLES[lang][i]);
    }
  }
  await settlePage(page);
}

/** The two titles and their hours as they are on the screen. */
const measure = (page: Page) => form(page).evaluate((el) => {
  const box = (e: Element) => { const r = e.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, mid: (r.top + r.bottom) / 2 }; };
  const one = (k: string) => {
    const step = el.querySelector(`.stp:has([data-k="${k}"])`)!;
    const title = step.previousElementSibling as HTMLElement;
    const range = document.createRange(); range.selectNodeContents(title);
    const words = range.getBoundingClientRect();
    return { title: title.textContent!.trim(), cut: title.scrollWidth - title.clientWidth > 1, words: { left: words.left, right: words.right, mid: (words.top + words.bottom) / 2 }, step: box(step) };
  };
  const s = box(el);
  return { rtl: getComputedStyle(el).direction === 'rtl', from: one('from'), to: one('to'), sheet: s,
    scrolls: el.scrollHeight - el.clientHeight > 1 || el.scrollWidth - el.clientWidth > 1, page: document.documentElement.scrollWidth > window.innerWidth, inside: s.top >= 0 && s.bottom <= window.innerHeight + 0.5 };
});

test.skip(process.env.SW_LIVE === '1', 'mocked-backend spec');

test.describe('a phone', () => {
  test.beforeEach(({}, info) => { test.skip(info.project.name !== 'mobile', 'the widths are set by the test itself'); });
  for (const [width, height] of [[320, 640], [360, 740], [390, 844]] as const) {
    for (const lang of ['he', 'en', 'ar', 'ru'] as const) {
      for (const scheme of ['dark', 'light'] as const) {
        if (scheme === 'light' && lang !== 'he') continue;
        test(`each title is beside its own hour: ${width}, ${lang}, ${scheme}`, async ({ page }) => {
          await page.emulateMedia({ colorScheme: scheme });
          await open(page, lang, { width, height }, 20, scheme);
          if (OUT) { fs.mkdirSync(OUT, { recursive: true }); await page.screenshot({ path: path.join(OUT, `guest-hours-${lang}-${width}-${scheme}.png`) }); }
          const m = await measure(page);
          expect([m.from.title, m.to.title]).toEqual(TITLES[lang]);
          expect(m.rtl).toBe(lang === 'he' || lang === 'ar');
          for (const p of [m.from, m.to]) {
            expect(p.cut).toBe(false);
            expect(Math.abs(p.words.mid - p.step.mid), `${p.title} is on the line of its hour`).toBeLessThanOrEqual(2);
            // the title is read first, then its hour, and the hour ends where the other rows end
            if (m.rtl) expect(p.words.left).toBeGreaterThanOrEqual(p.step.right);
            else expect(p.words.right).toBeLessThanOrEqual(p.step.left);
          }
          expect(m.to.step.top, 'the end is under the start').toBeGreaterThanOrEqual(m.from.step.bottom);
          expect(Math.abs(m.to.step.left - m.from.step.left), 'the two hours stand one under the other').toBeLessThanOrEqual(1);
          expect({ scrolls: m.scrolls, page: m.page, inside: m.inside }).toEqual({ scrolls: false, page: false, inside: true });
        });
      }
    }
  }

  test('the keys of an hour change that hour only', async ({ page }) => {
    await open(page, 'he', { width: 320, height: 640 });
    const hour = (k: string) => form(page).locator(`.stp:has([data-k="${k}"]) b`);
    const start = await hour('from').textContent();
    const end = Number((await hour('to').textContent())!.slice(0, 2));
    await form(page).getByRole('group', { name: 'עד שעה' }).getByRole('button').nth(end < 23 ? 1 : 0).click();
    await expect(hour('to')).toHaveText(`${String(end < 23 ? end + 1 : end - 1).padStart(2, '0')}:00`);
    await expect(hour('from')).toHaveText(start!);
  });
});

test('a computer and a tablet keep both hours in one line', async ({ page }, info) => {
  test.skip(info.project.name === 'mobile', 'the phone has its own tests');
  await open(page, 'he', page.viewportSize()!, 2);
  if (OUT) { fs.mkdirSync(OUT, { recursive: true }); await page.screenshot({ path: path.join(OUT, `guest-hours-he-${info.project.name}.png`) }); }
  const m = await measure(page);
  expect(Math.abs(m.from.step.mid - m.to.step.mid)).toBeLessThanOrEqual(1);
  for (const p of [m.from, m.to]) expect(Math.abs(p.words.mid - p.step.mid)).toBeLessThanOrEqual(2);
  expect(m.from.words.left).toBeGreaterThan(m.from.step.right);
  expect(m.to.words.left).toBeGreaterThan(m.to.step.right);
  expect(m.scrolls).toBe(false);
});
