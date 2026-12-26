/**
 * METERS-DIAGRAM-ALL-2830, in the page itself. `@unit-page-spec`: Needs the Vite DEV server (the gate reads these words; a build has no invented building, and the tests are skipped on it):
 *   SW_UNIT_PAGES=1 SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test -c playwright.unit.config.ts tests/unit-diagram-all-pages-2830.spec.ts
 */
import { expect, test, type Page } from '@playwright/test';
import { cut } from './helpers/diagram-all';

const PC = { width: 1440, height: 900 };
const LOW = { width: 1366, height: 768 };
const TABLET = { width: 1024, height: 768 };
const PHONE = { width: 390, height: 844 };
test.setTimeout(300_000); // a development server on a busy PC

test.beforeEach(async ({ page }) => {
  await page.goto('/?mockup=meters&data=tower#/infra/electricity/control?view=diagram');
  await expect(page.locator('sw-page')).toBeVisible({ timeout: 60_000 });
  test.skip(!(await page.locator('[data-mockup]').count()), 'the invented building is in the development server only');
});

async function open(page: Page, data: string, words = '', size = PC, en = false): Promise<void> {
  await page.setViewportSize(size);
  await page.goto('about:blank');
  await page.addInitScript((l) => { try { localStorage.setItem('sw.ui.lang', l); } catch { /* about:blank keeps nothing */ } }, en ? 'en' : 'he');
  await page.goto(`/?mockup=meters&data=${data}#/infra/electricity/control?view=diagram${words}`);
  await page.locator('elec-control-page[data-mc-ready]').first().waitFor({ timeout: 120_000 });
  await expect(page.locator(size.width < 700 ? 'mc-whole-phone, mc-diagram, sw-state-panel' : 'mc-whole [data-stage] > *, mc-whole-phone, mc-diagram, mc-control-empty, sw-state-panel').first()).toBeVisible();
}
/** The page of the tree a board is on: a tablet has two for the tower. */
async function turnTo(page: Page, data: string, board: string, size: typeof PC, en: boolean): Promise<void> {
  if (await page.locator(`[data-board="${board}"]`).count()) return;
  await open(page, data, '&page=2', size, en);
  if (!(await page.locator(`[data-board="${board}"]`).count())) await open(page, data, '', size, en);
}
const tall = (page: Page): Promise<number> => page.locator('main').first().evaluate((m) => m.scrollHeight);
const ids = (page: Page): Promise<string[]> => page.locator('mc-whole .forest').evaluate((el) => [...el.querySelectorAll<HTMLElement>('[data-board], [data-leaf]')].map((e) => e.dataset.board ?? e.dataset.leaf ?? ''));
const form = (page: Page, words: string) => page.locator('mc-whole [data-form] button', { hasText: words });
const at = (page: Page): Promise<string> => page.evaluate(() => {
  let e: Element | null = document.activeElement;
  while (e?.shadowRoot?.activeElement) e = e.shadowRoot.activeElement;
  return (e as HTMLElement)?.dataset.leaf ?? e?.closest<HTMLElement>('[data-board]')?.dataset.board ?? e?.closest<HTMLElement>('[data-row]')?.dataset.row ?? e?.textContent?.trim() ?? '';
});

for (const size of [PC, LOW]) {
  for (const en of [false, true]) {
    test(`the tower of 118 meters is one screen at ${size.width}x${size.height}, ${en ? 'English' : 'Hebrew'}`, async ({ page }) => {
      await open(page, 'tower', '', size, en);
      const all = await ids(page);
      expect([all.length, new Set(all).size]).toEqual([89, 89]);
      await expect(page.locator('mc-whole [data-loose] h2 .n')).toHaveText('29');
      await expect(page.locator('mc-whole [data-loose] [data-leaf]')).toHaveCount(29);
      await expect(page.locator('mc-whole sw-pager')).toHaveCount(0);
      expect(await cut(page)).toEqual([]);
    });
  }
  test(`every size of building fits ${size.width}x${size.height}: pages, never a scroll`, async ({ page }) => {
    for (const [data, meters] of [['tower300', 273], ['crowd', 129], ['states', 89], ['deep', 55], ['deeper', 53], ['mains', 102], ['names', 89]] as const) {
      await open(page, data, '', size);
      const seen = new Set(await ids(page));
      const pages = await page.locator('mc-whole .top sw-pager').count() ? await page.locator('mc-whole .top sw-pager').evaluate((p) => (p as unknown as { pages: number }).pages) : 1;
      expect.soft(await cut(page), data).toEqual([]);
      for (let p = 2; p <= pages; p += 1) {
        await open(page, data, `&page=${p}`, size);
        (await ids(page)).forEach((id) => seen.add(id));
        expect.soft(await cut(page), `${data}, page ${p}`).toEqual([]);
      }
      if (data === 'deeper') expect.soft(await page.locator('mc-whole [data-folded]').count(), 'a tree too deep is folded').toBeGreaterThan(0);
      else expect.soft(seen.size, `${data}: every meter of the tree is on one of the ${pages} pages`).toBe(meters);
    }
  });
}

test('whole tree and one board: the switch, the address, the device that remembers, and no question to the server', async ({ page }) => {
  await open(page, 'tower');
  await expect(form(page, 'כל העץ')).toHaveAttribute('aria-pressed', 'true');
  const asked: string[] = [];
  page.on('request', (r) => ['fetch', 'xhr'].includes(r.resourceType()) && asked.push(r.url()));
  await form(page, 'לוח אחד').click();
  await expect(page.locator('mc-whole mc-diagram')).toBeVisible();
  await expect(page.locator('mc-whole [data-stage]')).toHaveCount(0);
  await expect(page).toHaveURL(/tree=one/);
  await form(page, 'כל העץ').click();
  await expect(page.locator('mc-whole [data-stage]')).toBeVisible();
  expect(asked).toEqual([]);
  await form(page, 'לוח אחד').click();
  await page.goto('/?mockup=meters&data=tower#/infra/electricity/control?view=diagram');
  await expect(page.locator('mc-whole mc-diagram'), 'the device remembers').toBeVisible();
  await open(page, 'tower', '&board=fl1');
  await expect(page.locator('mc-whole mc-diagram'), 'an address of a board opens that board').toBeVisible();
});

test('one board out of the tree, and back to the same place', async ({ page }) => {
  await open(page, 'tower');
  await page.locator('mc-whole [data-board="fl1"] .solo').click();
  await expect(page).toHaveURL(/board=fl1/);
  await expect(page.locator('mc-whole mc-diagram')).toBeVisible();
  await page.goBack();
  await expect(page.locator('mc-whole [data-stage]')).toBeVisible();
  await expect.poll(() => at(page)).toBe('fl1');
});

test('a board that does not report: its number is of the meters under it, and the one above it misses nothing', async ({ page }) => {
  await open(page, 'tower');
  const board = page.locator('mc-whole [data-board="fl2"] > .hd');
  await expect(board).toHaveAttribute('data-s', 'silent');
  await expect(board).toContainText('לא מדווח');
  await expect(board).toContainText('kW');
  await expect(board.locator('.nm')).toHaveAttribute('aria-label', /כל 18 המונים שתחתיו נמדדים/);
  expect(await page.locator('mc-whole [data-board="rent"] > .hd .nm').getAttribute('aria-label')).not.toMatch(/בלי ערך|חסר/);
});

test('the tree and one board say the same numbers', async ({ page }) => {
  await open(page, 'tower');
  const load = (await page.locator('mc-whole [data-board="fl1"] > .hd b.num').first().textContent())?.replace('kW', '').trim() ?? '?';
  const leaf = (await page.locator('mc-whole [data-leaf="office101"] b').first().textContent())?.replace('kW', '').trim() ?? '?';
  await open(page, 'tower', '&board=fl1');
  await expect(page.locator('mc-whole mc-diagram')).toContainText(load);
  await expect(page.locator('mc-whole mc-diagram .kid', { has: page.locator('[href*="meter=office101"]') }).first()).toContainText(leaf);
});

test('the keys: Tab stops on the boards, the arrows go between the meters, Enter opens one', async ({ page }) => {
  await open(page, 'tower');
  expect(await page.locator('mc-whole .forest').evaluate((el) => [...el.querySelectorAll<HTMLElement>('a, button')].filter((e) => e.tabIndex >= 0).length)).toBeLessThanOrEqual(12);
  await page.locator('mc-whole [data-board="top"] > .hd .nm').focus();
  await page.keyboard.press('ArrowDown');
  expect(['rent', 'sys']).toContain(await at(page));
  await page.locator('mc-whole [data-board="fl1"] > .hd .nm').focus();
  await page.keyboard.press('ArrowDown');
  const first = await at(page);
  expect(first).toMatch(/^office1/);
  await page.keyboard.press('ArrowLeft');
  expect(await at(page)).not.toBe(first);
  await page.keyboard.press('Home');
  expect(await at(page)).toBe('top');
  await page.locator('mc-whole [data-leaf="office101"]').focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/meter=office101/);
});

test('an operator has the whole tree, and only whoever may place the meters has the way there', async ({ page }) => {
  await open(page, 'tower');
  await expect(page.locator('mc-whole [data-place]')).toHaveAttribute('href', /meter-tree/);
  const all = (await ids(page)).length;
  const links = page.locator('mc-whole [href*="meter-tree"], mc-diagram [href*="meter-tree"]');
  await open(page, 'tower', '&perm=view');
  expect((await ids(page)).length).toBe(all);
  await expect(links).toHaveCount(0);
  for (const size of [PC, LOW, TABLET, PHONE]) {
    for (const [data, words] of [['tower', ''], ['tower', '&tree=one'], ['tower', '&open=_loose'], ['crowd', ''], ['unplaced', '']] as const) {
      await open(page, data, `&perm=view${words}`, size);
      await expect(page.locator('mc-whole'), `${size.width} ${data}${words}`).toBeVisible();
      await expect(links).toHaveCount(0);
      await expect(page.locator('mc-whole [data-place]')).toHaveCount(0);
      expect.soft(await cut(page), `${size.width} ${data}${words}`).toEqual([]);
    }
  }
  await expect(page.locator('mc-whole')).toContainText('אפשר לבקש ממנהל המערכת להגדיר את זה.');
});

test('without the whole tree in the answer there is one board, whatever the address and the device say', async ({ page }) => {
  await open(page, 'tower');
  await page.evaluate(() => localStorage.setItem('sw.elec.diagram', 'whole'));
  for (const size of [PC, TABLET, PHONE]) {
    for (const words of ['', '&tree=whole', '&tree=whole&open=fl3', '&tree=whole&page=2']) {
      await open(page, 'tower', `&perm=view&whole=closed${words}`, size);
      await expect(page.locator('mc-diagram'), `${size.width}${words}`).toBeVisible();
      await expect(page.locator('mc-whole, mc-whole-phone, [data-form]')).toHaveCount(0);
    }
  }
});

for (const [name, size] of [['a computer', PC], ['a low screen', LOW], ['a tablet', TABLET], ['a phone', PHONE]] as const) {
  for (const en of [false, true]) {
    test(`every sum of the meters under a board says so, on ${name}, ${en ? 'English' : 'Hebrew'}`, async ({ page }) => {
      const word = en ? /^(computed|calc\.)( \d+\/\d+)?$|^\d+\/\d+$/ : /^מחושב( \d+\/\d+)?$|^\d+\/\d+$/;
      const marked = async (board: string): Promise<void> => {
        const box = page.locator(size === PHONE ? `mc-whole-phone [data-board="${board}"]` : `mc-whole [data-board="${board}"] > .hd`);
        await expect.soft(box.locator('.calc').first(), board).toHaveText(word);
        expect.soft(await box.evaluate((el) => {
          const [a, b] = [(el.querySelector('.calc') as HTMLElement).getBoundingClientRect(), el.getBoundingClientRect()];
          return a.width > 0 && a.left >= b.left - 1 && a.right <= b.right + 1 && a.bottom <= b.bottom + 1;
        }), `${board}: the word is inside the board`).toBe(true);
        expect.soft(await box.evaluate((el) => [el, ...el.querySelectorAll('[aria-label]')].map((e) => e.getAttribute('aria-label')).filter(Boolean).join(' ')), `${board}, for a reader`).toMatch(en ? /kW \(computed\)/ : /kW \(מחושב\)/);
      };
      await open(page, 'states', '', size, en);
      const read = page.locator('[data-board="fl0"]').first();
      await expect.soft(read).toBeVisible();
      expect.soft(await read.locator('.calc:not(.lost)').count(), 'a load that is read is no sum').toBe(0);
      expect.soft(await cut(page)).toEqual([]);
      for (const b of ['fl1', 'fl2', 'fl3']) {
        await turnTo(page, 'states', b, size, en);
        await marked(b);
      }
      expect.soft(await cut(page)).toEqual([]);
      // a number and its unit are one piece from left to right, in Hebrew too
      expect.soft(await page.locator('mc-whole .hd .ln, mc-whole-phone .n').evaluateAll((all) => all.flatMap((e) => {
        const loose: string[] = [];
        const walk = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
        while (walk.nextNode()) if (/kW/.test(walk.currentNode.textContent ?? '') && !walk.currentNode.parentElement?.closest('.num')) loose.push(e.textContent?.replace(/\s+/g, ' ').trim() ?? '');
        return loose;
      })), 'a unit apart from its number').toEqual([]);
      if (size === PHONE) return;
      await expect.soft(page.locator('mc-whole [data-board="rent"] > .hd [data-lacks]'), 'a meter missing from the difference is said beside it').toBeVisible();
      await open(page, 'deepstates', '', size, en);
      const tiles = page.locator('mc-whole [data-folded]');
      expect.soft(await tiles.count()).toBeGreaterThan(0);
      expect.soft(await tiles.evaluateAll((all) => all.filter((t) => {
        const [c, b] = [t.querySelector('.calc')?.getBoundingClientRect(), t.getBoundingClientRect()];
        return !c || !c.width || c.left < b.left - 1 || c.right > b.right + 1;
      }).length), 'a folded board').toBe(0);
      expect.soft(await cut(page), 'deepstates').toEqual([]);
    });
  }
}

for (const [name, size] of [['a computer', PC], ['a low screen', LOW], ['a tablet', TABLET], ['a phone', PHONE]] as const) {
  for (const en of [false, true]) {
    test(`a sum with only some of the meters in it says how many, on ${name}, ${en ? 'English' : 'Hebrew'}`, async ({ page }) => {
      const some = en ? /(\d+) of (the )?(\d+) (meters under it are )?measured|(\d+)\/(\d+)/ : /(\d+) (מ־|מתוך )(\d+) (המונים ש)?תחתיו נמדדים|(\d+)\/(\d+)/;
      await open(page, 'states', '', size, en);
      const box = (board: string) => page.locator(size === PHONE ? `mc-whole-phone [data-board="${board}"]` : `mc-whole [data-board="${board}"] > .hd`);
      // floor 1 reports and has no load of its own, with one of its 20 meters silent; floor 2 does not report, with one of 18; every meter of floor 3 is measured
      for (const [board, words] of [['fl1', /19\D+20/], ['fl2', /17\D+18/]] as const) {
        await turnTo(page, 'states', board, size, en);
        const said = (await box(board).innerText()).replace(/\s+/g, ' ');
        expect.soft(said, board).toMatch(some);
        expect.soft(some.exec(said)?.[0] ?? '', board).toMatch(words);
        expect.soft(await box(board).evaluate((el) => [el, ...el.querySelectorAll('[aria-label]')].map((e) => e.getAttribute('aria-label')).filter(Boolean).join(' ')), `${board}, for a reader`).toMatch(words);
      }
      await turnTo(page, 'states', 'fl3', size, en);
      expect.soft(await box('fl3').innerText(), 'nothing is missing from floor 3').not.toMatch(/21\D+22/);
      expect.soft(await cut(page)).toEqual([]);
      if (size === PHONE) return;
      await open(page, 'deepstates', '', size, en);
      const tiles = page.locator('mc-whole [data-folded]');
      expect.soft(await tiles.count()).toBeGreaterThan(0);
      for (const t of await tiles.all()) {
        const mark = t.locator('[data-part] .num');
        await expect.soft(mark, 'a folded board').toHaveText(/^\d+\/\d+$/);
        const [ok, n] = ((await mark.textContent()) ?? '').split('/');
        expect.soft(Number(ok)).toBeLessThan(Number(n));
        expect.soft(await t.getAttribute('aria-label')).toMatch(new RegExp(`${ok}\\D+${n}`));
        expect.soft(await mark.evaluate((el) => {
          const [a, b] = [el.getBoundingClientRect(), (el.closest('[data-folded]') as HTMLElement).getBoundingClientRect()];
          return a.width > 0 && a.left >= b.left - 1 && a.right <= b.right + 1;
        }), 'inside its tile').toBe(true);
      }
      expect.soft(await cut(page), 'deepstates').toEqual([]);
    });
  }
}

for (const en of [false, true]) {
  test(`every width of a board, open and folded: a number, an hour or a mark is whole or is not there, ${en ? 'English' : 'Hebrew'}`, async ({ page }) => {
    test.setTimeout(840_000); // some five thousand drawings of the tree
    // the boards as they are drawn, at every width that is asked for: read, a sum, a sum with a part missing, silent since today and since another day, short
    // and long numbers. What is wrong comes back in words
    const sweep = (o: { folded?: boolean; large?: boolean; rich?: boolean }) => page.locator('mc-whole').evaluate(async (el, o) => {
      type Meter = { id: string; name: string; gap: object | null; status: string; powerReadAt: number | null; values: Record<string, { value: number | null }>; below: { load: number | null; worked: boolean; measured: number; count: number } | null };
      type Draw = (...a: unknown[]) => unknown;
      const host = el as unknown as { head: Draw; tile: Draw; guard: () => void; requestUpdate: () => void; updateComplete: Promise<unknown>; renderRoot: ShadowRoot; style: CSSStyleDeclaration };
      const real = Object.getPrototypeOf(host) as { head: Draw; tile: Draw };
      const out = new Set<string>();
      const at = { px: 0, h: 0, load: 0, all: true, old: false };
      const odd = (m: Meter): Meter => ({
        ...m, powerReadAt: at.old ? new Date(2025, 10, 24, 21, 20).getTime() : m.powerReadAt,
        values: m.values['power:']?.value == null ? m.values : { ...m.values, 'power:': { ...m.values['power:'], value: at.load } },
        below: m.below && { ...m.below, load: m.below.load === null ? null : at.load, measured: at.all ? 118 : 117, count: 118 },
        ...(o.rich && { name: `${m.name} ${m.name} ${m.name} ${m.name}`, gap: { own: 100, sum: 87.7, gap: 12.3, pct: 12.3, missing: at.all ? 0 : 12, count: 118 } }),
      });
      host.head = (b, depth, _px, _h, up) => real.head.call(host, { ...(b as object), m: odd((b as { m: Meter }).m) }, depth, at.px, at.h, up, false, !!o.rich);
      host.tile = (m, under, _px, tab) => real.tile.call(host, odd(m as Meter), under, at.px, tab);
      const seen = { boards: 0, numbers: 0, marks: 0, signs: 0, lost: 0 };
      // letters a quarter larger than the boards count on: the screen itself has to see it
      if (o.large) for (const [name, size] of [['2xs', 14], ['xs', 15], ['sm', 17], ['md', 19], ['lg', 20]] as const) host.style.setProperty(`--sw-fs-${name}`, `${size}px`);
      for (at.px = o.rich ? 560 : 62; at.px <= (o.rich ? 900 : 400); at.px += at.px < 270 ? 2 : 10) {
        for (at.h of o.folded ? [0] : o.rich ? [58] : [60, 48]) for (at.load of o.large ? [123.4] : [4.2, 61.1, 123.4, 1234, 12345]) for (at.all of [true, false]) for (at.old of o.folded ? [false] : [false, true]) {
          host.requestUpdate();
          await host.updateComplete;
          const boards = [...host.renderRoot.querySelectorAll<HTMLElement>(o.folded ? '[data-folded]' : '.block > .hd')];
          for (const e of boards) e.style.inlineSize = `${at.px}px`;
          host.guard();
          for (const e of boards) {
            const box = e.getBoundingClientRect();
            const where = `${e.dataset.leaf ?? e.closest<HTMLElement>('[data-board]')?.dataset.board} ${at.px}x${at.h}, ${at.load}${at.all ? '' : ', a part'}${at.old ? ', since another day' : ''}`;
            const text = (x: Element): string => x.textContent?.replace(/\s+/g, ' ').trim() ?? '';
            const on = (x: Element): boolean => {
              const [r, l] = [x.getBoundingClientRect(), (x.closest('.ln, .two') as Element).getBoundingClientRect()];
              return r.width > 0 && r.top < l.bottom - 2;
            };
            seen.boards += 1;
            for (const x of e.querySelectorAll<HTMLElement>(o.rich ? '.ln > :not(.nm, .solo), .ln > :not(.nm, .solo) *' : '.ln.sub *, .two, .two *')) {
              if (!on(x)) {
                if (at.px >= 84 && text(x) && !o.large) out.add(`${where}: "${text(x)}" left the line`);
                continue;
              }
              const [r, l] = [x.getBoundingClientRect(), (x.closest('.ln, .two') as Element).getBoundingClientRect()];
              if (r.left < Math.max(box.left, l.left) - 0.5 || r.right > Math.min(box.right, l.right) + 0.5) out.add(`${where}: "${text(x) || x.localName}" is cut`);
              if (x.matches('.cut') && /\d/.test(text(x)) && x.scrollWidth > x.clientWidth + 1) out.add(`${where}: "${text(x)}" is cut`);
            }
            const solo = e.querySelector('.solo')?.getBoundingClientRect(); // it stands a little past the line, never past the board
            if (o.rich && solo && (solo.left < box.left || solo.right > box.right)) out.add(`${where}: the button is past the board`);
            const marks = [...e.querySelectorAll('.calc')].filter(on);
            const load = [...e.querySelectorAll('.sum > .num')].filter(on);
            seen.marks += marks.length;
            seen.lost += e.querySelectorAll('[data-lost]').length;
            seen.signs += marks.filter((x) => x.matches('.sign')).length;
            seen.numbers += load.length;
            const reads = !o.folded && !/^fl[123]$/.test(e.closest<HTMLElement>('[data-board]')?.dataset.board ?? ''); // a load that is read, no sum
            if (load.length > 1) out.add(`${where}: two loads`);
            const says = load[0] ? text(load[0]).replace(/ ?kW$/, '').replace(',', '') : '';
            if (load[0] && Number(says) !== at.load && Number(says) !== Math.round(at.load)) out.add(`${where}: "${says}" is another number`);
            if (!marks.length && (!reads || !load.length)) out.add(`${where}: "${text(e)}" ${reads ? 'has no load and no sign' : 'is a sum and does not say so'}`);
            if (!reads && !at.all && marks.length && !marks.some((x) => x.querySelector('[name="warning"]') || /117\/118/.test(text(x))) && !/117\D+118/.test(text(e.querySelector('.ln.sub:last-child') ?? e))) out.add(`${where}: "${text(e)}" does not say that a part is missing`);
          }
        }
      }
      return { wrong: [...out], seen };
    }, o);
    for (const [data, o] of [['states', {}], ['deepstates', { folded: true }], ['states', { rich: true }], ['states', { large: true }], ['deepstates', { folded: true, large: true }]] as const) {
      const { large, rich } = { large: false, rich: false, ...o };
      await open(page, data, '', PC, en);
      const { wrong, seen } = await sweep(o);
      const what = `${data}${large ? ', larger letters' : ''}${rich ? ', in one line' : ''}`;
      expect.soft(seen.boards, what).toBeGreaterThan(large || rich ? 200 : 1000);
      if (large) expect.soft(seen.lost, `${what}: the net is what is asked about here`).toBeGreaterThan(0);
      else {
        expect.soft(seen.numbers, `${what}: the load is there nearly always`).toBeGreaterThan(seen.boards * 0.8);
        expect.soft(seen.signs, `${what}: a sign is for the narrowest`).toBeLessThan(seen.marks * 0.4);
        expect.soft(seen.lost, `${what}: what was counted to have room has it`).toBe(0);
      }
      expect.soft(wrong.slice(0, 60), `${what}: ${wrong.length} places`).toEqual([]);
    }
  });
}

test('how many to check under a board is the same number in both views', async ({ page }) => {
  await open(page, 'tower');
  const whole = await page.locator('mc-whole [data-board="rent"] > .hd').textContent();
  const n = /(\d+) לבדיקה/.exec(whole ?? '')?.[1];
  expect(Number(n)).toBeGreaterThan(2);
  await open(page, 'tower', '&tree=one');
  await expect(page.locator('mc-diagram .feed button', { hasText: 'לוח שוכרים' })).toContainText(`${n} לבדיקה`);
});

test('more meters nobody placed than the box has room for: the list opens over the tree, in pages, and Escape closes it', async ({ page }) => {
  await open(page, 'crowd');
  await page.locator('mc-whole [data-more]').click();
  const over = page.locator('mc-whole [data-over]');
  await expect(over).toBeVisible();
  expect(await cut(page)).toEqual([]);
  const seen = new Set<string>();
  const pager = over.locator('sw-pager');
  const pages = (await pager.count()) ? await pager.evaluate((p) => (p as unknown as { pages: number }).pages) : 1;
  for (let p = 1; p <= pages; p += 1) {
    if (p > 1) await pager.evaluate((el, n) => el.dispatchEvent(new CustomEvent('page-change', { detail: { page: n } })), p);
    await expect.poll(async () => { (await over.locator('[data-leaf]').evaluateAll((l) => l.map((e) => (e as HTMLElement).dataset.leaf ?? ''))).forEach((id) => seen.add(id)); return seen.size; }).toBeGreaterThan(0);
    await page.waitForTimeout(100);
    (await over.locator('[data-leaf]').evaluateAll((l) => l.map((e) => (e as HTMLElement).dataset.leaf ?? ''))).forEach((id) => seen.add(id));
  }
  expect(seen.size).toBe(200);
  await over.locator('[data-leaf]').first().focus();
  await page.keyboard.press('Escape');
  await expect(over).toHaveCount(0);
  await expect.poll(() => at(page)).toMatch(/^ועוד \d+$/);
});

test('nobody said what feeds what, and no meter at all', async ({ page }) => {
  await open(page, 'unplaced');
  await expect(page.locator('mc-whole [data-no-tree]')).toBeVisible();
  expect(await cut(page)).toEqual([]);
  await open(page, 'none');
  expect(await cut(page)).toEqual([]);
});

test('a phone: the boards are on one screen, a floor opens in its place, and nothing scrolls', async ({ page }) => {
  await open(page, 'tower', '', PHONE);
  await expect(page.locator('mc-whole-phone [data-board]')).toHaveCount(6);
  expect(await cut(page)).toEqual([]);
  const floor = page.locator('mc-whole-phone [data-board="fl3"]');
  await floor.click();
  await expect(floor).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('mc-whole-phone [data-open-list] [data-leaf]')).toHaveCount(22);
  await expect.poll(() => at(page)).toBe('fl3');
  expect(await cut(page)).toEqual([]);
  await floor.click();
  await expect(page.locator('mc-whole-phone [data-open-list]')).toHaveCount(0);
  await page.locator('mc-whole-phone [data-loose]').click();
  await expect(page.locator('mc-whole-phone [data-open-list] [data-place]')).toBeVisible();
  for (const data of ['tower300', 'crowd', 'deep', 'deeper', 'mains', 'names', 'unplaced', 'none']) {
    await open(page, data, '', PHONE);
    expect.soft(await cut(page), data).toEqual([]);
  }
  for (const [data, id] of [['tower300', 'fl2'], ['deep', 'k2'], ['deeper', 'd9'], ['names', 'fl2'], ['crowd', '_loose']] as const) {
    await open(page, data, `&open=${id}`, PHONE);
    expect.soft(await cut(page), `${data}, ${id} open`).toEqual([]);
  }
});

test('a phone, three levels, a floor open in the middle: every meter of it has its height, and the meters nobody placed stay in sight', async ({ page }) => {
  test.slow(); // seventeen pages
  for (const data of ['three2', 'three4']) {
    for (const height of [620, 667, 740, 844]) {
      for (const id of ['s2f3', 's3f6']) {
        await open(page, data, `&open=${id}`, { width: 390, height });
        const where = `${data}, ${id}, ${height}`;
        await expect.soft(page.locator('mc-whole-phone [data-open-list] [data-leaf]'), where).toHaveCount(data === 'three2' ? 2 : 4);
        expect.soft(await page.locator('mc-whole-phone [data-open-list] [data-leaf]').evaluateAll((l) => Math.min(...l.map((e) => e.getBoundingClientRect().height))), where).toBeGreaterThanOrEqual(30);
        expect.soft(await page.locator('mc-whole-phone').evaluate((el) => {
          const box = (el.shadowRoot?.querySelector('.rows') as HTMLElement).getBoundingClientRect();
          const loose = el.shadowRoot?.querySelector('[data-loose]')?.getBoundingClientRect();
          return !!loose && loose.height > 0 && loose.bottom <= box.bottom + 1;
        }), `${where}: the meters nobody placed`).toBe(true);
        expect.soft(await cut(page), where).toEqual([]);
      }
    }
  }
  // "and N more" is of meters: with what is on the screen it makes all of them
  await open(page, 'three4', '&open=s2f3', { width: 390, height: 667 });
  const more = await page.locator('mc-whole-phone .n.quiet:not([data-loose])').allTextContents();
  const boards = await page.locator('mc-whole-phone [data-row] > [data-board]').evaluateAll((l) => l.map((e) => (e as HTMLElement).dataset.board ?? ''));
  const seen = boards.reduce((n, id) => n + (/f\d$/.test(id) ? 5 : 1), 0); // a floor board stands for itself and its four meters
  expect(more.length).toBeGreaterThan(0);
  expect(seen + 7 + more.map((t) => Number(/\d+/.exec(t)?.[0])).reduce((a, n) => a + n, 0)).toBe(1 + 3 + 18 * 5 + 7);
});

test('a low phone with a board open and no room for the way up says how many meters are not on the screen', async ({ page }) => {
  await open(page, 'three4', '&open=s2f3', { width: 390, height: 620 });
  const rest = page.locator('mc-whole-phone [data-rest]');
  await expect(rest).toHaveText(`ועוד ${1 + 3 + 17 * 5}`); // all but the open floor, its four meters, and the seven nobody placed
  await expect(page.locator('mc-whole-phone [data-loose]')).toBeVisible();
  expect(await cut(page)).toEqual([]);
  await rest.click();
  await expect(page.locator('mc-whole-phone [data-open-list]')).toHaveCount(0);
});

test('a building whose meters are all fed from another one: on a phone the pages are in reach, and nobody is told that nothing was set', async ({ page }) => {
  for (const height of [560, 667, 844]) {
    await open(page, 'tops', '', { width: 390, height });
    await expect.soft(page.locator('mc-whole-phone [data-no-tree]'), String(height)).toHaveCount(0);
    // the page of meter control is at least 480 px high, so under that it scrolls with any diagram: it must be no taller with this one
    const low = height < 600;
    expect.soft((await cut(page)).filter((x) => !low || x !== 'sw-app main. scrolls'), String(height)).toEqual([]);
    const pager = page.locator('mc-whole-phone .foot sw-pager');
    await expect.soft(pager, String(height)).toHaveCount(1);
    expect.soft(await pager.evaluate((el) => el.getBoundingClientRect().bottom <= window.innerHeight), String(height)).toBe(true);
    if (!low) continue;
    const whole = await tall(page);
    await page.goto('about:blank');
    await page.goto('/?mockup=meters&data=tops#/infra/electricity/control?view=diagram&tree=one');
    await page.locator('mc-diagram').first().waitFor({ timeout: 120_000 });
    expect.soft(whole, `${height}: no taller than with one board`).toBeLessThanOrEqual((await tall(page)) + 2);
  }
});

test('twenty meters nobody placed are all beside the tree when there is room for them', async ({ page }) => {
  for (const size of [PC, LOW]) {
    await open(page, 'few', '', size);
    await expect.soft(page.locator('mc-whole [data-loose] [data-leaf]'), String(size.width)).toHaveCount(20);
    await expect.soft(page.locator('mc-whole [data-more]')).toHaveCount(0);
    expect.soft(await cut(page), String(size.width)).toEqual([]);
  }
});

test('a phone: a board opened from the second page closes back to that page, and the focus is on its row', async ({ page }) => {
  await open(page, 'tower300', '&page=2', { width: 390, height: 667 });
  const row = page.locator('mc-whole-phone button[data-board]').last();
  const id = (await row.getAttribute('data-board')) ?? '';
  await row.click();
  await expect(page.locator('mc-whole-phone [data-open-list]')).toBeVisible();
  await page.locator(`mc-whole-phone [data-board="${id}"]`).click();
  await expect(page.locator('mc-whole-phone [data-open-list]')).toHaveCount(0);
  await expect(page).toHaveURL(/page=2/);
  await expect.poll(() => at(page)).toBe(id);
});

test('a low window, a phone on its side, a small tablet: never an empty place and never a scroll', async ({ page }) => {
  for (const [width, height] of [[1366, 650], [1024, 600], [844, 390], [740, 360]] as const) {
    for (const [data, words] of [['tower', ''], ['tower', '&open=fl3'], ['tower', '&open=_loose'], ['unplaced', '']] as const) {
      await page.setViewportSize({ width, height });
      await page.goto('about:blank');
      await page.goto(`/?mockup=meters&data=${data}#/infra/electricity/control?view=diagram${words}`);
      await page.locator('elec-control-page[data-mc-ready]').first().waitFor({ timeout: 120_000 });
      await expect(page.locator('mc-whole :is(.forest [data-board], [data-no-tree], mc-whole-phone [data-row])').first(), `${width}x${height} ${data}${words}`).toBeVisible();
      // the frame of the application is as it was: its bar and its closed list of notices do scroll in a low window
      expect.soft((await cut(page)).filter((x) => /^(mc-whole|elec-control)/.test(x)), `${width}x${height} ${data}${words}`).toEqual([]);
    }
    const whole = await tall(page);
    await page.goto('about:blank');
    await page.goto('/?mockup=meters&data=tower#/infra/electricity/control?view=diagram&tree=one');
    await page.locator('mc-diagram').first().waitFor({ timeout: 120_000 });
    expect.soft(whole, `${width}x${height}: the page is no taller than with one board`).toBeLessThanOrEqual((await tall(page)) + 2);
  }
});

test('three hundred meters: the whole tree is on the screen quickly', async ({ page }) => {
  await open(page, 'tower300', '&tree=one');
  const ms = await page.evaluate(async () => {
    const find = (sel: string, r: ParentNode = document): HTMLElement | null => {
      for (const e of r.querySelectorAll('*')) {
        if (e.matches(sel)) return e as HTMLElement;
        const x = e.shadowRoot && find(sel, e.shadowRoot);
        if (x) return x;
      }
      return null;
    };
    const t = performance.now();
    location.hash = location.hash.replace('tree=one', 'tree=whole');
    while (!find('.forest')) await new Promise((r) => requestAnimationFrame(r));
    return performance.now() - t;
  });
  console.log(`DIAGRAM 300 meters drawn in ${Math.round(ms)} ms`);
  expect(ms).toBeLessThan(5000);
});
