import { test, expect, type Page } from '@playwright/test';
import { url } from './generator-mocks';
import { LONG_NOTE, install, remeasures, worstSteps } from './alarm-procedure-mocks';

// ALARM-PROCEDURE-2660 review H1 (lead 13.12): the worst case of the incident page's checklist - 8 steps (the server's limit), every text
// near its 120 characters, long contact names, the procedure note near its 300 characters - in Hebrew (RTL) and in English, at 1366x768,
// 1440x900, the tablet (1024x768) and the phone (390x844). Measured on the handling PANEL itself: no row is clipped (every row shown ends
// inside the list, the list inside the panel), nothing scrolls, the pager says "צעדים 1-n מתוך 8", every step is reachable by paging, and
// the footer (note / change procedure) and the close button stay on screen. Fake data only (the shared mock of the evidence spec).
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/layout-alarm-procedure-worst-2660.spec.ts --project=desktop
const SIZES = [{ w: 1366, h: 768 }, { w: 1440, h: 900 }, { w: 1024, h: 768 }, { w: 390, h: 844 }];

interface Box { top: number; bottom: number; left: number; right: number }
interface Measure {
  panel: Box; list: Box; rows: { id: string; box: Box; t1Clamped: boolean }[]; pager: Box | null; foot: Box | null; close: Box | null;
  panelOver: number; listOver: number; mainTop: number; mainOver: number; viewport: { w: number; h: number }; range: string;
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
    const proc = scr.querySelector('incident-procedure')!.shadowRoot!;
    const list = proc.querySelector<HTMLElement>('.list')!;
    const rows = [...list.querySelectorAll<HTMLElement>('.it')].map((r) => {
      const t1 = r.querySelector<HTMLElement>('.t1')!;
      return { id: r.dataset.step ?? '', box: box(r)!, t1Clamped: t1.scrollHeight > t1.clientHeight + 1 };
    });
    return {
      panel: box(panel)!, list: box(list)!, rows, pager: box(proc.querySelector('[data-checklist-pager]')), foot: box(scr.querySelector('[data-incident-handling] .chainfoot')),
      close: box(scr.querySelector('[data-incident-close]')), panelOver: panel.scrollHeight - panel.clientHeight, listOver: list.scrollHeight - list.clientHeight,
      mainTop: main.scrollTop, mainOver: main.scrollHeight - main.clientHeight, viewport: { w: innerWidth, h: innerHeight },
      range: proc.querySelector('[data-checklist-range]')?.getAttribute('data-checklist-range') ?? '',
    };
  });
}

function check(m: Measure, label: string) {
  expect(m.mainTop, `${label}: the page never scrolls`).toBe(0);
  expect(m.mainOver, `${label}: main has nothing to scroll`).toBeLessThanOrEqual(1);
  expect(m.panelOver, `${label}: the panel has nothing hidden`).toBeLessThanOrEqual(1);
  expect(m.listOver, `${label}: the list has nothing hidden`).toBeLessThanOrEqual(1);
  expect(m.rows.length, `${label}: at least one row a page`).toBeGreaterThan(0);
  for (const r of m.rows) {
    expect(r.box.bottom, `${label}: row ${r.id} ends inside the list`).toBeLessThanOrEqual(m.list.bottom + 0.5);
    expect(r.box.top, `${label}: row ${r.id} starts inside the list`).toBeGreaterThanOrEqual(m.list.top - 0.5);
    expect(r.box.right - r.box.left, `${label}: row ${r.id} has its width`).toBeGreaterThan(200);
  }
  expect(m.list.bottom, `${label}: the list inside the panel`).toBeLessThanOrEqual(m.panel.bottom + 0.5);
  if (m.pager) expect(m.pager.bottom, `${label}: the pager inside the panel`).toBeLessThanOrEqual(m.panel.bottom + 0.5);
  else expect(m.rows.length, `${label}: no pager only when all 8 rows are shown`).toBe(8);
  expect(m.foot, `${label}: the footer is shown`).not.toBeNull();
  expect(m.foot!.bottom, `${label}: the footer inside the panel`).toBeLessThanOrEqual(m.panel.bottom + 0.5);
  expect(m.panel.bottom, `${label}: the panel inside the window`).toBeLessThanOrEqual(m.viewport.h + 0.5);
  expect(m.close, `${label}: the close button is shown`).not.toBeNull();
  expect(m.close!.bottom, `${label}: the close button inside the window`).toBeLessThanOrEqual(m.viewport.h + 0.5);
  expect(m.close!.top, `${label}: the close button inside the window`).toBeGreaterThanOrEqual(-0.5);
}

test.describe('alarm procedure: the worst-case checklist is paged, never clipped', () => {
  for (const lang of ['he', 'en'] as const) {
    for (const s of SIZES) {
      test(`${lang} ${s.w}x${s.h}`, async ({ page }) => {
        await page.setViewportSize({ width: s.w, height: s.h });
        await install(page, { lang, steps: worstSteps(lang), note: LONG_NOTE });
        await page.goto('about:blank');
        await page.goto(url('/investigate/incidents/i1'));
        const scr = page.locator('sw-app investigate-incidents');
        const part = scr.locator('[data-part-btn="chain"]');
        await part.waitFor({ state: 'attached' });
        if (s.w < 1200) await part.click();
        await expect(scr.locator('[data-incident-checklist][data-measuring="false"]')).toBeVisible();
        expect(await remeasures(page), 'the checklist settles: no measure triggers another').toBe(0);
        const seen = new Set<string>();
        const ranges: string[] = [];
        for (let i = 0; i < 8; i += 1) {
          const m = await measure(page);
          check(m, `${lang} ${s.w}x${s.h} page ${i + 1} (${m.range})`);
          ranges.push(m.range);
          for (const r of m.rows) seen.add(r.id);
          if (!m.pager) break;
          const next = scr.locator('[data-checklist-next]');
          if ((await next.getAttribute('disabled')) !== null) break;
          await next.click();
          await expect(scr.locator('[data-incident-checklist][data-measuring="false"]')).toBeVisible();
        }
        console.log(`[alarm-procedure worst case] ${lang} ${s.w}x${s.h}: ${ranges[0] ? ranges.join(' | ') : 'all 8 on one page'}`);
        expect([...seen].sort(), `every step reachable (${ranges.join(', ')})`).toEqual(['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8']);
        if (ranges[0]) {
          expect(ranges[0].startsWith('1-'), 'the first page starts at step 1').toBe(true);
          expect(ranges.at(-1)?.endsWith('-8/8'), 'the last page ends at step 8').toBe(true);
          // back to the first page: the same rows again
          for (let i = 1; i < ranges.length; i += 1) await scr.locator('[data-checklist-prev]').click();
          await expect(scr.locator('[data-incident-checklist][data-measuring="false"]')).toBeVisible();
          expect((await measure(page)).range).toBe(ranges[0]);
        }
      });
    }
  }
});
