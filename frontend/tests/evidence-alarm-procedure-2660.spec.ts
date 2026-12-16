import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { url } from './generator-mocks';
import { LONG_NOTE, install, remeasures, worstSteps } from './alarm-procedure-mocks';

// ALARM-PROCEDURE-2660 evidence: the REAL build against the wire contract of routers/incident_procedures.py and the close rules of
// routers/incidents.py (fake data only, no backend). The generator mock layer serves the session (me = u1 "דנה"); the incident and the
// procedure routes are layered on top. Ready / loading / empty / error / closed, desktop and phone, Hebrew (RTL) and English.
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/evidence-alarm-procedure-2660.spec.ts --project=desktop --project=mobile
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../docs/evidence/alarm-procedure-2660');
const shot = (page: Page, name: string) => page.screenshot({ path: path.join(OUT, `${name}-${test.info().project.name}.png`) });

/** px of the procedure note hidden by its 2-line clamp (0: the whole note shows; -1: no note line). */
async function noteHidden(page: Page): Promise<number> {
  return page.evaluate(() => {
    const proc = document.querySelector('sw-app')?.shadowRoot?.querySelector('investigate-incidents')?.shadowRoot?.querySelector('incident-procedure')?.shadowRoot;
    const p = proc?.querySelector<HTMLElement>('.pnote p');
    return p ? p.scrollHeight - p.clientHeight : -1;
  });
}

/** Below 1200 px one part of the board is on screen at a time: the handling part (waits for the board first). */
async function handlingPart(page: Page) {
  const btn = page.locator('sw-app investigate-incidents [data-part-btn="chain"]');
  await btn.waitFor({ state: 'attached' });
  if ((page.viewportSize()?.width ?? 1440) < 1200) await btn.click();
}

test.describe('alarm procedure evidence', () => {
  test.beforeAll(() => fs.mkdirSync(OUT, { recursive: true }));

  test('ready: the checklist first, who and when on a ticked step, the handler, the call step dials', async ({ page }) => {
    const w = await install(page);
    await page.goto('about:blank');
    await page.goto(url('/investigate/incidents/i1'));
    const scr = page.locator('sw-app investigate-incidents');
    await handlingPart(page);
    const list = scr.locator('[data-incident-checklist="builtin:intrusion"]');
    await expect(list).toBeVisible();
    await expect(scr.locator('[data-incident-handling="proc"] h2')).toHaveText('פריצה');
    await expect(scr.locator('[data-incident-required-left="2"]')).toBeVisible();
    await expect(list.locator('[data-step="look"]')).toHaveAttribute('data-done', '');
    await expect(list.locator('[data-step="look"] .t2')).toContainText('דנה');
    await expect(list.locator('[data-step="police"] a[data-call="police"]')).toHaveAttribute('href', 'tel:100');
    await expect(scr.locator('[data-incident-assignee="u1"]')).toContainText('דנה');
    await shot(page, 'ready');
    // tick a required step: the server records who and when
    await list.locator('[data-step="send"] sw-checkbox').click();
    await expect(list.locator('[data-step="send"]')).toHaveAttribute('data-done', '');
    expect(w.calls.some((c) => c.startsWith('POST incidents/i1/procedure/steps/send {"done":true}'))).toBe(true);
    await expect(scr.locator('[data-incident-required-left="1"]')).toBeVisible();
    expect(await remeasures(page), 'after a tick the checklist measures once and settles').toBe(0);
    // the chain view behind the switch
    await scr.locator('[data-incident-view] [data-view="chain"]').click();
    await expect(scr.locator('[data-incident-chain] [data-step="step_done"]').first()).toBeVisible();
    await expect(scr.locator('[data-incident-chain] [data-step="assigned"]')).toContainText('שויך לדנה');
    await shot(page, 'chain-view');
  });

  test('hand over: the eligible people, then back to me', async ({ page }) => {
    const w = await install(page);
    await page.goto('about:blank');
    await page.goto(url('/investigate/incidents/i1'));
    const scr = page.locator('sw-app investigate-incidents');
    await handlingPart(page);
    await scr.locator('[data-assign-other]').click();
    const sheet = scr.locator('[data-incident-assign-sheet]');
    await expect(sheet.locator('[data-assign-option="u2"]')).toBeVisible({ timeout: 15_000 }); // the people are fetched when the sheet opens
    await expect(sheet.locator('[data-assign-option="u1"]')).toHaveAttribute('aria-pressed', 'true');
    await shot(page, 'assign-sheet');
    await sheet.locator('[data-assign-option="u2"]').click();
    await expect(scr.locator('[data-incident-assignee="u2"]')).toContainText('יוסי');
    await scr.locator('[data-assign-me]').click();
    await expect(scr.locator('[data-incident-assignee="u1"]')).toBeVisible();
    expect(w.calls.filter((c) => c.startsWith('POST incidents/i1/assign'))).toEqual(['POST incidents/i1/assign {"user_id":"u2"}', 'POST incidents/i1/assign {"user_id":"u1"}']);
  });

  test('close: a class and a reason are required; open required steps ask why', async ({ page }) => {
    const w = await install(page);
    await page.goto('about:blank');
    await page.goto(url('/investigate/incidents/i1'));
    const scr = page.locator('sw-app investigate-incidents');
    await scr.locator('[data-incident-close]').click();
    const sheet = scr.locator('[data-incident-close-sheet]');
    const confirm = sheet.locator('[data-incident-close-confirm]');
    await expect(sheet.locator('[data-incident-classification-pick]')).toBeVisible();
    await expect(confirm).toHaveAttribute('disabled', '');
    await sheet.locator('[data-cls="false_alarm"]').click();
    await sheet.locator('[data-incident-close-note]').fill('הרוח הזיזה את השער');
    await expect(sheet.locator('[data-incident-override]')).toContainText('2');
    await expect(confirm).toHaveAttribute('disabled', '');
    await shot(page, 'close-sheet');
    await sheet.locator('[data-incident-override-text]').fill('השומר בדק בטלפון: אין פריצה');
    await expect(confirm).not.toHaveAttribute('disabled', '');
    await confirm.click();
    await expect(scr.locator('[data-incident-status]')).toContainText('נסגר');
    const sent = w.calls.find((c) => c.startsWith('POST incidents/i1/close'));
    expect(sent).toContain('"classification":"false_alarm"');
    expect(sent).toContain('"override_reason":"השומר בדק בטלפון: אין פריצה"');
    await handlingPart(page);
    await expect(scr.locator('[data-incident-classification="false_alarm"]')).toContainText('אזעקת שווא');
    await expect(scr.locator('[data-incident-checklist] sw-checkbox').first()).toHaveAttribute('disabled', '');
    await shot(page, 'closed');
  });

  test('empty: an incident without a procedure offers to choose one', async ({ page }) => {
    await install(page, { procedureNone: true });
    await page.goto('about:blank');
    await page.goto(url('/investigate/incidents/i1'));
    const scr = page.locator('sw-app investigate-incidents');
    await handlingPart(page);
    await expect(scr.locator('[data-incident-no-procedure]')).toBeVisible();
    await shot(page, 'empty');
    await scr.locator('[data-incident-change-procedure]').click();
    const sheet = scr.locator('[data-incident-procedure-sheet]');
    await expect(sheet.locator('[data-procedure-option="p-night"]')).toBeVisible({ timeout: 15_000 }); // the list is fetched when the sheet opens
    await shot(page, 'change-sheet');
  });

  test('loading and error', async ({ page }) => {
    await install(page, { detailMode: 'slow' });
    await page.goto('about:blank');
    await page.goto(url('/investigate/incidents/i1'));
    await expect(page.locator('sw-app investigate-incidents [data-incidents-loading]')).toBeVisible();
    await shot(page, 'loading');
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await install(page, { detailMode: 'error' });
    await page.goto('about:blank');
    await page.goto(url('/investigate/incidents/i1'));
    await expect(page.locator('sw-app investigate-incidents [data-incidents-error]')).toBeVisible();
    await shot(page, 'error');
  });

  test('settings: the switch, this station, and the procedures list with its editor', async ({ page }) => {
    await install(page);
    await page.goto('about:blank');
    await page.goto(url('/system/security/incidents'));
    const form = page.locator('sw-app incident-settings-form');
    await expect(form.locator('[data-setting="incident.procedures.enabled"]')).toBeVisible();
    await expect(form.locator('[data-station-auto-open]')).toBeVisible();
    // TENANTS-ANSWERS-B-2690 Q31: the statistics' "needs a look" thresholds, with the owner's defaults (3 and half)
    await expect(form.locator('[data-setting="incident.stats.look_min"]')).toHaveValue('3');
    await expect(form.locator('[data-setting="incident.stats.look_share"]')).toHaveValue('50');
    const ed = page.locator('sw-app incident-procedures-editor');
    await expect(ed.locator('[data-procedure-row="builtin:intrusion"]')).toBeVisible();
    await expect(ed.locator('[data-procedure-row="p-night"]')).toBeVisible();
    await ed.locator('[data-procedure-row="builtin:intrusion"]').scrollIntoViewIfNeeded();
    await shot(page, 'settings');
    await ed.locator('[data-procedure-edit="builtin:fire"]').click();
    await expect(ed.locator('[data-procedure-sheet] [data-step-contact-phone]').first()).toHaveValue('102');
    await shot(page, 'editor');
  });

  // ---------------------------------------------------------------- review 13.12: H1 (paged, never clipped), M3, M6, M7, L2, L5

  test('worst case: 8 long steps, paged ("steps 1-n of 8") where they do not fit, every step reachable, the footer kept', async ({ page }) => {
    await install(page, { steps: worstSteps('he'), note: LONG_NOTE });
    await page.goto('about:blank');
    await page.goto(url('/investigate/incidents/i1'));
    const scr = page.locator('sw-app investigate-incidents');
    await handlingPart(page);
    const list = scr.locator('[data-incident-checklist][data-measuring="false"]');
    await expect(list).toBeVisible();
    await expect(scr.locator('[data-incident-procedure-note]')).toBeVisible();
    // the note is clamped to 2 lines and "עוד" shows the rest. 2640r1: the note of 231 characters fitted 2 lines on the tablet's
    // one-part board (809 px wide), so no "עוד" was right there; the worst case is now the server's maximum, 300 characters
    expect(await noteHidden(page), 'the 300-character note is longer than its 2 lines').toBeGreaterThan(1);
    await expect(scr.locator('[data-procedure-note-toggle]')).toBeVisible();
    expect(await remeasures(page), 'the checklist settles').toBe(0);
    const pager = scr.locator('[data-checklist-pager]');
    // the phone pages them; a 1440x900 desktop has room for all 8 compact rows (the layout spec measures every size)
    if (await pager.count()) await expect(pager).toContainText('מתוך 8');
    else await expect(list.locator('[data-step]')).toHaveCount(8);
    await expect(scr.locator('[data-incident-note]')).toBeVisible(); // the footer stays
    await shot(page, 'paged');
    const seen = new Set<string>();
    let names = 0;
    for (let i = 0; i < 8; i += 1) {
      for (const id of await list.locator('[data-step]').evaluateAll((els) => els.map((e) => e.getAttribute('data-step') ?? ''))) seen.add(id);
      names += await list.locator('[data-call-name]').count(); // review L5: who is called, beside the number
      const next = scr.locator('[data-checklist-next]');
      if (!(await next.count()) || (await next.getAttribute('disabled')) !== null) break;
      await next.click();
      await expect(scr.locator('[data-incident-checklist][data-measuring="false"]')).toBeVisible();
    }
    expect([...seen].sort()).toEqual(['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8']);
    expect(names).toBeGreaterThan(0);
    await shot(page, 'paged-last');
    // the full text of a step on a tap
    if (await scr.locator('[data-checklist-prev]').count()) await scr.locator('[data-checklist-prev]').click();
    const first = scr.locator('[data-incident-checklist][data-measuring="false"] [data-step-open]').first();
    await first.click();
    const sheet = scr.locator('[data-incident-step-sheet]');
    await expect(sheet.locator('[data-step-full]')).toBeVisible();
    await shot(page, 'step-sheet');
  });

  test('note: the operator note above the steps opens in full on "עוד" (in a sheet: the list keeps its pages)', async ({ page }) => {
    await install(page, { note: LONG_NOTE });
    await page.goto('about:blank');
    await page.goto(url('/investigate/incidents/i1'));
    const scr = page.locator('sw-app investigate-incidents');
    await handlingPart(page);
    const note = scr.locator('[data-incident-procedure-note]');
    await expect(note).toBeVisible();
    await expect(scr.locator('[data-incident-checklist][data-measuring="false"]')).toBeVisible();
    expect(await noteHidden(page), 'the 300-character note is longer than its 2 lines').toBeGreaterThan(1);
    await scr.locator('[data-procedure-note-toggle]').click();
    const sheet = scr.locator('[data-procedure-note-sheet]');
    await expect(sheet.locator('[data-procedure-note-full]')).toContainText('שלוש פעמים');
    await shot(page, 'note-open');
    await sheet.getByRole('button', { name: 'חזרה' }).click();
    await expect(sheet.locator('[data-procedure-note-full]')).toHaveCount(0);
    await expect(scr.locator('[data-incident-checklist][data-measuring="false"]')).toBeVisible();
  });

  // ---------------------------------------------------------------- re-review 13.12: RH1 (density), RL10, RM3

  test('a panel too low for one full row: one-line steps that open their sheet, never a cut row or an empty page (RH1)', async ({ page }) => {
    await install(page, { steps: worstSteps('he'), note: LONG_NOTE });
    await page.goto('about:blank');
    await page.goto(url('/investigate/incidents/i1'));
    const scr = page.locator('sw-app investigate-incidents');
    await handlingPart(page);
    await expect(scr.locator('[data-incident-checklist][data-measuring="false"]')).toBeVisible();
    // the procedure's box lowered step by step until a full row no longer fits (the height differs per project: the phone's touch sizes)
    const list = scr.locator('[data-incident-checklist][data-measuring="false"]');
    let pinned = 0;
    for (let h = 300; h >= 100 && !pinned; h -= 10) {
      await scr.locator('incident-procedure').evaluate((el, px) => { (el as HTMLElement).style.flex = `0 0 ${px}px`; (el as HTMLElement).style.blockSize = `${px}px`; }, h);
      await page.waitForTimeout(50);
      await expect(list).toBeVisible();
      if ((await list.getAttribute('data-density')) !== '0') pinned = h;
    }
    expect(pinned, 'a height where the panel steps down').toBeGreaterThan(0);
    await expect(list.locator('[data-step]')).toHaveCount(1);
    const fits = await list.evaluate((l) => {
      const row = l.querySelector('.it')!.getBoundingClientRect();
      return row.bottom <= l.getBoundingClientRect().bottom + 0.5;
    });
    expect(fits, 'the one-line row ends inside the list').toBe(true);
    await shot(page, 'compact');
    await list.locator('[data-step-open]').first().click();
    await expect(scr.locator('[data-incident-step-sheet] [data-step-full]')).toBeVisible();
  });

  test('a required step a colleague unticked meanwhile: the change sheet asks for the reason on the refusal (RL10)', async ({ page }) => {
    const w = await install(page);
    for (const st of w.steps) Object.assign(st, { done: true, done_at: new Date().toISOString(), done_by: 'דנה' });
    await page.goto('about:blank');
    await page.goto(url('/investigate/incidents/i1'));
    const scr = page.locator('sw-app investigate-incidents');
    await handlingPart(page);
    await expect(scr.locator('[data-incident-checklist][data-measuring="false"]')).toBeVisible();
    Object.assign(w.steps[1], { done: false, done_at: null, done_by: null }); // a colleague unticked it; this page has not polled yet
    await scr.locator('[data-incident-change-procedure]').click();
    const sheet = scr.locator('[data-incident-procedure-sheet]');
    await expect(sheet.locator('[data-procedure-option="builtin:fire"]')).toBeVisible({ timeout: 15_000 });
    await expect(sheet.locator('[data-procedure-reason-box]')).toHaveCount(0);
    await sheet.locator('[data-procedure-option="builtin:fire"]').click();
    await sheet.locator('[data-procedure-change]').click();
    await expect(sheet.locator('[data-procedure-reason-box]')).toContainText('צעד חובה אחד לא סומן');
    await expect(sheet.locator('[data-procedure-change]')).toHaveAttribute('disabled', '');
    await sheet.locator('[data-procedure-reason]').fill('התברר שזו שריפה');
    await sheet.locator('[data-procedure-change]').click();
    await expect(sheet).not.toHaveAttribute('open', '');
    expect(w.reason).toBe('התברר שזו שריפה');
  });

  test('station jump held back while busy: the pill reads "אירוע חדש · מעבר", and the jump goes once the field is left (RM3)', async ({ page }) => {
    await page.clock.install();
    await install(page);
    let open: string[] = [];
    await page.route('**/api/v1/incidents/summary', (route) => route.fulfill({ status: 200, contentType: 'application/json',
      body: JSON.stringify({ enabled: true, open: open.length, latest_id: open[0] ?? null, latest_title: 'פריצה', open_ids: open, red_dot: 'active' }) }));
    await page.addInitScript(() => { try { localStorage.setItem('sw.incidents.station.autoOpen', '1'); } catch { /* about:blank */ } });
    await page.goto('about:blank');
    await page.goto(url('/investigate/incidents'));
    await expect(page.locator('sw-app investigate-incidents')).toBeAttached();
    await page.clock.runFor(1_000);
    // the operator is typing (a field of this station has the focus)
    await page.evaluate(() => { // a field of this station has the focus (fixed in a corner: the page itself must not move)
      const i = document.createElement('input');
      i.id = 'rr-busy';
      i.setAttribute('style', 'position:fixed;inset-block-end:8px;inset-inline-start:8px;inline-size:140px;z-index:9999');
      document.body.append(i);
      i.focus({ preventScroll: true });
    });
    open = ['i1'];
    await page.clock.runFor(16_000); // the next summary read
    const pill = page.locator('sw-app [data-incident-pill][data-incident-jump="i1"]');
    await expect(pill).toBeVisible();
    await expect(pill).toContainText('אירוע חדש · מעבר');
    await expect(pill).toHaveAccessibleName('אירוע חדש · מעבר');
    // the corner's own keys (.float button, 28 / 44 px wide) must not shape the pill: its text sits inside it; below 1200 px it keeps
    // the dot only (ALARM-FOLLOWUPS-2641: the text covered the end of the tab strip at 1024 px)
    const fit = await pill.evaluate((b) => {
      const r = b.getBoundingClientRect();
      const s = b.querySelector('span')!.getBoundingClientRect();
      // (not scrollWidth: the corner keys' 44 px hit ring, ::after at -8 px, is meant to reach past the drawing)
      return { shown: s.width > 0, inside: s.width === 0 || (s.left >= r.left - 0.5 && s.right <= r.right + 0.5) };
    });
    expect(fit.inside, 'the pill text ends inside the pill').toBe(true);
    expect(fit.shown, 'the text shows beside the corner from 1200 px, the dot alone below').toBe((page.viewportSize()?.width ?? 1440) >= 1200);
    await expect(page).not.toHaveURL(/incidents\/i1/);
    await shot(page, 'jump-pill');
    await page.evaluate(() => (document.getElementById('rr-busy') as HTMLInputElement).blur());
    await page.clock.runFor(1_000); // within a second of the blocker ending
    await expect(page).toHaveURL(/#\/investigate\/incidents\/i1/);
    await expect(page.locator('sw-app [data-incident-jump]')).toHaveCount(0);
  });

  test('station jump: one tap on the pill goes while the operator is still busy (RM3)', async ({ page }) => {
    await page.clock.install();
    await install(page);
    let open: string[] = [];
    await page.route('**/api/v1/incidents/summary', (route) => route.fulfill({ status: 200, contentType: 'application/json',
      body: JSON.stringify({ enabled: true, open: open.length, latest_id: open[0] ?? null, latest_title: 'פריצה', open_ids: open, red_dot: 'active' }) }));
    await page.addInitScript(() => { try { localStorage.setItem('sw.incidents.station.autoOpen', '1'); } catch { /* about:blank */ } });
    await page.goto('about:blank');
    await page.goto(url('/investigate/incidents'));
    await expect(page.locator('sw-app investigate-incidents')).toBeAttached();
    await page.clock.runFor(1_000);
    await page.evaluate(() => { // a field of this station has the focus (fixed in a corner: the page itself must not move)
      const i = document.createElement('input');
      i.id = 'rr-busy';
      i.setAttribute('style', 'position:fixed;inset-block-end:8px;inset-inline-start:8px;inline-size:140px;z-index:9999');
      document.body.append(i);
      i.focus({ preventScroll: true });
    });
    open = ['i1'];
    await page.clock.runFor(16_000);
    await page.locator('sw-app [data-incident-jump="i1"]').click();
    await expect(page).toHaveURL(/#\/investigate\/incidents\/i1/);
  });

  test('change the procedure while required steps are open: a reason is required and kept in the chain', async ({ page }) => {
    const w = await install(page);
    await page.goto('about:blank');
    await page.goto(url('/investigate/incidents/i1'));
    const scr = page.locator('sw-app investigate-incidents');
    await handlingPart(page);
    await scr.locator('[data-incident-change-procedure]').click();
    const sheet = scr.locator('[data-incident-procedure-sheet]');
    await expect(sheet.locator('[data-procedure-option="builtin:fire"]')).toBeVisible({ timeout: 15_000 });
    await expect(sheet.locator('[data-procedure-reason-box]')).toContainText('2');
    await sheet.locator('[data-procedure-option="builtin:fire"]').click();
    const go = sheet.locator('[data-procedure-change]');
    await expect(go).toHaveAttribute('disabled', '');
    await sheet.locator('[data-procedure-reason]').fill('התברר שזו שריפה ולא פריצה');
    await expect(go).not.toHaveAttribute('disabled', '');
    await shot(page, 'change-reason');
    await go.click();
    await expect(scr.locator('[data-incident-handling="proc"] h2')).toHaveText('אש');
    const sent = w.calls.find((c) => c.startsWith('POST incidents/i1/procedure {'));
    expect(sent).toContain('"reason":"התברר שזו שריפה ולא פריצה"');
    await scr.locator('[data-incident-view] [data-view="chain"]').click();
    await expect(scr.locator('[data-incident-chain] [data-step="procedure_set"]')).toContainText('התברר שזו שריפה');
  });

  test('change sheet: 33 procedures are paged 8 at a time with a search', async ({ page }) => {
    await install(page, { manyProcedures: true });
    await page.goto('about:blank');
    await page.goto(url('/investigate/incidents/i1'));
    const scr = page.locator('sw-app investigate-incidents');
    await handlingPart(page);
    await scr.locator('[data-incident-change-procedure]').click();
    const sheet = scr.locator('[data-incident-procedure-sheet]');
    await expect(sheet.locator('[data-procedure-pager="1/5"]')).toBeVisible({ timeout: 15_000 });
    await expect(sheet.locator('[data-procedure-option]')).toHaveCount(8);
    await shot(page, 'change-paged');
    await sheet.locator('[data-procedure-next]').click();
    await expect(sheet.locator('[data-procedure-pager="2/5"]')).toBeVisible();
    await sheet.locator('[data-procedure-search]').fill('גג');
    await expect(sheet.locator('[data-procedure-option]')).toHaveCount(6);
    await expect(sheet.locator('[data-procedure-pager]')).toHaveCount(0);
  });

  test('a handler who can no longer handle the incident shows as not available', async ({ page }) => {
    await install(page, { assigneeGone: true });
    await page.goto('about:blank');
    await page.goto(url('/investigate/incidents/i1'));
    const scr = page.locator('sw-app investigate-incidents');
    await handlingPart(page);
    await expect(scr.locator('[data-incident-assignee="u3"] [data-assignee-unavailable]')).toBeVisible();
    await expect(scr.locator('[data-assign-me]')).toBeVisible();
    await shot(page, 'assignee-gone');
  });

  test('English: the same page in the English interface (left to right)', async ({ page }) => {
    await install(page, { lang: 'en' });
    await page.goto('about:blank');
    await page.goto(url('/investigate/incidents/i1'));
    const scr = page.locator('sw-app investigate-incidents');
    await handlingPart(page);
    await expect(scr.locator('[data-incident-checklist]')).toBeVisible();
    await expect(scr.locator('[data-incident-view] [data-view="proc"]')).toContainText('Procedure');
    await expect(scr.locator('[data-assign-other]')).toContainText('Hand over');
    await expect(scr.locator('[data-incident-handling="proc"] h2')).toHaveText('Intrusion');
    await shot(page, 'english');
  });
});
