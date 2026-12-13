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
    await expect(scr.locator('[data-procedure-note-toggle]')).toBeVisible(); // the note is clamped to 2 lines: "עוד" shows the rest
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

  test('note: the operator note above the steps opens in full on "עוד"', async ({ page }) => {
    await install(page, { note: LONG_NOTE });
    await page.goto('about:blank');
    await page.goto(url('/investigate/incidents/i1'));
    const scr = page.locator('sw-app investigate-incidents');
    await handlingPart(page);
    const note = scr.locator('[data-incident-procedure-note]');
    await expect(note).toBeVisible();
    await scr.locator('[data-procedure-note-toggle]').click();
    await expect(note).toHaveAttribute('data-open', '');
    await expect(scr.locator('[data-incident-checklist][data-measuring="false"]')).toBeVisible();
    await shot(page, 'note-open');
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
