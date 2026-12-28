import { expect, test, type Page } from '@playwright/test';
import { residents } from './customer-card-residents-mock';
import { gotoApp } from './helpers/app-ready';
import { serveNumber } from './helpers/new-number-data';
import { at } from './page-access-mock';

// UNIT-STRIP-ONE-FRAME-2820: the line of the customer is measured before it is painted. It used to be drawn whole for one frame to learn its height, and
// where it had no room the resident's card under it was cut in that frame. Also: a new width is measured again, the words of an error under the card are
// counted, and the unit that the address names opens alone. Invented data; the built app. Every frame is read after it was painted.
const BILLS = ['energy.view', 'energy.bills', 'water.view', 'water.bills'];
const RESIDENT = '/tenants/residents?building=b1&unit=u412';

/** What the panel shows: the line (`none` while it is read), what is cut of the card, and its error. */
const TOOLS = () => {
  const find = (sel: string, r: Document | ShadowRoot = document): HTMLElement | null => {
    const here = r.querySelector<HTMLElement>(sel);
    if (here) return here;
    for (const e of r.querySelectorAll('*')) { const x = e.shadowRoot && find(sel, e.shadowRoot); if (x) return x; }
    return null;
  };
  const tools = {
    find,
    painted: () => new Promise<void>((ok) => requestAnimationFrame(() => {
      const c = new MessageChannel();
      c.port1.onmessage = () => ok();
      c.port2.postMessage(0);
    })),
    look: () => {
      const strip = find('customer-unit-strip');
      const host = find('tenants-resident-card');
      const card = host?.shadowRoot?.querySelector('.rcard');
      return {
        line: !strip?.shadowRoot?.querySelector('[data-customer]') ? 'none' : strip.shadowRoot.querySelector('.who') ? 'open' : 'closed',
        cut: card ? card.scrollHeight - card.clientHeight : 0,
        short: Number(host?.dataset.fit ?? 0), // the card made its lines lower, for want of room
      };
    },
    height: (h: number) => {
      const screen = find('tenants-residents')!;
      screen.style.flex = 'none';
      screen.style.blockSize = `${h}px`;
    },
    pick: (unit: string) => (find('tenants-residents') as unknown as { pickUnit: (id: string) => Promise<void> }).pickUnit(unit),
    rest: async () => {
      let last = '', same = 0;
      for (let i = 0; i < 180 && same < 8; i++) {
        await tools.painted();
        const now = JSON.stringify(tools.look());
        same = now === last ? same + 1 : 0;
        last = now;
      }
      return tools.look();
    },
  };
  (window as unknown as { strip: typeof tools }).strip = tools;
};
type Look = { line: string; cut: number; short: number };
type Tools = { strip: { find: (sel: string) => HTMLElement | null; painted: () => Promise<void>; look: () => Look; height: (h: number) => void; pick: (unit: string) => Promise<void>; rest: () => Promise<Look> } };

async function open(page: Page, lang: 'he' | 'en', row: boolean) {
  await page.addInitScript(TOOLS);
  await residents(page, true, lang, BILLS);
  const s = await serveNumber(page, { revision: 1, ...(row ? {} : { state: 'none' as const }) }); // the revision of the card, as the server has it
  await gotoApp(page, at(RESIDENT));
  await expect(page.locator('tenants-resident-card [data-tenants-card="u412-0"]')).toBeAttached({ timeout: 20_000 });
  await expect(page.locator('customer-unit-strip [data-customer]').first()).toBeAttached();
  return s;
}

for (const lang of ['he', 'en'] as const) for (const row of [false, true]) {
  test(`a unit that is opened is never painted cut, ${lang}, ${row ? 'with' : 'without'} the row of the earlier bills`, async ({ page }, info) => {
    test.setTimeout(180_000);
    await open(page, lang, row);
    const got = await page.evaluate(async (lowest) => {
      const { strip } = window as unknown as Tools;
      const bad: string[] = [], ends = new Set<string>();
      for (let h = lowest; h <= 940; h += 24) {
        strip.height(h);
        await strip.pick('u401');
        await strip.rest();
        let done = false;
        const opened = strip.pick('u412').then(() => { done = true; });
        const frames: Look[] = [];
        // until the customer, the card and what the card reads are here and nothing changed for 45 frames: a busy machine may take longer
        const busy = () => !done || frames.at(-1)?.line === 'none' || strip.find('tenants-resident-card')?.hasAttribute('data-reading') !== false; // no card yet is busy too
        let still = 0;
        for (const t0 = performance.now(); (still < 45 || busy()) && performance.now() - t0 < 15_000;) {
          await strip.painted();
          frames.push(strip.look());
          still = !busy() && JSON.stringify(frames.at(-1)) === JSON.stringify(frames.at(-2)) ? still + 1 : 0;
        }
        const end = frames.at(-1)!;
        if (still < 45 || busy()) {
          bad.push(`${h}: did not come to rest in 15 s, ${JSON.stringify(end)}: ${strip.find('customer-unit-strip')?.shadowRoot?.textContent?.replace(/\s+/g, ' ').trim() ?? 'no line at all'}`);
          break;
        }
        await opened;
        ends.add(end.line);
        const said = frames.map((f) => `${f.line}/${f.cut}`).filter((x, i, all) => x !== all[i - 1]).join(' ');
        if (frames.some((f, i) => f.line === 'closed' && frames[i - 1]?.line === 'open')) bad.push(`${h}: opened and closed again: ${said}`);
        else {
          if (frames.some((f) => f.cut > 1)) bad.push(`${h}: cut: ${said}`);
        }
      }
      return { bad, ends: [...ends].sort() };
    }, info.project.name === 'mobile' ? 484 : 460); // on a phone the screen of a window of 610: the card is held whole from 620 up
    expect(got.bad).toEqual([]);
    expect(got.ends, 'the heights reach both sides').toEqual(['closed', 'open']);
  });
}

// RESIDENT-CARD-LOW-PHONE-2850: with the line of the customer closed, one line of the card and the keys of its pages were higher than the card in a low window
for (const lang of ['he', 'en'] as const) for (const row of [false, true]) {
  test(`on a phone from 620 to 1100 high the card is whole on each of its pages, ${lang}, ${row ? 'with' : 'without'} the row of the earlier bills`, async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile', 'the heights of a phone');
    test.setTimeout(180_000);
    await open(page, lang, row);
    const cut: string[] = [];
    for (let height = 620; height <= 1100; height += 20) {
      await page.setViewportSize({ width: 390, height });
      const next = page.locator('tenants-resident-card [data-card-pager] [data-pager-next]:enabled');
      const back = page.locator('tenants-resident-card [data-card-pager] [data-pager-prev]:enabled');
      await page.evaluate(() => (window as unknown as Tools).strip.rest());
      while (await back.count()) await back.click();
      for (let at = 1; ; at++) {
        const px = await page.evaluate(async () => {
          const { strip } = window as unknown as Tools;
          const { cut } = await strip.rest();
          const [screen, card] = ['tenants-residents', 'tenants-resident-card'].map((s) => strip.find(s)!.getBoundingClientRect().bottom);
          return Math.max(cut, Math.round(card - screen)); // cut in the card, or the card itself under the end of the screen
        });
        if (px > 1) cut.push(`${height}, page ${at}: ${px} px`);
        if (!(await next.count())) break;
        await next.click();
      }
    }
    expect(cut).toEqual([]);
  });
}

test('a new width is measured again: the line is as in a unit that is opened at that width', async ({ page }) => {
  test.setTimeout(180_000);
  await open(page, 'he', false);
  const wide = page.viewportSize()!;
  const wrong: string[] = [];
  const seen = new Set<string>();
  for (const height of [620, 680, 740, 800, 860, 980, 1100]) for (const [from, to] of [[1280, 800], [800, 1280], [1280, 390], [390, 1280]]) {
    await page.setViewportSize({ width: from, height });
    await page.evaluate(async () => {
      const { strip } = window as unknown as Tools;
      await strip.pick('u412');
      await strip.rest();
    });
    await page.setViewportSize({ width: to, height });
    const [turned, opened] = await page.evaluate(async () => {
      const { strip } = window as unknown as Tools;
      const first = await strip.rest();
      await strip.pick('u412');
      return [first, await strip.rest()];
    });
    seen.add(opened.line);
    if (turned.line !== opened.line) wrong.push(`${from} to ${to}, ${height} high: ${turned.line}, and opened there: ${opened.line}`);
  }
  await page.setViewportSize(wide);
  expect(seen.size, 'the sizes reach both sides').toBeGreaterThan(1);
  expect(wrong).toEqual([]);
});

test('the words of an error that stand without the row are counted too', async ({ page }) => {
  test.setTimeout(120_000);
  const s = await open(page, 'he', true);
  s.refuse = { status: 403, code: 'forbidden', user_message: 'אין הרשאה לאשר את המספר החדש של הדייר הזה' };
  await page.locator('[data-number-confirm]').click();
  await page.locator('[data-confirm-ok]').click();
  await expect(page.locator('new-number-bills [role="alert"]')).toBeVisible();
  await expect(page.locator('new-number-bills [data-new-number]')).toHaveCount(0);
  const got = await page.evaluate(async () => {
    const { strip } = window as unknown as Tools;
    const cut: string[] = [], lines = new Set<string>();
    for (let h = 940; h >= 460; h -= 6) {
      strip.height(h);
      const { line, cut: px, short } = await strip.rest();
      lines.add(line);
      if (line === 'open' && (px > 1 || short)) cut.push(`${h}: ${px} px, short ${short}`);
    }
    return { cut, lines: [...lines].sort() };
  });
  expect(got.lines, 'the heights reach both sides').toEqual(['closed', 'open']);
  expect(got.cut).toEqual([]);
});

// The screen used to open the first unit of the building that has residents, and then the one of the address: a card stood for a moment and was taken
// away, with the key that was pressed on it.
for (const unit of ['u401', 'u412', 'u12']) {
  test(`the unit that the address names opens alone, and is read once: ${unit}`, async ({ page }) => {
    const read: string[] = [];
    page.on('request', (r) => {
      const [, what] = /\/tenants\/(units\/[^/]+\/cards|cards\/[^/]+)$/.exec(new URL(r.url()).pathname) ?? [];
      if (what) read.push(what);
    });
    await residents(page, true, 'he', BILLS);
    await serveNumber(page, { state: 'none', revision: 1 }); // a revision that is not the card's own makes the screen read the card again
    await gotoApp(page, at(`/tenants/residents?building=b1&unit=${unit}`));
    await expect(page.locator(`tenants-resident-card [data-tenants-card="${unit}-0"]`)).toBeAttached({ timeout: 20_000 });
    await page.waitForTimeout(500);
    expect(read).toEqual([`units/${unit}/cards`, `cards/${unit}-0`]);
  });
}
