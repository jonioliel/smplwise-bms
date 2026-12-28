import { test, expect, type Page } from '@playwright/test';
import { inLang, knowsEnglish } from './helpers/page-lang';

// WALL-FOLLOWUPS-2660 (docs/changes/WALL-FOLLOWUPS-2660.md, item 5; found in the review of the merged 2.64.1). The kiosk wall's header says what
// is wrong with the system. Since RECORDER-DOWN-2641 a dead recorder is a whole sentence, one for each recorder, and the pill put all of them
// on one line that neither wraps nor ends: the clock and the exit left the screen. Two dead recorders with long names, in Hebrew and English,
// at every size a wall screen comes in; the sizes are this file's own, so one project is enough.
//   npx playwright test tests/layout-kiosk-health-pill-2660.spec.ts --project=desktop

const GIF = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
const AT = '2026-12-14T12:30:00Z';
const SHOTS = process.env.SW_SHOTS ?? '';
const SIZES = [[1280, 800], [1024, 768], [800, 1280], [820, 1180], [1440, 900], [1920, 1080], [768, 1024], [390, 844]] as const;
type Lang = 'he' | 'en';
const NAMES: Record<Lang, [string, string]> = {
  he: ['מקליט ראשי - מחסן צפוני קומה מינוס 2', 'מקליט החניון המערבי ומעטפת הבניין'],
  en: ['Main recorder - north warehouse, basement 2', 'West car park and building envelope recorder'],
};
const DOWN: Record<Lang, string> = {
  he: 'המקליט מנותק — אין ממנו וידאו חי, וייתכן שהוא לא מקליט. יש לבדוק באתר את החשמל ואת הרשת',
  en: 'the recorder is disconnected — no live video from it, and it may not be recording. Check its power and network on site',
};
type Item = { id: string; status: string; level: string; label: string; recorder_id?: string; recorder_name?: string };
const dead = (lang: Lang): Item[] => NAMES[lang].map((name, i) => ({ id: i ? `nvr_api_nvr-${i + 1}` : 'nvr', status: 'error', level: 'error', recorder_id: `nvr-${i + 1}`, recorder_name: name, label: `${name}: ${DOWN[lang]}` }));

async function open(page: Page, lang: Lang, items: Item[], query = 'cols=3&rows=2&rotate=20') {
  await page.routeWebSocket(/\/media\/live\//, () => {});
  await page.routeWebSocket(/\/api\/v1\/(me|ha)\/ws/, () => {});
  await page.route('**/api/v1/**', (route) => {
    const p = new URL(route.request().url()).pathname.replace(/^.*\/api\/v1\//, '');
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (/snapshot\.jpg$/.test(p)) return route.fulfill({ status: 200, contentType: 'image/gif', body: GIF });
    if (p === 'me') {
      return json({
        user: { id: 'u', username: 'lobby', display_name: 'lobby', source: 'ingress' }, channel: 'local', remote: null, active: true, mode: 'full', bindings: [],
        permissions_installation: ['video.live'], permissions_any: ['video.live'], has_access: true, permission_revision: 1, permissions_fingerprint: 'f', permissions_changed: false, bootstrap_state: 'done',
      });
    }
    if (p === 'me/prefs') return json({ prefs: { 'ui.lang': lang }, stored: ['ui.lang'], updated_at: null });
    if (p === 'health/summary') return json({ status: items.length ? 'error' : 'ok', level: items.length ? 'error' : 'ok', items, checked_at: AT, version: 'test' });
    if (p === 'cameras') {
      return json({ cameras: Array.from({ length: 24 }, (_, i) => ({ id: `c${i + 1}`, recorder_id: 'r', channel: i + 1, name: `Camera ${i + 1}`, name_source: 'nvr', alias: null, enabled: true, sort_order: i, grid_col_span: 1, main_track: 1, sub_track: 2, status: 'offline', last_seen_at: null, can_view_live: true })), recorder: null, can_sync: false, media: {} });
    }
    if (p === 'settings') return json({ settings: { 'ui.design': 'a' }, can_edit: false });
    return json({ code: 'not_found', user_message: 'x', retryable: false, correlation_id: '', details: {} }, 404);
  });
  if (lang === 'en') await knowsEnglish(page);
  await page.goto(`/?design=a#/kiosk/all?${query}`);
  await inLang(page, lang);
  await expect(pill(page)).toBeVisible({ timeout: 20_000 });
  await page.evaluate(() => document.fonts.ready);
}

const pill = (page: Page) => page.locator('kiosk-wall [data-kiosk-health]');

/** what of the header is outside the header or the screen, and what lies over what */
const faults = (page: Page) =>
  page.locator('kiosk-wall header').evaluate((header) => {
    const out: string[] = [];
    const box = header.getBoundingClientRect();
    const name = (e: Element) => e.getAttributeNames().find((a) => a.startsWith('data-')) ?? e.tagName.toLowerCase();
    const shown = [...header.children].map((e) => [name(e), e.getBoundingClientRect()] as const).filter(([, r]) => r.width > 0 && r.height > 0);
    for (const [n, r] of shown) if (r.left < box.left - 1 || r.right > box.right + 1 || r.left < 0 || r.right > innerWidth) out.push(`${n} is outside: ${Math.round(r.left)}-${Math.round(r.right)} of ${innerWidth}`);
    for (let i = 0; i < shown.length; i++) {
      for (let j = i + 1; j < shown.length; j++) {
        const [[a, p], [b, q]] = [shown[i], shown[j]];
        if (Math.min(p.right, q.right) - Math.max(p.left, q.left) > 1 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 1) out.push(`${a} lies over ${b}`);
      }
    }
    if (header.scrollWidth > header.clientWidth + 1) out.push(`the header is ${header.scrollWidth - header.clientWidth} px wider than its place`);
    if (document.documentElement.scrollWidth > innerWidth + 1) out.push('the page scrolls sideways');
    return out;
  });

for (const lang of ['he', 'en'] as const) {
  for (const [w, h] of SIZES) {
    test(`two dead recorders, ${lang}, ${w}x${h}: the header holds them, the first one's name and how many more there are`, async ({ page }, info) => {
      test.skip(info.project.name !== 'desktop', 'the sizes are set here');
      await page.setViewportSize({ width: w, height: h });
      await open(page, lang, dead(lang));
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/kiosk-pill-${lang}-${w}x${h}${process.env.SW_SHOT_TAG ?? ''}.png` });
      expect(await faults(page)).toEqual([]);
      const word = { he: ['מערכת: שגיאה ·', 'ועוד 1'], en: ['System: Error ·', 'and 1 more'] }[lang];
      await expect(pill(page)).toHaveText(`${word[0]}${NAMES[lang][0]}${word[1]}`);
      const cut = await pill(page).evaluate((el) => [...el.querySelectorAll<HTMLElement>('span:not(.words)')].map((s) => ({ what: s.className, over: s.scrollWidth - s.clientWidth, w: s.clientWidth, font: parseFloat(getComputedStyle(s).fontSize) })));
      // the state and the count are whole; of a long name a good part is there (20 letters and more)
      for (const c of cut.filter((x) => x.what !== 'what')) expect(c.over).toBeLessThanOrEqual(0);
      expect(cut.find((x) => x.what === 'what')!.w / cut.find((x) => x.what === 'what')!.font).toBeGreaterThan(w < 600 ? 8 : 12);
      expect(await pill(page).getAttribute('title')).toContain(DOWN[lang]); // the whole sentences are still there for whoever points at it
      // a kiosk on one page has fewer keys in the header: the same
      await page.goto('about:blank');
      await open(page, lang, dead(lang), 'cols=6&rows=4&rotate=0');
      expect(await faults(page)).toEqual([]);
    });
  }

  test(`${lang}: one fault says its name alone, none says only the state; a fault that is no recorder keeps its own words; the worst comes first`, async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'the sizes are set here');
    const say = async (items: Item[]) => {
      await page.goto('about:blank');
      await page.unrouteAll({ behavior: 'ignoreErrors' });
      await open(page, lang, items);
      expect(await faults(page)).toEqual([]);
      return pill(page).locator('.words').innerText();
    };
    const [first, second] = dead(lang);
    const storage: Item = { id: 'storage', status: 'warn', level: 'warning', label: 'Storage' };
    const word = { he: ['מערכת:', 'ועוד'], en: ['System:', 'more'] }[lang];
    for (const [w, h] of [[1024, 768], [800, 1280], [1280, 800]]) {
      await page.setViewportSize({ width: w, height: h });
      const none = await say([]);
      expect(none).toContain(word[0]);
      expect(none).not.toContain('·');
      const one = await say([first]);
      expect(one).toContain(NAMES[lang][0]);
      expect(one).not.toContain(word[1]);
      expect(await say([storage, second])).toContain(NAMES[lang][1]);
      expect(await say([storage])).toContain('Storage');
      // two faults of the same recorder are one name
      expect(await say([first, { ...first, id: 'nvr_disk' }])).not.toContain(word[1]);
    }
  });
}

// WALL-MORE-2670 (docs/changes/WALL-MORE-2670.md; review 15.12, finding 8): a long name in the other language (an English recorder name in
// the Hebrew interface, a Hebrew one in the English) took the page's direction, overflowed on the wrong side, and the three dots hid its
// first letters. The full sentences were in `title` only: not on a touch kiosk, not by keyboard, not read reliably by a screen reader.
const OTHER: Record<Lang, string> = {
  he: 'Main recorder - north warehouse, basement 2, beside the pump room',
  en: 'מקליט ראשי - מחסן צפוני קומה מינוס 2 ליד חדר המשאבות והגנרטור',
};
for (const lang of ['he', 'en'] as const) {
  test(`${lang}: a long name in the other language shows its beginning, and the pill tells a screen reader the state and every fault`, async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'the sizes are set here');
    const [first, second] = dead(lang);
    const items = [{ ...first, recorder_name: OTHER[lang], label: `${OTHER[lang]}: ${DOWN[lang]}` }, second];
    for (const [w, h] of [[1280, 800], [1024, 768], [390, 844]] as const) {
      await page.setViewportSize({ width: w, height: h });
      await page.goto('about:blank');
      await page.unrouteAll({ behavior: 'ignoreErrors' });
      await open(page, lang, items);
      expect(await faults(page)).toEqual([]);
      const ends = await pill(page).locator('.what').evaluate((el) => {
        const text = document.createTreeWalker(el, NodeFilter.SHOW_TEXT).nextNode() as Text;
        const box = el.getBoundingClientRect();
        const at = (i: number) => {
          const r = document.createRange();
          r.setStart(text, i);
          r.setEnd(text, i + 1);
          return r.getBoundingClientRect();
        };
        const inside = (r: DOMRect) => r.left >= box.left - 1 && r.right <= box.right + 1;
        return { cut: el.scrollWidth > el.clientWidth + 1, first: inside(at(0)), last: inside(at(text.length - 1)) };
      });
      expect.soft(ends, `${w}x${h}: the name is cut at its end, its first letters are there`).toEqual({ cut: true, first: true, last: false });
      // the visible words stay short; whoever cannot point at it gets the state and every sentence
      const word = { he: 'מערכת: שגיאה', en: 'System: Error' }[lang];
      await expect(pill(page)).not.toContainText(DOWN[lang]);
      await expect.soft(pill(page)).toHaveAttribute('role', 'status');
      const said = (await pill(page).getAttribute('aria-label')) ?? '';
      expect.soft(said.startsWith(word), `${w}x${h}: "${said}"`).toBe(true);
      for (const item of items) expect.soft(said, `${w}x${h}`).toContain(item.label);
    }
  });
}
