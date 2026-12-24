import { expect, test, type Page } from '@playwright/test';
import type { EnergyTotal } from '../src/api/electricity-totals';
import { installElectricityMock } from './electricity-mocks';
import { url } from './generator-mocks';
import { mockHome } from './home-simple-mocks';

/**
 * ELEC-ONE-PLACE-2790: how much a building used is one number, on every page that says it. The number is the server's (GET /energy/totals); what the
 * units measured and the difference stand beside it.
 * The first two tests run against a build too. The last ones need the invented building of the development server:
 *   SW_BASE_URL=http://127.0.0.1:5278/ npx playwright test tests/elec-one-number-2790.spec.ts
 */
test.use({ serviceWorkers: 'block' });

const EL = '/infra/electricity';
const one = (main: number | null, units: number): EnergyTotal => ({ total: main ?? units, of: main === null ? 'units' : 'main', main, units, gap: main === null ? null : main - units, missing: 0, units_missing: 0, behind: 0 });
const answer = (today: EnergyTotal, month: EnergyTotal) => ({ reason: null, main_ids: today.main === null ? [] : ['m1'], unit_ids: ['m2'], now: null, today, yesterday: today, month, area: null, range: null, points: null, areas: [] });
const json = (body: unknown) => ({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
const noSideScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
/** What scrolls up and down: the page itself, and every part of it. */
const scrolls = (page: Page) => page.evaluate(() => {
  const root = document.documentElement;
  const out = root.scrollHeight > window.innerHeight + 1 ? ['the page'] : [];
  const walk = (r: ParentNode): void => {
    for (const e of r.querySelectorAll('*')) {
      if (e.shadowRoot) walk(e.shadowRoot);
      if (e !== root && e.scrollHeight > e.clientHeight + 1 && e.checkVisibility() && /auto|scroll/.test(getComputedStyle(e).overflowY)) out.push(`${e.localName} ${e.getAttribute('class') ?? ''}`.trim());
    }
  };
  walk(document);
  return out;
});

test('the meters page says the number of the server, of the place that is chosen now', async ({ page }) => {
  await installElectricityMock(page);
  const asked: string[] = [];
  await page.route('**/api/v1/energy/totals**', async (r) => {
    const area = new URL(r.request().url()).searchParams.get('area');
    asked.push(area ?? '');
    if (area === 'slow') await new Promise((done) => setTimeout(done, 1500)); // its answer comes after the next choice was made
    return r.fulfill(json(area === 'slow' ? answer(one(null, 777), one(null, 777)) : area ? answer(one(null, 40), one(null, 400)) : answer(one(160, 150), one(1600, 1500))));
  });
  await page.goto(url(`${EL}/meters`));
  await expect(page.locator('[data-today]')).toHaveText('160', { timeout: 30_000 });
  await expect(page.locator('[data-month]')).toHaveText('1,600');
  await expect(page.locator('[data-below]')).toHaveText(['ביחידות 150, הפרש 10', 'ביחידות 1,500, הפרש 100']);
  const choose = (area: string) => page.evaluate((a) => { window.location.hash = window.location.hash.replace(/\?.*$/, '') + (a ? `?area=${a}` : ''); }, area);
  await choose('slow');
  await expect(page.locator('[data-today]')).toHaveText('-'); // not the number of the choice before
  await choose('a-bakery');
  await expect(page.locator('[data-today]')).toHaveText('40');
  await expect(page.locator('[data-below]')).toHaveCount(0); // no main meter: nothing stands beside the sum
  await expect.poll(() => asked.includes('slow') && asked.includes('a-bakery')).toBe(true);
  await page.waitForTimeout(1800); // the late answer is there now
  await expect(page.locator('[data-today]')).toHaveText('40');
  expect(await noSideScroll(page)).toBe(true);
});

/** The dots that part the sentence under a number, as the eye sees them: how many are seen, and the lines that begin with one. `cut` = words out of their box. */
const dots = (page: Page) =>
  page.locator('[data-below], [data-virtual]').evaluateAll((list) => {
    const out = { sentences: 0, inText: 0, seen: 0, begins: [] as string[], cut: [] as string[] };
    for (const e of list as HTMLElement[]) {
      if (!e.getClientRects().length) continue;
      const box = e.matches('span') ? e.parentElement! : e; // on the home page it goes on after the words before it
      const { left, right } = box.getBoundingClientRect();
      const rtl = getComputedStyle(box).direction === 'rtl';
      const marks: { c: string; x0: number; x1: number; y: number; h: number }[] = [];
      const walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        for (let i = 0; i < (n.nodeValue ?? '').length; i += 1) {
          if (!n.nodeValue![i]!.trim()) continue;
          const r = document.createRange();
          r.setStart(n, i);
          r.setEnd(n, i + 1);
          const b = r.getBoundingClientRect();
          if (b.width) marks.push({ c: n.nodeValue![i]!, x0: b.left, x1: b.right, y: (b.top + b.bottom) / 2, h: b.height });
        }
      }
      out.sentences += 1;
      out.inText += marks.filter((m) => m.c === '·').length;
      const seen = marks.filter((m) => (m.x0 + m.x1) / 2 > left && (m.x0 + m.x1) / 2 < right);
      for (const d of seen.filter((m) => m.c === '·')) {
        out.seen += 1;
        if (!seen.some((m) => Math.abs(m.y - d.y) < d.h / 2 && (rtl ? m.x0 >= d.x1 - 1 : m.x1 <= d.x0 + 1))) out.begins.push(box.textContent!.trim());
      }
      if (marks.some((m) => m.c !== '·' && (m.x0 < left - 1 || m.x1 > right + 1)) || box.scrollHeight > box.clientHeight + 1 && getComputedStyle(box).overflowY === 'hidden') out.cut.push(box.textContent!.trim());
    }
    return out;
  });

/** One page at every width of a phone: where a line ends depends on the letters of the machine, so somewhere on the way each dot meets the end of a line. */
const sweep = async (page: Page, what: string) => {
  const wrong: string[] = [];
  for (const width of [360, 390, ...Array.from({ length: 23 }, (_, i) => 340 + i * 4)]) {
    await page.setViewportSize({ width, height: 844 });
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    const d = await dots(page);
    for (const t of d.begins) wrong.push(`${what} ${width}: a line begins with the dot: ${t}`);
    for (const t of d.cut) wrong.push(`${what} ${width}: out of its box: ${t}`);
    if (width === 360 || width === 390) expect.soft(await noSideScroll(page), `${what} ${width}`).toBe(true);
  }
  expect.soft(wrong).toEqual([]);
};
const phone = async (page: Page, lang: string) => {
  test.skip(test.info().project.name !== 'mobile', 'the widths of a phone');
  if (lang === 'en') await page.addInitScript(() => { try { localStorage.setItem('sw.ui.lang', 'en'); } catch { /* about:blank has no storage */ } });
};
for (const lang of ['he', 'en']) {
  test(`no line under a number begins with the dot that parts its words: the home page on a phone, ${lang}`, async ({ page }) => {
    await phone(page, lang);
    test.slow();
    await mockHome(page);
    await page.route('**/api/v1/energy/totals?**', (r) => {
      const q = new URL(r.request().url()).searchParams;
      const step = q.get('by') === 'day' ? 86_400_000 : 3_600_000;
      const points = [];
      for (let t = Date.parse(q.get('from') ?? ''); t < Date.parse(q.get('to') ?? ''); t += step) points.push({ t: new Date(t).toISOString(), total: 90 + (new Date(t).getHours() % 5) });
      return r.fulfill(json({ ...answer(one(2617, 2384), one(98_960, 92_332)), points }));
    });
    await page.goto('/#/home/energy');
    await expect(page.locator('sw-home [data-below]')).toContainText('2,384', { timeout: 60_000 });
    expect((await dots(page)).inText, 'the page has something to part').toBeGreaterThan(0);
    await sweep(page, 'home');
  });

  test(`no line under a number begins with the dot that parts its words: the meters page on a phone, ${lang}`, async ({ page }) => {
    await phone(page, lang);
    test.slow(); // three buildings
    for (const data of ['', 'mainsilent', 'extreme']) {
      await page.goto('about:blank');
      await page.goto(`/?mockup=meters${data ? `&data=${data}` : ''}#${EL}/meters`);
      await expect(page.locator('sw-page')).toBeVisible({ timeout: 60_000 });
      test.skip(!(await page.locator('[data-mockup]').count()), 'the invented building is in the development server only');
      await expect(page.locator(data === 'mainsilent' ? '[data-virtual]' : '[data-today]')).toHaveText(/\d/, { timeout: 30_000 });
      const list = await dots(page);
      expect(list.sentences, data).toBe(data === 'mainsilent' ? 3 : 2);
      if (!data) expect(list.inText, 'the building has a unit without a number').toBeGreaterThan(0);
      await sweep(page, `meters ${data}`);
    }
  });
}

test('the home page says the same number, with the same words', async ({ page }) => {
  await mockHome(page);
  await page.route('**/api/v1/energy/totals**', (r) => r.fulfill(json({ ...answer(one(160, 150), one(1600, 1500)), points: [], areas: [{ id: 'unit:1', name: null, floor_id: 'f1', floor_name: 'קומה 1', unit_kind: 'apartment', unit_label: '4', today: 150, missing: 0 }] })));
  await page.goto('/#/home/energy');
  const head = page.locator('sw-home .hs-head').first();
  await expect(head).toContainText('160', { timeout: 30_000 });
  await expect(page.locator('sw-home')).toContainText('ביחידות 150, הפרש 10');
  expect(await noSideScroll(page)).toBe(true);
});

test('the home page: the main meter does not report, so its number is a dash and the units stand under it as a virtual meter', async ({ page }) => {
  await mockHome(page);
  const quiet = one(null, 2384);
  await page.route('**/api/v1/energy/totals**', (r) => r.fulfill(json({ ...answer({ ...quiet, missing: 1 }, one(98_960, 92_332)), main_ids: ['m1'], main_silent_since: new Date(2026, 10, 3, 22, 14).toISOString(), points: [{ t: new Date(new Date().setHours(0, 0, 0, 0)).toISOString(), total: 90 }] })));
  await page.goto('/#/home/energy');
  const head = page.locator('sw-home .hs-head').first();
  await expect(head.locator('.pg-t')).toHaveText(/^\s*היום:\s*–\s*קוט״ש\s*$/, { timeout: 30_000 });
  await expect(head.locator('[data-below]')).toHaveText(/^הראשי לא מדווח מאז\s03\.11\s22:14$/);
  await expect(head.locator('[data-virtual]')).toHaveText(/^מונה וירטואלי\s· סכום היחידות\s2,384\sקוט״ש/);
  const [why, sum] = [await head.locator('[data-below]').boundingBox(), await head.locator('[data-virtual]').boundingBox()];
  expect(sum!.y, 'the virtual meter stands under the reason').toBeGreaterThanOrEqual(why!.y + why!.height - 1);
  const list = await dots(page);
  expect([...list.begins, ...list.cut]).toEqual([]);
  expect(await noSideScroll(page)).toBe(true);
  // nothing on the home page says the sum as if the main meter had measured it, and no number is cut
  await page.goto('/#/home');
  const chip = page.locator('sw-home a[data-cat="energy"]');
  await expect(chip).toContainText('לא מדווח', { timeout: 30_000 });
  await expect(chip).toHaveAttribute('title', /מונה וירטואלי 2,384\sקוט״ש/);
  expect(await chip.locator('.c3-s, .c3-s > span').evaluateAll((l) => l.every((e) => e.scrollWidth <= e.clientWidth || getComputedStyle(e).display === 'inline')), 'the word is whole').toBe(true);
  const tile = page.locator('sw-home .wdg[data-ft="energy"]');
  await expect(tile).toHaveText(/חשמל היום\s*–\s*מונה וירטואלי 2,384\sקוט״ש/);
  const [box, inner] = [await tile.boundingBox(), await tile.locator('.wg-c').evaluate((e) => { const r = [...e.children].map((c) => c.getBoundingClientRect()); return [Math.min(...r.map((x) => x.top)), Math.max(...r.map((x) => x.bottom))]; })];
  expect(inner[0]! - box!.y, 'air above the words of the tile').toBeGreaterThanOrEqual(4);
  expect(box!.y + box!.height - inner[1]!, 'air under the words of the tile').toBeGreaterThanOrEqual(4);
});

test.describe('the invented building: the meters page and the control page', () => {
  const said = async (page: Page, hash: string, number: string, data = ''): Promise<[string, string]> => {
    await page.goto('about:blank');
    await page.goto(`/?mockup=meters${data ? `&data=${data}` : ''}#${EL}/${hash}`);
    await expect(page.locator('sw-page')).toBeVisible({ timeout: 60_000 });
    test.skip(!(await page.locator('[data-mockup]').count()), 'the invented building is in the development server only');
    await expect(page.locator(number).first()).toHaveText(/\d/, { timeout: 30_000 });
    expect(await noSideScroll(page), hash).toBe(true);
    return [((await page.locator(number).first().innerText()).match(/[\d,]+/) ?? [''])[0], await beside(page)];
  };
  /** What stands beside the number now, without the name a phone puts before it; '' = nothing. */
  const beside = async (page: Page): Promise<string> => {
    const words = page.locator('[data-below]').filter({ visible: true }).first();
    return ((await words.count()) ? await words.innerText() : '').replace(/^.*?: /, '').trim();
  };
  const METERS = '[data-today]';
  const CONTROL = 'mc-overview .band [data-mc-today]';

  for (const [what, meters, control, data] of [
    ['the whole building', 'meters', 'control', ''], ['a floor', 'meters?area=floor:f0', 'control?place=floor:f0', ''],
    ['several main meters that nobody placed', 'meters', 'control', 'notree'], ['no main meter', 'meters', 'control', 'nomain'],
    ['long names, eight figures and power given back', 'meters', 'control', 'extreme'],
  ] as const) {
    test(`one number: ${what}`, async ({ page }) => {
      const list = await said(page, meters, METERS, data);
      expect(list[0]).toMatch(/\d/);
      const there = await said(page, control, CONTROL, data);
      expect(there[0]).toBe(list[0]);
      const same = (s: string | null) => (s ?? '').replace(/\s/g, ' ');
      // on a phone the line about the tree says it already
      if (data === 'notree' && (page.viewportSize()?.width ?? 0) < 700) await expect(page.locator('[data-mc-mains]')).toContainText('הסכום הוא של היחידות');
      else {
        // the same words; what is not whole in the number is the hint of the line
        await expect.poll(async () => same(await beside(page))).toBe(same(list[1]).split(' · ')[0]);
        if (list[1]) expect(same(await page.locator('mc-overview [data-below]').first().getAttribute('title'))).toBe(same(list[1]));
      }
    });
  }

  test('the main meter does not report: the same dash, the same reason and the same virtual meter on both pages', async ({ page }) => {
    const open = async (hash: string, number: string) => {
      await page.goto('about:blank');
      await page.goto(`/?mockup=meters&data=mainsilent#${EL}/${hash}`);
      await expect(page.locator('sw-page')).toBeVisible({ timeout: 60_000 });
      test.skip(!(await page.locator('[data-mockup]').count()), 'the invented building is in the development server only');
      const virtual = page.locator('[data-virtual]').filter({ visible: true }).first();
      await expect(virtual).toHaveText(/מונה וירטואלי\s*· סכום היחידות\s[\d,]+\sקוט״ש/, { timeout: 30_000 });
      await expect(page.locator(number).first()).toHaveText('–');
      const list = await dots(page);
      expect([...list.begins, ...list.cut], hash).toEqual([]);
      expect(await noSideScroll(page), hash).toBe(true);
      const why = page.locator('[data-below]').filter({ visible: true }).first();
      const reason = (await why.evaluate((e) => [...e.childNodes].map((n) => n.textContent).join(''))).match(/הראשי לא מדווח מאז\s\d\d\.\d\d\s\d\d:\d\d/)?.[0];
      return [reason, (await virtual.innerText()).replace(/\s+/g, ' ').trim()];
    };
    const list = await open('meters', METERS);
    expect(list[0]).toBeTruthy();
    await expect(page.locator('[data-month]')).toHaveText(/\d/); // it measured until yesterday
    await expect(page.locator('[data-below]').last()).toContainText('המונה הראשי הפסיק לדווח');
    expect(await open('control', CONTROL)).toEqual(list);
    await expect(page.locator('mc-overview .band .pair')).toHaveCount(0); // yesterday is not compared with a dash
  });

  test('the list keeps its marks of the alerts, and the way to the meters that do not report', async ({ page }) => {
    await said(page, 'meters', METERS);
    for (const mark of ['הפרש בלוח', 'מקדם נמוך']) await expect(page.locator('[data-meter-alert]').filter({ hasText: mark, visible: true }).first()).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('[data-tiles] [data-silent-alerts]')).toBeVisible();
    await expect(page.locator('[data-tiles] [data-silent-alerts]')).toHaveAttribute('href', /view=alerts/);
  });

  test('two parts on one line under a number have the dot between them', async ({ page }) => {
    test.skip((page.viewportSize()?.width ?? 0) < 1400, 'on a narrow screen each part has its own line');
    await said(page, 'meters', METERS);
    const list = await dots(page);
    expect(list.seen).toBeGreaterThan(0);
    expect([...list.begins, ...list.cut]).toEqual([]);
  });

  test('what stands beside the number takes no row from the table of the control page', async ({ page }) => {
    test.slow(); // four buildings, one after another
    for (const [data, hash] of [['', 'control'], ['mainsilent', 'control'], ['extreme', 'control'], ['', 'control?dense=1']] as const) {
      await said(page, hash, data === 'mainsilent' ? 'mc-overview [data-virtual]' : CONTROL, data);
      await expect(page.locator('mc-overview [data-below]')).toBeVisible();
      const read = async () => ({ band: Math.round((await page.locator('mc-overview .band').boundingBox())?.height ?? 0), pages: await page.locator('mc-overview .foot [data-pager-at]').allInnerTexts(), scrolls: await scrolls(page) });
      await page.waitForTimeout(1500);
      const withIt = await read();
      for (const e of await page.locator('mc-overview [data-below], mc-overview [data-virtual]').all()) await e.evaluate((x) => { (x as HTMLElement).style.display = 'none'; });
      await page.waitForTimeout(1500);
      const without = await read();
      console.log(`${hash} ${data}: ${JSON.stringify(withIt)} ${JSON.stringify(without)}`);
      if (!hash.includes('dense')) expect(withIt.pages.join(), hash).toMatch(/1 \/ \d+/);
      expect(withIt.scrolls, `${hash} ${data}: no new scrolling`).toEqual(without.scrolls);
      // on a phone the virtual meter has a line of its own: the list may lose one row, only while the main meter is silent
      if (data === 'mainsilent' && (page.viewportSize()?.width ?? 0) < 700) expect(withIt.band - without.band).toBeLessThanOrEqual(46);
      else expect(withIt.pages, hash).toEqual(without.pages);
      if ((page.viewportSize()?.width ?? 0) >= 700 && !hash.includes('dense')) expect(withIt.band, `${hash} ${data}`).toBeLessThanOrEqual(without.band + 1);
    }
  });

  test('one kind of units on a floor is its own sum, and no more than the floor', async ({ page }) => {
    const n = (s: string) => Number(s.replace(/,/g, ''));
    const [floor] = await said(page, 'control?place=floor:f0', CONTROL);
    const [shops] = await said(page, 'control?place=floor:f0|shop', CONTROL);
    expect(n(shops)).toBeGreaterThan(0);
    expect(n(shops)).toBeLessThanOrEqual(n(floor));
  });
});
