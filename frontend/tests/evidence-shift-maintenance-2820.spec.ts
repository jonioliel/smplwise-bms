import { expect, test, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import type { PlannedTask } from '../src/api/shift-area';
import { url } from './generator-mocks';
import { settle } from './helpers/settle';
import { installMaintenanceMock, type MaintMockOptions } from './maintenance-mocks';
import { NO_HOUR, installShiftArea, type AreaOpts } from './shift-area-mocks';

// SHIFT-MAINTENANCE-2820: the hour and the team of a maintenance task - in "planned for the shift", in the form, in the list and on the
// task's own sheet. Fake people only. In every size nothing scrolls on the page of the shift.
//   SW_BASE_URL=http://127.0.0.1:<port>/ SW_SHOTS=<dir> npx playwright test tests/evidence-shift-maintenance-2820.spec.ts --workers=2
const OUT = process.env.SW_SHOTS;
const size = () => test.info().project.name;
const phone = () => size() === 'mobile';
const LOOKS = [{ name: 'he-light' }, { name: 'he-dark', dark: true }, { name: 'en-light', en: true }, { name: 'en-dark', en: true, dark: true }] as const;
const now = (p: Page) => p.locator('sw-app shift-now');
const M = 'sw-app tickets-maintenance';

async function shot(page: Page, name: string) {
  await settle(page);
  if (!OUT) return;
  fs.mkdirSync(OUT, { recursive: true });
  await page.screenshot({ path: path.join(OUT, `maint-${name}-${size()}.png`) });
}
async function openShift(page: Page, o: AreaOpts) {
  const st = await installShiftArea(page, o);
  await page.goto(url('/shift/now', 'classic', o.dark ? 'dark' : 'light'));
  await expect(now(page).locator('.col').first()).toBeVisible({ timeout: 30_000 });
  await settle(page);
  return st;
}
async function openMaint(page: Page, hash: string, o: MaintMockOptions = {}, dark = false) {
  const st = await installMaintenanceMock(page, o);
  await page.goto(url(hash, 'classic', dark ? 'dark' : 'light'));
  await expect(page.locator(M)).toBeVisible({ timeout: 30_000 });
  await settle(page);
  return st;
}
async function noScroll(page: Page) {
  const look = () => page.evaluate(() => {
    const out: string[] = [];
    const cut = (box: HTMLElement, el: Element, end: number) => {
      const s = getComputedStyle(el);
      if (s.position === 'fixed' || s.position === 'absolute' || s.visibility === 'hidden') return;
      const r = el.getBoundingClientRect();
      if (r.height > 1 && r.bottom > end + 1) out.push(`${box.tagName.toLowerCase()}.${box.className} cuts ${el.tagName.toLowerCase()}.${el.className} ${Math.round(r.bottom)}>${Math.round(end)}`);
      else if (s.overflowY === 'visible') for (const c of el.shadowRoot?.children ?? el.children) cut(box, c, end);
    };
    const walk = (root: Document | ShadowRoot) => {
      for (const el of root.querySelectorAll<HTMLElement>('*')) {
        if (el.shadowRoot) walk(el.shadowRoot);
        const s = getComputedStyle(el);
        if (!el.offsetParent && s.position !== 'fixed') continue;
        // a list or a card that hides the end of a row does not scroll, and is wrong all the same
        if (el.matches('.fit, .card')) { const end = el.getBoundingClientRect().bottom; for (const c of el.children) cut(el, c, end); }
        if (/(auto|scroll)/.test(s.overflowY) && el.clientHeight > 0 && el.scrollHeight > el.clientHeight + 1) out.push(`${el.tagName}.${el.className} ${el.scrollHeight}>${el.clientHeight}`);
      }
    };
    walk(document);
    const d = document.documentElement;
    if (d.scrollWidth > d.clientWidth + 1) out.push(`page x ${d.scrollWidth}>${d.clientWidth}`);
    return out;
  });
  // a list draws itself twice: what fits is known only after the first time
  await expect.poll(look, { message: 'nothing scrolls', timeout: 5000 }).toEqual([]);
}

const TEAM = { id: 't-security', name: 'אבטחה', known: true };
const row = (id: string, title: string, over: Partial<PlannedTask> = {}): PlannedTask => ({
  id, kind: 'round', title, place_name: null, due_day: '2026-12-29', points: 6, state: 'planned', by_name: null, at: null, can_do: true, link: `#/tickets/maintenance?task=${id}`, ...NO_HOUR, ...over,
});
const MANAGER: PlannedTask[] = [
  row('late', 'בדיקת דלתות אש', { time: '11:00', overdue: true, team: TEAM, place_name: 'קומה 2' }),
  row('morning', 'סיור בוקר', { time: '08:00', due_day: null, state: 'done', by_name: 'שי כרמל', at: '2026-12-29T06:35:00Z', can_do: false }),
  row('garage', 'סיור חניון', { time: '14:30', team: TEAM, place_name: 'חניון' }),
  row('roof', 'בדיקת גג', { time: '14:45', team: { id: 't-tech', name: 'אחזקה', known: true }, unassigned: true, points: 0, kind: 'preventive' }),
  row('day', 'החלפת מסנן', { points: 1, kind: 'preventive' }),
];
const STEPS = ['שער החניון סגור', 'תאורה', 'מצלמות', 'דלת חדר מדרגות', 'עמדת כיבוי', 'חיישן גז', 'משאבת ניקוז', 'שלטי יציאה'];
const worker = (over: Partial<PlannedTask> = {}): PlannedTask[] => [
  row('late', 'בדיקת דלתות אש', { overdue: true, due_day: '2026-12-28', team: TEAM, points: 0, kind: 'preventive', by_shift: true, link: null }),
  row('garage', 'סיור חניון', { time: '14:30', team: TEAM, place_name: 'חניון', points: 3, steps: STEPS.slice(0, 3), by_shift: true, link: null, ...over }),
];

test.describe('planned for the shift', () => {
  for (const v of LOOKS) {
    test(`with the hour, what is late and what nobody is on shift for: ${v.name}`, async ({ page }) => {
      await openShift(page, { ...v, as: 'manager', planned: MANAGER });
      if (!phone()) {
        const card = now(page).locator('section[data-planned]');
        await expect(card.locator('[data-task="late"] time')).toHaveText('11:00');
        await expect(card.locator('[data-task="late"] [data-late]')).toHaveText('en' in v ? 'Late' : 'באיחור');
        // that nobody is on shift is read whole
        expect(await card.locator('[data-nobody]').evaluateAll((all) => all.every((el) => { const [a, b] = [el.getBoundingClientRect(), el.closest('.cut')?.getBoundingClientRect()]; return !!b && a.left >= b.left - 1 && a.right <= b.right + 1; }))).toBe(true);
      }
      await noScroll(page);
      await shot(page, `planned-${v.name}`);
    });
  }

  test('the rows of the shift, over the pages of the card', async ({ page }) => {
    await openShift(page, { as: 'manager', planned: MANAGER });
    const seen: Record<string, string> = {};
    const next = now(page).locator(`${phone() ? '[data-todo]' : 'section[data-planned]'} [data-pager-next]`);
    for (let i = 0; i < 6; i++) {
      for (const r of await now(page).locator('[data-task]').all()) seen[(await r.getAttribute('data-task')) ?? ''] = (await r.innerText()).replace(/\s+/g, ' ');
      if (!(await next.count()) || (await next.isDisabled())) break;
      await next.click();
      await settle(page);
    }
    await expect(now(page).locator('[data-no-reminder]')).toHaveCount(0); // everybody gets the reminder
    expect(seen.garage).toContain('14:30');
    expect(seen.garage).not.toContain('באיחור');
    expect(seen.roof).toContain('אין אף אחד במשמרת');
    expect(seen.day).not.toMatch(/\d\d:\d\d/);
    if (!phone()) expect(seen.morning).toContain('08:00');
  });

  for (const v of LOOKS) {
    test(`a person of the shift without the maintenance walks the round here, one point at a time: ${v.name}`, async ({ page }) => {
      const st = await openShift(page, { ...v, as: 'worker', planned: worker() });
      const task = now(page).locator('[data-task="garage"]');
      await expect(task.locator('time')).toHaveText('14:30');
      await expect(now(page).locator('[data-task="late"] time')).toHaveText('28.12');
      await noScroll(page);
      await shot(page, `worker-${v.name}`);
      await task.locator('[data-start]').click();
      const run = now(page).locator('maint-round-run');
      await expect(run.locator('[data-maint-yes]')).toBeVisible();
      await expect(run.locator('[data-maint-cancel-run], [data-maint-view-switch]')).toHaveCount(0);
      await run.locator('[data-maint-yes]').click();
      await noScroll(page);
      await shot(page, `walk-${v.name}`);
      await run.locator('[data-maint-next]').click();
      await run.locator('[data-maint-number]').fill('9');
      await expect(run.locator('[data-maint-out]')).toBeVisible();
      await noScroll(page);
      await shot(page, `walk-number-${v.name}`);
      await run.locator('[data-maint-next]').click();
      await run.locator('[data-maint-no]').click();
      await run.locator('[data-maint-next]').click();
      await expect(run.locator('[data-maint-finish]')).toBeVisible();
      await noScroll(page);
      await shot(page, `walk-end-${v.name}`);
      await run.locator('[data-maint-finish]').click();
      await expect(now(page).locator('shift-task-steps')).toHaveCount(0);
      expect(st.calls.map((c) => `${c.method} ${c.path}`)).toEqual(['POST tasks/garage/run', 'PUT runs/run-garage/answers', 'PUT runs/run-garage/answers', 'PUT runs/run-garage/answers', 'POST runs/run-garage/finish']);
      expect(st.calls[1]?.body).toMatchObject({ revision: 0, answers: { k0: { ok: true } } });
      await expect(now(page).locator('[data-task="garage"] [data-start]')).toHaveCount(0);
      await expect(page).toHaveURL(/shift\/now/);
    });
  }

  test('what was not done goes on to the next shift with its hour', async ({ page }) => {
    const st = await openShift(page, { as: 'manager', planned: [row('garage', 'סיור חניון', { time: '14:30', team: TEAM }), row('day', 'ניקוי מסננים', { time: null })] });
    await now(page).locator('[data-end]').click();
    const sheet = now(page).locator('shift-end-sheet');
    const task = sheet.locator('li', { hasText: 'סיור חניון, 14:30' });
    await expect(sheet.locator('li').first()).toBeVisible();
    for (let i = 0; i < 6 && !(await task.count()); i++) await sheet.locator('[data-shift-rows-pager] [data-pager-next]').click();
    await expect(task).toBeVisible();
    await sheet.locator('[data-shift-submit]').click();
    await expect.poll(() => (st.calls.at(-1)?.body as { items?: string[] } | undefined)?.items ?? []).toEqual(expect.arrayContaining(['סיור חניון, 14:30', 'ניקוי מסננים']));
  });

  test('a preventive task is marked as done, with its checklist beside', async ({ page }) => {
    const st = await openShift(page, { as: 'worker', planned: worker({ kind: 'preventive', steps: STEPS }) });
    await now(page).locator('[data-task="garage"] [data-start]').click();
    const box = now(page).locator('shift-task-steps');
    await expect(box.locator('li')).toHaveCount(6);
    await noScroll(page);
    await shot(page, 'preventive');
    await box.locator('[data-pager-next]').click();
    await expect(box.locator('li')).toHaveCount(2);
    await box.locator('[data-done]').click();
    await expect(box).toHaveCount(0);
    expect(st.calls.map((c) => c.path)).toEqual(['tasks/garage/done']);
    expect(st.calls[0]?.body).toEqual({ due_day: '2026-12-29' }); // the turn that was on the screen, so that a second click does not mark the next one
  });

  test('somebody else marked the task first: it says so, and there is nothing more to mark', async ({ page }) => {
    await openShift(page, { as: 'worker', planned: worker({ kind: 'preventive', steps: STEPS.slice(0, 2) }) });
    await page.route('**/api/v1/shift/tasks/garage/done', (r) => r.fulfill({ status: 409, json: { code: 'task_moved', user_message: 'x', retryable: false, correlation_id: '', details: {} } }));
    await now(page).locator('[data-task="garage"] [data-start]').click();
    const box = now(page).locator('shift-task-steps');
    await box.locator('[data-done]').click();
    await expect(box.locator('[data-gone]')).toContainText('מישהו אחר סיים אותה');
    await expect(box.locator('[data-done]')).toHaveCount(0);
  });

  test('the shift ends in the middle of the round: it says so and nothing more can be marked', async ({ page }) => {
    await openShift(page, { as: 'worker', planned: worker(), endsAfter: 1 });
    await now(page).locator('[data-task="garage"] [data-start]').click();
    const box = now(page).locator('shift-task-steps');
    await box.locator('[data-maint-yes]').click();
    await box.locator('[data-maint-next]').click();
    await box.locator('[data-maint-number]').fill('4');
    await box.locator('[data-maint-next]').click();
    await expect(box.locator('[data-gone]')).toBeVisible();
    await expect(box.locator('maint-round-run')).toHaveCount(0);
    await shot(page, 'gone');
    await page.keyboard.press('Escape');
    await expect(box).toHaveCount(0);
  });

  test('the manager is told, once, that somebody of the team gets no reminder about the task', async ({ page }) => {
    await openShift(page, { as: 'manager', planned: MANAGER.map((t) => ({ ...t, no_reminder: t.id === 'late' || t.id === 'garage' })) });
    const list = now(page).locator(phone() ? '[data-todo]' : 'section[data-planned]');
    await expect(list.locator('[data-no-reminder]')).toHaveText('עובד בלי הרשאת תחזוקה רואה את המשימה במסך המשמרת, ולא מקבל עליה תזכורת.');
    await expect(list.locator('[data-task]').first()).toBeVisible();
    await noScroll(page);
    await shot(page, 'no-reminder');
  });

  test('closing in the middle keeps the point that was just marked', async ({ page }) => {
    const st = await openShift(page, { as: 'worker', planned: worker() });
    await now(page).locator('[data-task="garage"] [data-start]').click();
    await now(page).locator('[data-maint-yes]').click();
    await page.keyboard.press('Escape');
    await expect(now(page).locator('shift-task-steps')).toHaveCount(0);
    expect(st.calls.at(-1)?.body).toMatchObject({ answers: { k0: { ok: true } } });
  });

  test('the manager of the team without the maintenance reads the checklist and starts nothing', async ({ page }) => {
    await openShift(page, { as: 'manager', planned: [row('roof', 'בדיקת גג', { time: '14:45', team: TEAM, unassigned: true, can_do: false, link: null, points: 3, steps: STEPS.slice(0, 3) })] });
    await expect(now(page).locator('[data-task="roof"] [data-start]')).toHaveCount(0);
    await now(page).locator('[data-task="roof"] [data-steps]').focus();
    await page.keyboard.press('Enter');
    const box = now(page).locator('shift-task-steps');
    await expect(box.locator('li')).toHaveCount(3);
    await expect(box.locator('[data-done], maint-round-run')).toHaveCount(0);
    await noScroll(page);
    await shot(page, 'read');
  });
});

const TEAMS = [{ id: TEAM.id, name: TEAM.name, building_id: null }, { id: 't-b2', name: 'שמירה בניין ב', building_id: 'b2' }];

test.describe('in the maintenance', () => {
  for (const v of [{ name: 'light', dark: false }, { name: 'dark', dark: true }]) {
    test(`a new round is given to whoever is on shift, with an hour: ${v.name}`, async ({ page }) => {
      const st = await openMaint(page, '/tickets/maintenance/rounds', { teams: TEAMS }, v.dark);
      await page.locator(`${M} [data-maint-new="round"]`).click();
      const form = page.locator(`${M} maint-task-form`);
      await form.locator('[data-maint-field="title"]').fill('סיור חניון');
      await form.locator('#f-anchor_date').fill('2027-01-15');
      await form.locator('[data-maint-item="0"] input[type="text"], [data-maint-item="0"] input:not([type])').first().fill('שער החניון סגור');
      const owner = form.locator('[data-maint-field="owner"]');
      await expect(owner.locator('option')).toHaveText(['ללא אחראי', 'אבטחה, מי שבמשמרת', 'דני כהן']); // the team of another building is not offered
      await owner.selectOption('t:t-security');
      await form.locator('[data-maint-field="due_time"]').fill('14:30');
      await owner.scrollIntoViewIfNeeded();
      await shot(page, `form-${v.name}`);
      await form.locator('[data-maint-save]').click();
      await expect(form).toHaveCount(0);
      expect(st.calls.find((c) => c.method === 'POST' && c.path === 'tasks')?.body).toMatchObject({ due_time: '14:30', owner_team_id: 't-security' });
    });
  }

  test('a certificate has no hour and no team', async ({ page }) => {
    await openMaint(page, '/tickets/maintenance/ledger', { teams: TEAMS });
    await page.locator(`${M} [data-maint-new="certificate"]`).click();
    const form = page.locator(`${M} maint-task-form`);
    await expect(form.locator('[data-maint-field="due_time"]')).toHaveCount(0);
    await expect(form.locator('[data-maint-field="owner"] option')).toHaveText(['ללא אחראי', 'דני כהן']);
  });

  test('the list and the sheet say the hour and who is responsible now', async ({ page }) => {
    await openMaint(page, '/tickets/maintenance/rounds', { teams: TEAMS, extra: {
      r1: { open_run: null, due_time: '14:30', owner_team_id: TEAM.id, owner_team: TEAM, on_shift: ['שי כרמל'], unassigned: false },
      r2: { due_time: '08:00', owner_team_id: TEAM.id, owner_team: TEAM, on_shift: [], unassigned: true },
    } });
    const at = (id: string) => page.locator(phone() ? `${M} [data-maint-card="${id}"]` : `${M} [data-maint-row="${id}"]`);
    await expect(at('r1')).toContainText('14:30');
    await expect(at('r1')).toContainText('אבטחה: שי כרמל');
    await expect(at('r2').locator('[data-maint-unassigned]')).toHaveText('אבטחה: אין אף אחד במשמרת');
    await shot(page, 'list');
    await page.goto(url('/tickets/maintenance/rounds?task=r2', 'classic', 'light'));
    const sheet = page.locator(`${M} maint-task-sheet`);
    await expect(sheet.locator('[data-maint-hour]')).toHaveText('08:00');
    await expect(sheet.locator('[data-maint-team]')).toContainText('אין אף אחד במשמרת');
    await shot(page, 'sheet');
  });
});
