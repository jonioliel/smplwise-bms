import { test, expect, type Page } from '@playwright/test';
import { url } from './generator-mocks';
import { LONG_NOTE, STEPS, install, remeasures, worstSteps, type Step } from './alarm-procedure-mocks';

// ALARM-PROCEDURE-2660 review H1 (lead 13.12): the worst case of the incident page's checklist - 8 steps (the server's limit), every text
// near its 120 characters, long contact names, the procedure note near its 300 characters - in Hebrew (RTL) and in English, at 1366x768,
// 1440x900, the tablet (1024x768) and the phone (390x844). Measured on the handling PANEL itself: no row is clipped (every row shown ends
// inside the list, the list inside the panel), nothing scrolls, the pager says "צעדים 1-n מתוך 8", every step is reachable by paging, and
// the footer (note / change procedure) and the close button stay on screen. Fake data only (the shared mock of the evidence spec).
// Re-review RH1 (lead 13.12): also 390x664, 375x667, 360x740 and 412x915; the default built-in procedure (5 short steps) as well as the
// worst case with its note; and a sweep of the panel's height (the procedure's box pinned from 60 to 420 px) - no row cut (row bottom <=
// list bottom), no empty page, every step reachable, Hebrew and English. The bottoms of the last row and of the list on every page are
// written to the log (the report quotes them).
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/layout-alarm-procedure-worst-2660.spec.ts --project=desktop
const SIZES = [{ w: 1366, h: 768 }, { w: 1440, h: 900 }, { w: 1024, h: 768 }, { w: 390, h: 844 }, { w: 390, h: 664 }, { w: 375, h: 667 }, { w: 360, h: 740 },
  { w: 412, h: 915 }];
const CASES: { name: string; steps: (lang: 'he' | 'en') => Step[]; note: string }[] = [
  { name: 'default', steps: () => STEPS(), note: '' },
  { name: 'worst', steps: (lang) => worstSteps(lang), note: LONG_NOTE },
];
/** The sweep: the procedure's own box pinned to these heights (px). Below the floor the handler's row, one one-line step and the pager
 *  do not fit together; the spec asserts every height from the floor up and logs the lowest height that passed. FLOOR is per project
 *  (the phone's coarse pointer makes every control 44 px), set from the measured sweep - never a guess. */
const SWEEP = Array.from({ length: 25 }, (_, i) => 60 + i * 15);
const FLOOR: Record<string, number> = { desktop: 120, mobile: 165, tablet: 120 }; // MEASURED-FLOOR (the sweeps of 13.12; tablet 14.12)

interface Box { top: number; bottom: number; left: number; right: number }
interface Measure {
  panel: Box; host: Box; list: Box; listInner: number; rows: { id: string; box: Box; t1Clamped: boolean }[]; pager: Box | null; foot: Box | null; close: Box | null;
  panelOver: number; listOver: number; mainTop: number; mainOver: number; viewport: { w: number; h: number }; range: string; density: string;
  /** the procedure note: px hidden by its clamp (-1: no note line shown), its "עוד" and its "i" button (density 2) */
  noteOver: number; noteMore: boolean; noteInfo: boolean;
}

async function measure(page: Page): Promise<Measure> {
  return page.evaluate(() => {
    const box = (e: Element | null | undefined): Box | null => {
      if (!e) return null;
      const r = e.getBoundingClientRect();
      return r.width || r.height ? { top: r.top, bottom: r.bottom, left: r.left, right: r.right } : null;
    };
    const app = document.querySelector('sw-app')!.shadowRoot!;
    const main = app.querySelector('main')!;
    const scr = app.querySelector('investigate-incidents')!.shadowRoot!;
    const panel = scr.querySelector<HTMLElement>('[data-incident-handling]')!;
    const host = scr.querySelector('incident-procedure')!;
    const proc = host.shadowRoot!;
    const list = proc.querySelector<HTMLElement>('.list')!;
    const rows = [...list.querySelectorAll<HTMLElement>('.it')].map((r) => {
      const t1 = r.querySelector<HTMLElement>('.t1')!;
      return { id: r.dataset.step ?? '', box: box(r)!, t1Clamped: t1.scrollHeight > t1.clientHeight + 1 };
    });
    const lb = list.getBoundingClientRect();
    return {
      panel: box(panel)!, host: box(host)!, list: box(list)!, listInner: lb.bottom - (parseFloat(getComputedStyle(list).paddingBottom) || 0), rows,
      density: list.dataset.density ?? '', pager: box(proc.querySelector('[data-checklist-pager]')), foot: box(scr.querySelector('[data-incident-handling] [data-incident-change-procedure]')),
      close: box(scr.querySelector('[data-incident-close]')), panelOver: panel.scrollHeight - panel.clientHeight, listOver: list.scrollHeight - list.clientHeight,
      mainTop: main.scrollTop, mainOver: main.scrollHeight - main.clientHeight, viewport: { w: innerWidth, h: innerHeight },
      range: proc.querySelector('[data-checklist-range]')?.getAttribute('data-checklist-range') ?? '',
      noteOver: (() => { const p = proc.querySelector<HTMLElement>('.pnote p'); return p ? p.scrollHeight - p.clientHeight : -1; })(),
      noteMore: !!proc.querySelector('[data-procedure-note-toggle]'), noteInfo: !!proc.querySelector('[data-procedure-note-open]'),
    };
  });
}

/** The rows of one page: inside the list, at least one, nothing hidden. */
function checkRows(m: Measure, label: string) {
  expect(m.listOver, `${label}: the list has nothing hidden`).toBeLessThanOrEqual(1);
  expect(m.rows.length, `${label}: no empty page`).toBeGreaterThan(0);
  for (const r of m.rows) {
    expect(r.box.bottom, `${label}: row ${r.id} ends inside the list`).toBeLessThanOrEqual(m.list.bottom + 0.5);
    expect(r.box.top, `${label}: row ${r.id} starts inside the list`).toBeGreaterThanOrEqual(m.list.top - 0.5);
  }
}

/** The row / list bottoms of one page for the log: "1-3 row 612.4 <= list 618.0". */
const bottoms = (m: Measure) => `${m.range || 'all'} row ${m.rows.at(-1)?.box.bottom.toFixed(1)} <= list ${m.list.bottom.toFixed(1)}`
  + (m.density !== '0' ? ` (density ${m.density})` : '');

async function open(page: Page, lang: 'he' | 'en', steps: Step[], note: string, w: number) {
  await install(page, { lang, steps, note });
  await page.goto('about:blank');
  await page.goto(url('/investigate/incidents/i1'));
  const scr = page.locator('sw-app investigate-incidents');
  const part = scr.locator('[data-part-btn="chain"]');
  await part.waitFor({ state: 'attached' });
  if (w < 1200) await part.click();
  await expect(scr.locator('[data-incident-checklist][data-measuring="false"]')).toBeVisible();
  // the fonts of the rows: a page shown with the fallback font is measured once more when they are in (the panel's FONT_HOLD_MS)
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await expect(scr.locator('[data-incident-checklist][data-measuring="false"]')).toBeVisible();
  return scr;
}

/** Walk every page from the first; returns the measures. */
async function walk(page: Page, n: number, label: string, each: (m: Measure, label: string) => void): Promise<Measure[]> {
  const scr = page.locator('sw-app investigate-incidents');
  const out: Measure[] = [];
  for (let i = 0; i < n; i += 1) {
    const m = await measure(page);
    each(m, `${label} page ${i + 1} (${m.range})`);
    out.push(m);
    if (!m.pager) break;
    const next = scr.locator('[data-checklist-next]');
    if ((await next.getAttribute('disabled')) !== null) break;
    await next.click();
    await expect(scr.locator('[data-incident-checklist][data-measuring="false"]')).toBeVisible();
  }
  return out;
}

function check(m: Measure, label: string, n = 8, note = false) {
  // 2640r1: never note text hidden without a way to it - clamped means "עוד"; at density 2 the note is behind the pager's "i"
  if (m.noteOver > 1) expect(m.noteMore, `${label}: the clamped note offers "עוד"`).toBe(true);
  if (note && m.noteOver < 0) expect(m.noteInfo, `${label}: the note behind the pager's "i"`).toBe(true);
  expect(m.mainTop, `${label}: the page never scrolls`).toBe(0);
  expect(m.mainOver, `${label}: main has nothing to scroll`).toBeLessThanOrEqual(1);
  expect(m.panelOver, `${label}: the panel has nothing hidden`).toBeLessThanOrEqual(1);
  checkRows(m, label);
  for (const r of m.rows) expect(r.box.right - r.box.left, `${label}: row ${r.id} has its width`).toBeGreaterThan(200);
  expect(m.list.bottom, `${label}: the list inside the panel`).toBeLessThanOrEqual(m.panel.bottom + 0.5);
  if (m.pager) expect(m.pager.bottom, `${label}: the pager inside the panel`).toBeLessThanOrEqual(m.panel.bottom + 0.5);
  else expect(m.rows.length, `${label}: no pager only when all ${n} rows are shown`).toBe(n);
  // the note / change-procedure buttons: in the footer, or (a phone) as icons in the panel's head
  expect(m.foot, `${label}: the change-procedure button is shown`).not.toBeNull();
  expect(m.foot!.bottom, `${label}: the change-procedure button inside the panel`).toBeLessThanOrEqual(m.panel.bottom + 0.5);
  expect(m.panel.bottom, `${label}: the panel inside the window`).toBeLessThanOrEqual(m.viewport.h + 0.5);
  expect(m.close, `${label}: the close button is shown`).not.toBeNull();
  expect(m.close!.bottom, `${label}: the close button inside the window`).toBeLessThanOrEqual(m.viewport.h + 0.5);
  expect(m.close!.top, `${label}: the close button inside the window`).toBeGreaterThanOrEqual(-0.5);
}

test.describe('alarm procedure: the checklist is paged, never clipped', () => {
  for (const c of CASES) {
    for (const lang of ['he', 'en'] as const) {
      for (const s of SIZES) {
        test(`${c.name} ${lang} ${s.w}x${s.h}`, async ({ page }) => {
          await page.setViewportSize({ width: s.w, height: s.h });
          const steps = c.steps(lang);
          const ids = steps.map((x) => x.id).sort();
          const scr = await open(page, lang, steps, c.note, s.w);
          expect(await remeasures(page), 'the checklist settles: no measure triggers another').toBe(0);
          const label = `${c.name} ${lang} ${s.w}x${s.h}`;
          const pages = await walk(page, steps.length, label, (m, l) => check(m, l, steps.length, !!c.note));
          const seen = new Set(pages.flatMap((m) => m.rows.map((r) => r.id)));
          const ranges = pages.map((m) => m.range).filter(Boolean);
          console.log(`[alarm-procedure layout] ${label}: ${pages.map(bottoms).join(' | ')}`);
          expect([...seen].sort(), `every step reachable (${ranges.join(', ')})`).toEqual(ids);
          if (ranges[0]) {
            expect(ranges[0].startsWith('1-'), 'the first page starts at step 1').toBe(true);
            expect(ranges.at(-1)?.endsWith(`-${steps.length}/${steps.length}`), 'the last page ends at the last step').toBe(true);
            // back to the first page: the same rows again
            for (let i = 1; i < ranges.length; i += 1) await scr.locator('[data-checklist-prev]').click();
            await expect(scr.locator('[data-incident-checklist][data-measuring="false"]')).toBeVisible();
            expect((await measure(page)).range).toBe(ranges[0]);
          }
        });
      }
    }
  }
});

// TEXTS-FLAKES-2660: the cause of the single failure of "default en 360x740" above (one measure after the checklist had settled). On a phone the
// procedure is drawn behind its tab first: not laid out, so never measured - and it said `data-measuring="false"` all the same. The tab
// showed the list with that mark, and the measure came with the next frame: under load the frame came late, after `open` had read "settled".
test('a checklist shown for the first time is not settled before it was measured', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await install(page, { lang: 'en', steps: STEPS(), note: '' });
  await page.goto('about:blank');
  await page.goto(url('/investigate/incidents/i1'));
  const scr = page.locator('sw-app investigate-incidents');
  await scr.locator('[data-part-btn="chain"]').waitFor({ state: 'attached' });
  await scr.locator('[data-incident-checklist]').waitFor({ state: 'attached' });
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const shown = await page.evaluate(async () => {
    const el = document.querySelector('sw-app')!.shadowRoot!.querySelector('investigate-incidents') as HTMLElement & { updateComplete: Promise<unknown> };
    const list = () => el.shadowRoot!.querySelector('incident-procedure')!.shadowRoot!.querySelector<HTMLElement>('[data-incident-checklist]')!;
    const before = list().getBoundingClientRect().height;
    el.shadowRoot!.querySelector<HTMLElement>('[data-part-btn="chain"]')!.click();
    await el.updateComplete; // the tab is drawn, no frame has passed yet
    // lint-wait: ok - read before any frame on purpose: what the tab shows first
    return { before, after: list().getBoundingClientRect().height, measuring: list().dataset.measuring };
  });
  expect(shown.before, 'behind the tab the list has no size').toBe(0);
  expect(shown.after, 'the tab shows the list').toBeGreaterThan(0);
  expect(shown.measuring, 'shown, not measured yet').toBe('true');
  await expect(scr.locator('[data-incident-checklist][data-measuring="false"]')).toBeVisible();
  expect(await remeasures(page), 'settled once it was measured').toBe(0);
});

/** What every painted frame showed of the checklist (read after the paint, from a message posted in the frame); equal frames once. */
async function recordFrames(page: Page) {
  await page.addInitScript(() => {
    const log: { rows: number; cut: number; measuring: boolean; range: string; fonts: string }[] = [];
    (window as unknown as { frames: typeof log }).frames = log;
    let last = '';
    const ch = new MessageChannel();
    ch.port1.onmessage = () => {
      const scr = document.querySelector('sw-app')?.shadowRoot?.querySelector('investigate-incidents')?.shadowRoot;
      const proc = scr?.querySelector('incident-procedure')?.shadowRoot;
      const list = proc?.querySelector<HTMLElement>('.list');
      const box = list?.getBoundingClientRect();
      if (list && box?.height && getComputedStyle(list).visibility === 'visible') {
        const rows = [...list.querySelectorAll<HTMLElement>('.it')];
        const f = { rows: rows.length, cut: Math.max(0, Math.round((rows.at(-1)?.getBoundingClientRect().bottom ?? 0) - box.bottom)), measuring: list.dataset.measuring === 'true',
          range: proc!.querySelector('[data-checklist-range]')?.getAttribute('data-checklist-range') ?? '', fonts: document.fonts.status };
        if (JSON.stringify(f) !== last) log.push(f);
        last = JSON.stringify(f);
      }
      requestAnimationFrame(() => ch.port2.postMessage(0));
    };
    requestAnimationFrame(() => ch.port2.postMessage(0));
  });
}

// TEXTS-FLAKES-2660: while a font of the rows was still on its way, the panel showed all 8 rows with the last ones cut and "1-8/8", and then jumped
// to the right page. The fonts are held back here until the panel has shown its first page without them: that page must be a measured one.
for (const s of [{ w: 360, h: 740 }, { w: 412, h: 915 }, { w: 1366, h: 768 }]) {
  test(`fonts that come late: no cut row is ever shown, and the panel does not stay empty ${s.w}x${s.h}`, async ({ page }) => {
    await page.setViewportSize({ width: s.w, height: s.h });
    await install(page, { lang: 'en', steps: worstSteps('en'), note: LONG_NOTE });
    let release = () => {};
    const held = new Promise<void>((r) => { release = r; });
    await page.route(/\.woff2(\?|$)/, async (r) => { await held; await r.continue(); });
    await recordFrames(page);
    await page.goto('about:blank');
    await page.goto(url('/investigate/incidents/i1'));
    const scr = page.locator('sw-app investigate-incidents');
    await scr.locator('[data-part-btn="chain"]').waitFor({ state: 'attached' });
    if (s.w < 1200) await scr.locator('[data-part-btn="chain"]').click();
    const settled = scr.locator('[data-incident-checklist][data-measuring="false"]');
    await expect(settled).toBeVisible(); // a font that never comes does not leave the panel empty
    expect(await page.evaluate(() => document.fonts.status), 'the first page is shown without the fonts').toBe('loading');
    checkRows(await measure(page), 'without the fonts');
    release();
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    await expect(settled).toBeVisible();
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    checkRows(await measure(page), 'with the fonts');
    const frames = await page.evaluate(() => (window as unknown as { frames: { rows: number; cut: number; measuring: boolean }[] }).frames);
    console.log(`[alarm-procedure fonts] ${s.w}x${s.h}: ${JSON.stringify(frames)}`);
    expect(frames.length, 'frames with the list were recorded').toBeGreaterThan(0);
    expect(frames.filter((f) => f.cut > 0 || f.measuring), 'painted frames with a cut row or before the measure').toEqual([]);
    expect(await remeasures(page), 'settled with the fonts in').toBe(0);
  });
}

test.describe('alarm procedure: a sweep of the panel height never cuts a row', () => {
  for (const c of CASES) {
    for (const lang of ['he', 'en'] as const) {
      test(`sweep ${c.name} ${lang}`, async ({ page }) => {
        test.setTimeout(300_000);
        const vw = test.info().project.name === 'desktop' ? { width: 1440, height: 900 } : null;
        if (vw) await page.setViewportSize(vw);
        const width = page.viewportSize()?.width ?? 1440;
        const steps = c.steps(lang);
        const ids = steps.map((x) => x.id).sort();
        const scr = await open(page, lang, steps, c.note, width);
        const host = scr.locator('incident-procedure');
        const log: string[] = [];
        const failed: { h: number; fails: string[] }[] = [];
        let lowest = 0;
        for (const h of SWEEP) {
          await host.evaluate((el, px) => { (el as HTMLElement).style.flex = `0 0 ${px}px`; (el as HTMLElement).style.blockSize = `${px}px`; }, h);
          // back to the first page (a pinned height measures again from where it is)
          for (let i = 0; i < steps.length && (await scr.locator('[data-checklist-prev]:not([disabled])').count()); i += 1) {
            await scr.locator('[data-checklist-prev]').click();
            await expect(scr.locator('[data-incident-checklist][data-measuring="false"]')).toBeVisible();
          }
          await expect(scr.locator('[data-incident-checklist][data-measuring="false"]')).toBeVisible();
          await page.waitForTimeout(50); // the observers' round after the pinned size
          await expect(scr.locator('[data-incident-checklist][data-measuring="false"]')).toBeVisible();
          const label = `sweep ${c.name} ${lang} ${width}px host ${h}px`;
          const fails: string[] = [];
          const pages = await walk(page, steps.length, label, (m, l) => {
            if (!m.rows.length) fails.push(`${l}: empty page`);
            for (const r of m.rows) if (r.box.bottom > m.list.bottom + 0.5) fails.push(`${l}: row ${r.id} cut ${(r.box.bottom - m.list.bottom).toFixed(1)} px`);
            if (m.listOver > 1) fails.push(`${l}: list hides ${m.listOver} px`);
            if (m.list.bottom > m.host.bottom + 0.5) fails.push(`${l}: list below the box`);
            if (m.pager && m.pager.bottom > m.host.bottom + 0.5) fails.push(`${l}: pager below the box`);
          });
          const seen = new Set(pages.flatMap((m) => m.rows.map((r) => r.id)));
          if ([...seen].sort().join() !== ids.join()) fails.push(`${label}: reached ${[...seen].sort().join(',')}`);
          log.push(`${h}:${fails.length ? 'FAIL' : `${pages.length}p/d${pages[0]?.density}`}`);
          if (fails.length) failed.push({ h, fails });
          if (!fails.length && !lowest) lowest = h;
          if (fails.length) lowest = 0;
        }
        // the whole sweep is logged first (the floor is set from it), then every height from FLOOR up must have passed
        console.log(`[alarm-procedure sweep] ${c.name} ${lang} ${width}px: lowest passing height ${lowest} px; ${log.join(' ')}`);
        for (const f of failed) console.log(`[alarm-procedure sweep] ${c.name} ${lang} ${width}px ${f.h}px: ${f.fails.slice(0, 3).join(' / ')}`);
        const floor = FLOOR[test.info().project.name] ?? FLOOR.mobile;
        expect(failed.filter((f) => f.h >= floor), `sweep ${c.name} ${lang}: every height from ${floor} px up`).toEqual([]);
      });
    }
  }
});
