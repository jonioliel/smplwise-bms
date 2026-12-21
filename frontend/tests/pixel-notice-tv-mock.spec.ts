import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { lobbyFeed, serveFeed, settled, tvUrl } from './notice-tv-fixtures';

// CR-NOTICE106: the PRODUCT TV page against the owner-APPROVED mock-up, pixel by pixel. The mock-up (docs/design/mockups/notice-106/
// tv.html) is opened from disk with its fixed clock and the same switches; the product page gets a feed that carries the mock-up's own
// lobby data (tests/notice-tv-fixtures.ts). Both are screenshotted at the same viewport and compared in a canvas: a pixel counts as
// different when any channel differs by more than 24; the share of different pixels must stay under the bound below. The Hebrew
// date line is off on both sides (the mock-up hard-codes one string; the product computes it), the company logo too (the mock-up
// draws a fictional one), and the promo slides (not in this build).
//   npx playwright test tests/pixel-notice-tv-mock.spec.ts --project=desktop

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MOCK = path.resolve(HERE, '../../docs/design/mockups/notice-106/tv.html');
const OUT = path.resolve(HERE, '../test-results/notice-tv-pixel');
const MAX_SHARE = 0.005; // 0.5 % of the pixels

test.beforeEach(() => test.skip(test.info().project.name !== 'desktop', 'one pixel comparison, desktop Chromium'));

async function diff(page: Page, a: Buffer, b: Buffer): Promise<{ share: number; w: number; h: number; png: string }> {
  return page.evaluate(async ([pa, pb]) => {
    const load = (src: string) => new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
    const [ia, ib] = await Promise.all([load(pa), load(pb)]);
    const w = Math.min(ia.width, ib.width);
    const h = Math.min(ia.height, ib.height);
    const ca = document.createElement('canvas');
    ca.width = w; ca.height = h;
    const xa = ca.getContext('2d') as CanvasRenderingContext2D;
    xa.drawImage(ia, 0, 0);
    const da = xa.getImageData(0, 0, w, h).data;
    xa.clearRect(0, 0, w, h);
    xa.drawImage(ib, 0, 0);
    const db = xa.getImageData(0, 0, w, h);
    const out = xa.createImageData(w, h);
    let bad = 0;
    for (let i = 0; i < da.length; i += 4) {
      const d = Math.max(Math.abs(da[i] - db.data[i]), Math.abs(da[i + 1] - db.data[i + 1]), Math.abs(da[i + 2] - db.data[i + 2]));
      const hit = d > 24;
      if (hit) bad++;
      out.data[i] = hit ? 255 : da[i] * 0.3 + 170; out.data[i + 1] = hit ? 0 : da[i + 1] * 0.3 + 170; out.data[i + 2] = hit ? 0 : da[i + 2] * 0.3 + 170; out.data[i + 3] = 255;
    }
    xa.putImageData(out, 0, 0);
    return { share: bad / (w * h), w, h, png: ca.toDataURL('image/png') };
  }, [`data:image/png;base64,${a.toString('base64')}`, `data:image/png;base64,${b.toString('base64')}`] as const);
}

const CASES = [
  { name: 'lobby-t1-day-1920', w: 1920, h: 1080, mock: 'board=lobby&template=1&theme=day', product: { template: 1 as const, theme: 'day' as const } },
  { name: 'lobby-t1-night-1920', w: 1920, h: 1080, mock: 'board=lobby&template=1&theme=night', product: { template: 1 as const, theme: 'night' as const } },
  { name: 'lobby-t3-day-1920', w: 1920, h: 1080, mock: 'board=lobby&template=3&theme=day', product: { template: 3 as const, theme: 'day' as const } },
  { name: 'lobby-t1-portrait-night', w: 1080, h: 1920, mock: 'board=lobby&template=1&theme=night', product: { template: 1 as const, theme: 'night' as const } },
  { name: 'lobby-all-day-1920', w: 1920, h: 1080, mock: 'board=lobby&template=1&theme=day&mode=all', product: { template: 1 as const, theme: 'day' as const, mode: 'all' as const } },
];

for (const c of CASES) {
  test(`the product TV page draws the approved mock-up: ${c.name}`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: c.w, height: c.h }, deviceScaleFactor: 1, locale: 'he-IL', timezoneId: 'Asia/Jerusalem' });
    const mock = await ctx.newPage();
    await mock.goto('file://' + MOCK.replace(/\\/g, '/') + `?${c.mock}&clock=fixed&hebdate=0&company=0&promo=0`);
    await settled(mock);
    const a = await mock.screenshot();
    const page = await ctx.newPage();
    const base = (test.info().project.use.baseURL as string | undefined) || process.env.SW_BASE_URL || 'http://127.0.0.1:4173/';
    // The parity check draws the v4 mock-up's OWN footer: its wording "updated <time> · <board name>" (full) and its one-row chips (drop).
    // That is the mock-up's content, not the product default: the default footer (the place wording, the chips on a row of their own) is
    // checked in the test below and pixel by pixel in pixel-notice-tv-portrait-chips.spec.ts / pixel-bustimes-295.spec.ts (TV-FIT-2380).
    await serveFeed(page, lobbyFeed({ updated: 'full', portrait_chips: 'drop', ...c.product, blocks: { clock: true, hebdate: false, welcome: true, weather: true, info: [], promo: false, news: true, company_logo: false } }));
    await page.goto(new URL(tvUrl(), base).toString());
    await settled(page);
    const b = await page.screenshot();
    const r = await diff(page, a, b);
    fs.mkdirSync(OUT, { recursive: true });
    fs.writeFileSync(path.join(OUT, `${c.name}-mock.png`), a);
    fs.writeFileSync(path.join(OUT, `${c.name}-product.png`), b);
    fs.writeFileSync(path.join(OUT, `${c.name}-diff.png`), Buffer.from(r.png.split(',')[1], 'base64'));
    fs.writeFileSync(path.join(OUT, `${c.name}-report.txt`), `${c.name}: ${(r.share * 100).toFixed(3)} % different (${r.w}x${r.h})\n`);
    expect(r.w).toBe(c.w);
    expect(r.share, `${c.name}: ${(r.share * 100).toFixed(3)} % of the pixels differ from the approved mock-up`).toBeLessThan(MAX_SHARE);
    await ctx.close();
  });

  // TV-FIT-2380: the same screen with the product DEFAULT footer (no wording or chips pinned): every building chip is drawn whole and the
  // time of the "updated" line too - the gap the pinned parity check above used to hide (the parking chip fell off in portrait).
  // TV-CHIPS-2381 (owner 03.11, Q3 = B): the default is now the priority drop, so a chip may leave the one-row footer - only a healthy
  // one, never cut; every chip that is shown is whole, and the time too.
  test(`the default footer keeps every chip and the time: ${c.name}`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: c.w, height: c.h }, deviceScaleFactor: 1, locale: 'he-IL', timezoneId: 'Asia/Jerusalem' });
    const page = await ctx.newPage();
    const base = (test.info().project.use.baseURL as string | undefined) || process.env.SW_BASE_URL || 'http://127.0.0.1:4173/';
    await serveFeed(page, lobbyFeed({ ...c.product, blocks: { clock: true, hebdate: false, welcome: true, weather: true, info: [], promo: false, news: true, company_logo: false } }));
    await page.goto(new URL(tvUrl(), base).toString());
    await settled(page);
    const r = await page.evaluate(() => {
      const bad: string[] = [];
      const inside = (el: Element, what: string): void => {
        const b = el.getBoundingClientRect();
        if (!b.width || !b.height) { bad.push(what + ' not drawn'); return; }
        for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
          const cs = getComputedStyle(a);
          if (cs.overflowX === 'visible' && cs.overflowY === 'visible') continue;
          const p = a.getBoundingClientRect();
          if (b.left < p.left - 1 || b.right > p.right + 1 || b.top < p.top - 1 || b.bottom > p.bottom + 1) { bad.push(what + ' cut'); return; }
        }
      };
      const chips = [...document.querySelectorAll<HTMLElement>('#cv .chips .ch')];
      chips.filter((ch) => !ch.hidden).forEach((ch) => inside(ch, (ch.textContent || '').trim()));
      const t = document.querySelector('#cv [data-updated]');
      if (t) inside(t, 'time');
      return { bad, n: chips.length, left: chips.filter((ch) => ch.hidden).map((ch) => ch.dataset.look || 'ok'), live: (t?.closest('.live')?.textContent || '').trim() };
    });
    expect(r.bad, c.name).toEqual([]);
    expect(r.n).toBe(4);
    expect(r.left.every((look) => look === 'ok'), c.name + ': only healthy chips leave').toBe(true);
    expect(r.left.length).toBeLessThan(4);
    expect(r.live).toBe('עודכן · הכניסה הראשית 09:12');
    await ctx.close();
  });
}
