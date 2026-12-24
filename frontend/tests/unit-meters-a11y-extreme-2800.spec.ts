/**
 * A11Y-EXTREME-2800: the meter control page and the wizard of the meters with what real installations have (`data=extreme` of the invented
 * building, src/meter-control/fixtures.ts), by keyboard, for a screen reader and on every size.
 * `@unit-page-spec`: it runs against the development server (a build has no invented building, and every test here is skipped on it):
 *   SW_UNIT_PAGES=1 SW_BASE_URL=http://127.0.0.1:5278/ npx playwright test -c playwright.unit.config.ts tests/unit-meters-a11y-extreme-2800.spec.ts
 */
import { expect, test, type Page } from '@playwright/test';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';

const HOME = '/?mockup=meters&data=extreme';
const DESK = [1440, 900] as const;
const SIZES = { phone: [360, 740], tablet: [768, 1024], wideTablet: [1024, 768], laptop: [1366, 768] } as const;

async function open(page: Page, words: string, size: readonly [number, number] = DESK, lang = 'he', scheme = 'light'): Promise<void> {
  await page.setViewportSize({ width: size[0], height: size[1] });
  await page.addInitScript((l) => {
    performance.setResourceTimingBufferSize(5000);
    localStorage.setItem('sw.ui.lang', l);
  }, lang);
  await page.goto(`${HOME}&scheme=${scheme}#/infra/electricity/${words}`);
  await expect(page.locator('sw-page')).toBeVisible({ timeout: 60_000 });
  test.skip(!(await page.locator('[data-mockup]').count()), 'the invented building is in the development server only');
  // the mark of the mockup takes a line of its own on a phone, and no real page has it
  await page.locator('[data-mockup]').evaluate((e) => ((e as HTMLElement).style.display = 'none'));
  await settled(page);
}
/** Nothing is loading, and the last measurement of a box has been drawn. */
async function settled(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const busy = (r: Document | ShadowRoot): boolean => [...r.querySelectorAll('*')].some((e) => (e.localName === 'sw-state-panel' && e.getAttribute('state') === 'loading') || (e.shadowRoot && busy(e.shadowRoot)));
    return !busy(document);
  }, undefined, { timeout: 60_000 });
  await page.waitForTimeout(350);
}
async function go(page: Page, words: string): Promise<void> {
  await page.evaluate((w) => void (location.hash = `#/infra/electricity/${w}`), words);
  await settled(page);
}
/** The element that has the focus, through the shadow roots, in short. */
const focused = (page: Page): Promise<string> =>
  page.evaluate(() => {
    let a: Element | null = document.activeElement;
    while (a?.shadowRoot?.activeElement) a = a.shadowRoot.activeElement;
    return !a || a === document.body ? 'nothing' : `${a.localName}|${a.getAttribute('href') ?? ''}|${(a.getAttribute('aria-label') ?? a.textContent ?? '').trim().slice(0, 80)}`;
  });

test('thousands of kW that are given back are not written to a hundredth', async ({ page }) => {
  await open(page, 'control?meter=lights');
  // thousands of kW are not written to a hundredth
  await expect(page.locator('mc-meter-now .stats b').first()).toHaveText(/^\D*[\d,]+\.\d$/);
});

test('on a phone, all the alerts can be reached again after one kind was chosen', async ({ page }) => {
  await open(page, 'control?view=alerts', SIZES.phone);
  const kind = page.locator('mc-alerts button.kind:not([disabled])').first();
  await kind.click();
  await expect(kind).toHaveAttribute('aria-pressed', 'true');
  await kind.click();
  await expect(kind).toHaveAttribute('aria-pressed', 'false');
  expect(await page.evaluate(() => location.hash)).not.toContain('kind=');
});

test('a meter that is read once a day has a mark for each of its readings', async ({ page }) => {
  await open(page, 'control?meter=ap5&range=month');
  const drawn = await page.locator('mc-meter-now mc-chart').evaluate((el) => {
    const root = el.shadowRoot as ShadowRoot;
    const pts = (el as unknown as { lines: { points: { v: number | null }[] }[] }).lines[0]?.points ?? [];
    const marks = [...root.querySelectorAll<SVGGeometryElement>('path.line, circle')].filter((e) => (e.localName === 'circle' ? e.getBBox().width > 2 : e.getTotalLength() > 1));
    return { read: pts.filter((p) => p.v !== null).length, marks: marks.length };
  });
  expect(drawn.read).toBeGreaterThan(20);
  expect(drawn.marks).toBeGreaterThanOrEqual(drawn.read);
  // a reading every day is not a month without readings
  await expect(page.locator('mc-meter-now mc-chart svg').getByText('אין קריאות')).toHaveCount(0);
});

test('a meter without a name is called something on every screen', async ({ page }) => {
  await open(page, 'control?view=overview&place=floor%3Af1');
  const link = page.locator('a[href*="meter=of101"]').filter({ visible: true }).first();
  await expect.soft(link).toHaveAccessibleName(/מונה בלי שם/);
  await go(page, 'control?view=overview&place=floor%3Af1&dense=1');
  await expect.soft(link).toContainText('מונה בלי שם');
  await go(page, 'control?meter=of101');
  await expect.soft(page.locator('[data-meter-name]')).toHaveText('מונה בלי שם');
  await go(page, 'control?view=diagram&board=b_office');
  await expect.soft(link).toContainText('מונה בלי שם');
});

test('a dash says why there is no value to a reader too, not in a hover alone', async ({ page }) => {
  await open(page, 'control?view=overview&values=energy');
  const bare = () => page.evaluate(() => {
    const out: string[] = [];
    const every = (r: ParentNode): void => r.querySelectorAll('*').forEach((e) => {
      if (/^[\u2013-]$/.test((e.textContent ?? '').trim()) && !e.children.length && e.getAttribute('title') && !e.getAttribute('aria-label')) out.push(`${e.localName}: ${e.getAttribute('title')}`);
      if (e.shadowRoot) every(e.shadowRoot);
    });
    every(document);
    return [...new Set(out)];
  });
  for (const words of ['view=overview&values=energy&q=6', 'view=overview&values=energy&only=never', 'view=overview&values=quality&by=type&place=floor%3Ap3', 'meter=ev5', 'view=diagram&board=b_park']) {
    await go(page, `control?${words}`);
    expect.soft(await bare(), words).toEqual([]);
  }
});

test('a chart is described in words, the arrows read it out once, and a finger can read it', async ({ page }) => {
  await open(page, 'control?view=compare&ids=sh2,sh3');
  const chart = page.locator('mc-compare mc-chart');
  const svg = chart.locator('svg');
  // each of the lines, not the first alone
  await expect.soft(svg).toHaveAttribute('aria-label', /QF-12\/B.*(חנות 3|Shop 3)/);
  const live = chart.locator('[role=status], [aria-live]');
  await expect.soft(live).toHaveCount(1);
  // the pointer draws a tooltip and says nothing; the keyboard says the hour and the values
  const box = (await svg.boundingBox()) as { x: number; y: number; width: number; height: number };
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await expect(chart.locator('[data-mc-tip]')).toBeVisible();
  expect.soft((await live.allTextContents()).join('')).toBe('');
  await page.mouse.move(1, 1);
  await svg.focus();
  await page.keyboard.press('ArrowLeft');
  await expect.soft(live).toHaveText(/\d\d:\d\d.*kW.*kW/);
  // a tap of a finger leaves what it asked for on the screen
  await svg.evaluate((el, at) => {
    const say = (type: string) => el.dispatchEvent(new PointerEvent(type, { pointerType: 'touch', clientX: at.x, clientY: at.y, bubbles: true }));
    (el as SVGSVGElement).blur();
    say('pointerdown');
    say('pointerup');
    say('pointerleave');
  }, { x: box.x + box.width / 3, y: box.y + box.height / 2 });
  await expect(chart.locator('[data-mc-tip]')).toBeVisible();
});

test('the focus is never lost: into a meter and back, from board to board', async ({ page }) => {
  await open(page, 'control?view=overview');
  const link = page.locator('mc-overview sw-table a[href*="meter=b_shop"]');
  await link.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('elec-meter-page')).toBeVisible();
  await settled(page);
  expect.soft(await focused(page)).toContain('לוח מסחר');
  await page.locator('elec-meter-page [data-meter-back]').locator('button').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('mc-overview')).toBeVisible();
  await settled(page);
  expect.soft(await focused(page)).toContain('meter=b_shop');

  await go(page, 'control?view=diagram&board=b_shared');
  await page.locator('mc-diagram .kid button.node').first().focus();
  await page.keyboard.press('Enter');
  await settled(page);
  expect.soft(await focused(page)).not.toBe('nothing');
});

test('the wizard: the focus follows the step, a wrong name is said once and beside its field, every field says whose it is', async ({ page }) => {
  await open(page, 'meters');
  const add = page.locator('elec-meters-page').getByRole('button', { name: /הוספ|חיבור/ }).first();
  await add.focus();
  await page.keyboard.press('Enter');
  const dialog = page.locator('elec-connect-wizard');
  await expect(dialog.locator('[data-connect-row]').first()).toBeVisible();
  await dialog.locator('[data-connect-all] input, [data-connect-all] [role=checkbox]').first().click({ force: true });
  await dialog.locator('[data-connect-next] button').focus();
  await page.keyboard.press('Enter');
  await expect(dialog.locator('[data-connect-step="2"]')).toBeVisible();
  await settled(page);
  expect.soft(await focused(page)).toContain('שם ומיקום');

  const names = dialog.locator('[data-connect-name]');
  await expect(names).toHaveCount(2);
  // the same three fields in every row: the row says whose they are
  const whose = await dialog.locator('[data-connect-row]').evaluateAll((l) => l.map((e) => `${e.getAttribute('role')} ${e.getAttribute('aria-label')}`));
  expect.soft(new Set(whose).size).toBe(2);
  expect.soft(whose.every((w) => w.startsWith('group '))).toBe(true);
  // the first meter has the name of one that is connected already: what is read out does not change with every letter of the second
  const loud = () => dialog.locator('[role=alert], [role=status], [aria-live]').allTextContents();
  await names.nth(1).fill('a');
  const once = await loud();
  for (const typed of ['ab', 'abc']) {
    await names.nth(1).fill(typed);
    expect.soft(await loud()).toEqual(once);
  }
  await names.first().fill('');
  const by = await names.first().getAttribute('aria-describedby');
  expect.soft(by).toBeTruthy();
  await expect.soft(dialog.locator(`[id="${by}"]`)).toHaveText(/\S/);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(add.locator('button').or(add), 'back on the key that opened it').toBeFocused();
});

test('the wizard: a meter that needs a correction on another page of the list is said out loud, and beside its own row it is not said twice', async ({ page }) => {
  await open(page, 'meters');
  await page.setViewportSize({ width: 1366, height: 420 });
  await page.locator('elec-meters-page').getByRole('button', { name: /הוספ|חיבור/ }).first().click();
  const dialog = page.locator('elec-connect-wizard');
  await expect(dialog.locator('[data-connect-row]').first()).toBeVisible();
  await dialog.locator('[data-connect-all] input, [data-connect-all] [role=checkbox]').first().click({ force: true });
  await dialog.locator('[data-connect-next] button').click();
  await expect(dialog.locator('[data-connect-step="2"]')).toBeVisible();
  await settled(page);
  await expect(dialog.locator('[data-connect-row]'), 'one row on a page').toHaveCount(1);
  // the first meter has the name of one that is connected already, and "next" is locked for it
  const wrong = dialog.locator('[data-connect-row] [aria-invalid=true]');
  const why = dialog.locator('[data-connect-bad]');
  await expect(wrong).toHaveCount(1);
  await expect(why).toHaveText(/צריך תיקון: /);
  await expect(why).not.toHaveAttribute('role', /./);
  await expect(why).not.toContainText('עמוד');
  await dialog.locator('sw-pager button').last().click();
  await expect(wrong).toHaveCount(0);
  await expect(dialog.locator('[data-connect-next] button')).toBeDisabled();
  await expect(why).toHaveAttribute('role', 'alert');
  await expect(why, 'why, and on which page').toHaveText(/צריך תיקון: .+ · עמוד 1 ברשימה/);
});

test('which meter feeds which: taking an offer and saving leave the focus on the row, and each button says its meter', async ({ page }) => {
  await open(page, 'control');
  await page.goto('about:blank');
  await page.goto('/?mockup=meters&data=notree#/infra/electricity/control');
  await expect(page.locator('sw-page')).toBeVisible({ timeout: 60_000 });
  await page.evaluate(() => void (location.hash = '#/system/infra/meter-tree'));
  const row = page.locator('elec-settings-meter-tree [data-tree-row]').nth(2);
  await expect(row).toBeVisible({ timeout: 60_000 });
  const offer = row.locator('[data-tree-offer]');
  await expect(offer).toHaveAccessibleName(new RegExp(`${(await row.locator('b').first().textContent())?.trim()}`));
  await offer.focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  expect(await focused(page)).not.toBe('nothing');
});

test('the limits of the alerts: six switches of one name, and each row says which alert it is', async ({ page }) => {
  await open(page, 'control');
  await page.evaluate(() => void (location.hash = '#/system/infra/meter-alerts'));
  const rows = page.locator('elec-settings-meter-alerts [data-alert-kind]');
  await expect(rows.first()).toBeVisible({ timeout: 60_000 });
  const names = await rows.evaluateAll((l) => l.map((e) => `${e.getAttribute('role')} ${e.getAttribute('aria-label')}`));
  expect(new Set(names).size).toBe(names.length);
  expect(names.filter((n) => !/^group .+/.test(n))).toEqual([]);
});

// ---- every size, two themes: nothing scrolls, nothing is cut, nothing covers anything, nothing is without a name or too pale

const VIEWS = [
  'view=overview', 'view=overview&by=board&page=2', 'view=overview&values=energy', 'view=overview&values=phases', 'view=overview&values=quality', 'view=overview&dense=1', 'view=diagram', 'view=diagram&board=b_shared', 'view=diagram&board=air',
  'view=compare&ids=main,sh3,lights,ap5', 'view=alerts', 'meter=main', 'meter=sh2', 'meter=sh3', 'meter=lights', 'meter=sh6', 'meter=ap5&range=month', 'meter=ro4',
];
const PHONE = ['meter=sh3&part=charts', 'meter=main&part=use', 'meter=ap5&part=charts&range=month'];

/** What is wrong with what is on the screen now. */
const wrong = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const out = new Set<string>();
    const every = (r: ParentNode, f: (e: Element) => void): void => r.querySelectorAll('*').forEach((e) => {
      f(e);
      if (e.shadowRoot) every(e.shadowRoot, f);
    });
    const up = (e: Element): Element | null => e.assignedSlot ?? e.parentElement ?? (e.getRootNode() instanceof ShadowRoot ? (e.getRootNode() as ShadowRoot).host : null);
    const name = (e: Element): string => `${e.getRootNode() instanceof ShadowRoot ? `${(e.getRootNode() as ShadowRoot).host.localName} ` : ''}${e.localName}.${(e.getAttribute('class') ?? '').trim().replace(/\s+/g, '.')}`;
    /** The part of the screen an element may paint on; null = it is not drawn. */
    const clip = (e: Element): { l: number; t: number; r: number; b: number } | null => {
      const c = { l: -1e9, t: -1e9, r: 1e9, b: 1e9 };
      for (let p: Element | null = e; p; p = up(p)) {
        const s = getComputedStyle(p);
        if (s.visibility === 'hidden' || s.display === 'none' || Number(s.opacity) === 0) return null;
        if (s.overflowX === 'visible' && s.overflowY === 'visible') continue;
        const b = p.getBoundingClientRect();
        c.l = Math.max(c.l, b.left);
        c.r = Math.min(c.r, b.right);
        c.t = Math.max(c.t, b.top);
        c.b = Math.min(c.b, b.bottom);
      }
      return c;
    };
    const texts: { n: Node; e: Element; t: string; l: number; r: number; top: number; b: number }[] = [];
    const page1 = document.querySelector('sw-app')?.shadowRoot?.querySelector('main') ?? document.querySelector('main');
    if (page1 && (page1.scrollHeight > page1.clientHeight + 1 || page1.scrollWidth > page1.clientWidth + 1)) out.add(`the page scrolls: ${page1.scrollWidth}x${page1.scrollHeight} in ${page1.clientWidth}x${page1.clientHeight}`);
    const root = document.querySelector('sw-app')?.shadowRoot?.querySelector('infra-electricity') ?? null;
    const scope: ParentNode = root?.shadowRoot ?? document;
    every(scope, (e) => {
      const box = e.getBoundingClientRect();
      for (const a of ['style', 'd', 'x', 'y', 'cx', 'cy', 'width', 'viewBox']) if (/NaN|undefined|Infinity/.test(e.getAttribute(a) ?? '')) out.add(`not a number: ${name(e)} ${a}`);
      if (!box.width || !box.height) return;
      const s = getComputedStyle(e);
      if (s.clipPath === 'inset(50%)') return; // words for a reader only
      if (/auto|scroll/.test(s.overflowY) && e.scrollHeight > e.clientHeight + 1) out.add(`scrolls: ${name(e)} ${e.scrollHeight} in ${e.clientHeight}`);
      for (const n of e.childNodes) {
        const t = n.nodeType === Node.TEXT_NODE ? (n.textContent ?? '').trim() : '';
        if (!t) continue;
        const c = clip(e);
        if (!c) continue;
        const r = document.createRange();
        r.selectNodeContents(n);
        for (const k of r.getClientRects()) {
          if (k.width < 2 || k.height < 2) continue;
          const v = { l: Math.max(k.left, c.l), r: Math.min(k.right, c.r), top: Math.max(k.top, c.t), b: Math.min(k.bottom, c.b) };
          let short: Element | null = null;
          let titled = false;
          for (let p: Element | null = e; p; p = up(p)) {
            if (!short && getComputedStyle(p).textOverflow === 'ellipsis' && p.scrollWidth > p.clientWidth + 1) short = p;
            if (p.getAttribute('title')) titled = true;
          }
          const past = k.left < c.l - 2 || k.right > c.r + 2;
          // a row of tabs that is wider than its place shows the arrow of the side that has more
          const row = e.closest('[role=tablist]')?.getRootNode();
          const arrow = row instanceof ShadowRoot && row.host.hasAttribute('data-more');
          if (row && past && !arrow) out.add(`a tab is out of sight and no arrow says it: "${t.slice(0, 30)}"`);
          const cut = past && !row;
          if (cut && !short) out.add(`cut: ${name(e)} "${t.slice(0, 30)}"`);
          if (cut && short && /^[\u2212+-]?[\d,.]+$/.test(t)) out.add(`a number is cut: ${name(e)} "${t}"`);
          if (cut && short && !titled) out.add(`cut without its whole text: ${name(e)} "${t.slice(0, 30)}"`);
          if (v.r - v.l < 1 || v.b - v.top < 1) continue;
          // a word that ends with dots ends there, and the tabs were asked about above
          if ((k.left < -1 || k.right > innerWidth + 1) && !row && !(cut && short)) out.add(`off the screen: ${name(e)} "${t.slice(0, 30)}"`);
          if (k.top < c.t - 4 || k.bottom > c.b + 4) out.add(`cut in its height: ${name(e)} "${t.slice(0, 30)}"`);
          // the letters and not their line: a big number has air over and under it
          const mid = (k.top + k.bottom) / 2;
          const half = parseFloat(s.fontSize) * 0.42;
          texts.push({ n, e, t: t.slice(0, 24), l: v.l, r: v.r, top: Math.max(v.top, mid - half), b: Math.min(v.b, mid + half) });
        }
      }
    });
    texts.forEach((a, i) => texts.slice(i + 1).forEach((b) => {
      if (a.n !== b.n && Math.min(a.r, b.r) - Math.max(a.l, b.l) > 3 && Math.min(a.b, b.b) - Math.max(a.top, b.top) > 5) out.add(`one over the other: ${name(a.e)} "${a.t}" and ${name(b.e)} "${b.t}"`);
    }));
    return [...out];
  });

for (const [size, box] of Object.entries(SIZES)) {
  for (const lang of ['he', 'en']) {
    test(`with extreme data nothing scrolls, is cut or is covered: ${size}, ${lang}`, async ({ page }) => {
      test.setTimeout(300_000);
      await open(page, 'control?view=overview', box, lang);
      const all: Record<string, string[]> = {};
      for (const words of [...VIEWS, ...(size === 'laptop' ? [] : PHONE)]) {
        await go(page, `control?${words}`);
        const bad = await wrong(page);
        if (bad.length) all[words] = bad.slice(0, 6);
      }
      expect(all).toEqual({});
    });
  }
}

for (const scheme of ['light', 'dark'] as const) {
  test(`every control has a name and every word can be read: ${scheme}`, async ({ page }) => {
    test.setTimeout(300_000);
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await open(page, 'control?view=overview', DESK, 'he', scheme);
    await expect(page.locator('html')).toHaveAttribute('data-theme', scheme);
    await page.evaluate(`${readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8')};0`);
    const all: Record<string, string[]> = {};
    for (const words of VIEWS) {
      await go(page, `control?${words}`);
      const bad = await page.evaluate(async () => {
        interface Found { violations: { id: string; nodes: { target: unknown; any: { message: string }[] }[] }[] }
        const { axe } = window as unknown as { axe: { run(what: Document, how: object): Promise<Found> } };
        const got = await axe.run(document, { resultTypes: ['violations'], runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] });
        return got.violations.flatMap((v) => v.nodes.filter((n) => JSON.stringify(n.target).includes('infra-electricity')).map((n) => `${v.id}: ${JSON.stringify(n.target).slice(-110)} ${(n.any[0]?.message ?? '').slice(0, 120)}`));
      });
      if (bad.length) all[words] = [...new Set(bad)].slice(0, 6);
    }
    expect(all).toEqual({});
  });
}

test('with less motion asked for, nothing on the page moves', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, 'control?view=overview');
  for (const words of ['view=diagram&board=b_shop', 'view=alerts', 'meter=sh2', 'view=overview&dense=1']) {
    await page.evaluate((w) => void (location.hash = `#/infra/electricity/control?${w}`), words);
    const moving = await page.evaluate(async () => {
      const seen = new Set<string>();
      for (let i = 0; i < 12; i += 1) {
        for (const a of document.getAnimations()) {
          const e = a.effect as KeyframeEffect | null;
          const long = Number(e?.getComputedTiming().activeDuration ?? 0);
          const moves = (e?.getKeyframes() ?? []).some((k) => 'transform' in k || 'translate' in k || 'inlineSize' in k || 'width' in k);
          if (long > 20 && moves) seen.add(`${e?.target?.localName}.${e?.target?.className} ${long}`);
        }
        await new Promise((r) => requestAnimationFrame(r));
      }
      return [...seen];
    });
    expect(moving, words).toEqual([]);
  }
});

// ---- the two tab rows in every form of the settings, on the sizes the first spec of the page does not cover

const ROWS = ['infra.electricity.control', 'infra.electricity.meter'];
const styled = (style: string) => ({ 'ui.tabs': Object.fromEntries(['infra.electricity', ...ROWS].map((id) => [id, { order: [], hidden: [], style }])) });
const LOOKS: Record<string, Record<string, unknown>> = {
  pill: styled('pill'), underline: styled('underline'), hybrid: { 'ui.tabs_mode': 'hybrid' }, menu: { 'ui.tabs_mode': 'dropdown', 'ui.dd_style': 'auto' }, capsule: { 'ui.tabs_mode': 'dropdown', 'ui.dd_style': 'capsule', 'ui.dd_size': 'lg' },
};
for (const [size, box] of Object.entries(SIZES)) {
  test(`the tab rows follow the settings and fit: ${size}`, async ({ page }) => {
    test.setTimeout(300_000);
    await open(page, 'control?view=overview', box);
    const all: Record<string, string[]> = {};
    for (const [look, set] of Object.entries(LOOKS)) {
      await page.evaluate(async (s) => {
        const at = (f: string) => performance.getEntriesByType('resource').map((r) => r.name).filter((u) => new URL(u).pathname === f).pop() ?? f;
        const [nav, mode] = await Promise.all([import(/* @vite-ignore */ at('/src/shell/nav.ts')), import(/* @vite-ignore */ at('/src/shell/tabs-mode.ts'))]);
        nav.applyTabsConfig(s);
        mode.setInstallationTabsMode(s);
      }, set);
      for (const [section, words] of [[ROWS[0], 'view=overview'], [ROWS[0], 'view=diagram&board=air'], [ROWS[1], 'meter=sh2']] as const) {
        await go(page, `control?${words}`);
        const row = page.locator(`[data-mc-tabs="${section}"]`);
        await expect(row, `${look} ${words}`).toBeVisible();
        const bad = await wrong(page);
        if (look === 'menu' || look === 'capsule') {
          await expect(row.locator('sw-dropdown'), `${look} ${words}`).toHaveCount(1);
          // the menu says where it is, and does not lie on the keys beside it
          const chip = await row.locator('[data-dropdown-chip]').evaluate((e) => ({ box: e.getBoundingClientRect().toJSON() as DOMRect, short: [e, ...e.querySelectorAll('*')].filter((x) => x.scrollWidth > x.clientWidth + 1 && x.clientWidth > 0 && getComputedStyle(x).overflowX !== 'visible').length }));
          const keys = page.locator('elec-meter-page .nav');
          const nav = (await keys.count()) ? await keys.boundingBox() : null;
          if (chip.short) bad.push('the word of the menu is cut');
          if (nav && Math.min(chip.box.right, nav.x + nav.width) - Math.max(chip.box.left, nav.x) > 1 && Math.min(chip.box.bottom, nav.y + nav.height) - Math.max(chip.box.top, nav.y) > 1) bad.push('the menu lies on the two keys');
        }
        if (bad.length) all[`${look} ${words}`] = bad.slice(0, 6);
      }
    }
    expect(all).toEqual({});
  });
}
