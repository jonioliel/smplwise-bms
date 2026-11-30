import { test, expect, type Page, type Route } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { installAccessMock, NOW, url } from './access-control-mocks';
import { installSchedWritesMock, newSchedMock } from './schedule-writes-mocks';
import { settlePage } from './pixel-settle';

// WA4-2580 (fourth deep review of the WisKey access area): the two screen states the row adds, against MOCKED backends (invented data;
// nothing reaches WisKey, a station or a door). Desktop and phone, light and dark.
//   - WA4-04: an acceptance door pulse cut by a restart is `pending` / `result_unknown` - the station card offers the witness verdict;
//   - WA4-08: a deployment job WisKey no longer lists has an unknown end - the progress never says "finished" and the row says so.
// SHOTS_DIR (+ SHOTS_SIDE): where the compare page's screenshots go; without it no file is written.
const SHOTS = process.env.SHOTS_DIR;
const SIDE = process.env.SHOTS_SIDE ?? 'after';

async function shot(page: Page, name: string, scheme: string) {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  await settlePage(page);
  await page.screenshot({ path: path.join(SHOTS, `${SIDE}-${name}-${scheme}-${test.info().project.name}.png`), fullPage: false, animations: 'disabled' });
}

type Body = Record<string, unknown>;
const RUN = 'lv_' + 'a'.repeat(32);
const PULSE = 'lv_' + 'c'.repeat(32);
const check = (key: string, label: string, status: string, statusText: string, reason: string | null, reasonText: string | null, detail: Body = {}): Body => ({
  check: key, label, status, status_text: statusText, reason, reason_text: reasonText, detail, started_at: '2026-09-27T10:29:00Z', finished_at: '2026-09-27T10:29:30Z',
});

async function bootValidation(page: Page, scheme: 'light' | 'dark'): Promise<{ calls: Array<{ path: string; body: unknown }> }> {
  const w = { calls: [] as Array<{ path: string; body: unknown }>, witnessed: false };
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: scheme });
  await installAccessMock(page, { persona: 'admin' });
  await page.route('**/api/v1/me', (route: Route) =>
    route.fulfill({ contentType: 'application/json', body: JSON.stringify({
      user: { id: 'u-admin', username: 'admin', display_name: 'מנהל מערכת', source: 'ingress' }, channel: 'local', remote: null, bindings: [], has_access: true, permission_revision: 1, bootstrap_state: 'done',
      permissions_installation: ['access.read', 'access.stations.read', 'access.admin.read', 'access.stations.manage', 'access.doors.open', 'system.configure'],
      permissions_any: ['access.read', 'access.stations.read', 'access.admin.read', 'access.stations.manage', 'access.doors.open', 'system.configure'] }) }));
  const station = { id: 'st-lobby', name: 'לובי ראשי', online: true, doors: [{ door: 1, name: 'כניסה' }], can_pulse: true };
  const pulseCheck = () => w.witnessed
    ? check('pulse', 'פתיחת דלת עם עד', 'pass', 'עבר', 'witness_opened', 'העד אישר שהדלת נפתחה.', { door: 1, interrupted: 'interrupted', witness: 'opened' })
    : check('pulse', 'פתיחת דלת עם עד', 'pending', 'ממתין', 'result_unknown', 'לא התקבלה תוצאה סופית מ-WisKey; התוצאה אינה ידועה.', { door: 1, interrupted: 'interrupted' });
  const identity = check('identity', 'זהות העמדה', 'pass', 'עבר', null, null);
  const counts = { pending: 0, running: 0, pass: 1, fail: 0, unsupported: 0, not_run: 0 };
  const run = (): Body => ({
    id: RUN, kind: 'checks', scope: 'one', parent_run_id: null, state: 'done', created_by: 'u-admin', created_by_name: 'מנהל מערכת', created_at: '2026-09-27T10:29:00Z',
    finished_at: '2026-09-27T10:29:40Z', cancel_requested: false, station_count: 1, counts, progress: { done: 1, total: 1 },
    stations: [{ station_id: 'st-lobby', name: 'לובי ראשי', checks: [identity], counts, progress: { done: 1, total: 1 } }],
    pulses: [{ id: PULSE, kind: 'pulse', scope: 'one', parent_run_id: RUN, state: 'interrupted', stations: [{ station_id: 'st-lobby', name: 'לובי ראשי', checks: [pulseCheck()], counts, progress: { done: 0, total: 1 } }], pulses: [] }],
  });
  await page.route('**/api/v1/wiskey-validation**', async (route: Route) => {
    const req = route.request();
    const p = new URL(req.url()).pathname.replace(/^.*\/api\/v1\//, '');
    w.calls.push({ path: p, body: req.method() === 'GET' ? null : req.postDataJSON() });
    const json = (status: number, b: unknown) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(b) });
    if (p === 'wiskey-validation') {
      return json(200, { feed_state: 'ready', stations: [station], checks: [{ key: 'identity', label: 'זהות העמדה' }], active_run_id: null, rights: { run: true, pulse: true, pulse_local: true },
        runs: [{ id: RUN, scope: 'one', state: 'done', created_by_name: 'מנהל מערכת', created_at: '2026-09-27T10:29:00Z', finished_at: '2026-09-27T10:29:40Z', station_count: 1, counts }] });
    }
    if (p === `wiskey-validation/runs/${RUN}`) return json(200, run());
    if (p === `wiskey-validation/pulse/${PULSE}/witness`) {
      w.witnessed = true;
      return json(200, { run_id: PULSE, status: 'pass', reason: 'witness_opened' });
    }
    return json(404, { code: 'not_found', user_message: 'לא נמצא', retryable: false, correlation_id: 'mock', details: {} });
  });
  await page.clock.setFixedTime(NOW);
  await page.goto('about:blank');
  await page.goto(url('/system/wiskey-validation', 'classic', scheme));
  await page.waitForSelector('sw-app');
  return w;
}

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`WA4-2580 screens (${scheme})`, () => {
    test.skip(process.env.SW_LIVE === '1', 'mocked-backend spec');
    test.beforeEach(({}, info) => {
      test.skip(info.project.name === 'tablet', 'desktop and phone');
    });

    test(`WA4-04: an interrupted pulse offers the witness verdict (${scheme})`, async ({ page }) => {
      const w = await bootValidation(page, scheme);
      const card = page.locator('sw-app system-wiskey-validation [data-lv-pulse-result]');
      await expect(card).toHaveAttribute('data-lv-pulse-result', 'pending', { timeout: 30_000 });
      await card.scrollIntoViewIfNeeded();
      await shot(page, 'pulse-interrupted', scheme);
      await expect(card).toContainText('התוצאה אינה ידועה');
      await expect(card.locator('[data-lv-witness]')).toBeVisible();
      await card.locator('[data-lv-verdict="opened"]').click();
      await expect(card).toHaveAttribute('data-lv-pulse-result', 'pass');
      expect(w.calls.filter((c) => c.path === 'wiskey-validation/pulse'), 'the pulse is never sent again').toEqual([]);
    });

    test(`WA4-08: a job WisKey no longer lists is unknown, never finished (${scheme})`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: scheme });
      await installAccessMock(page, { settings: { 'access.ui.schedules': 'smplwise' } });
      const m = newSchedMock({ goneAt: new Set(['entry-b']), legacyDone: SIDE === 'before' });
      await installSchedWritesMock(page, m);
      await page.clock.setFixedTime(NOW);
      await page.goto('about:blank');
      await page.goto(url('/wiskey/schedules?manage=1', 'classic', scheme));
      await page.waitForSelector('sw-app');
      const LIB = 'sw-app wiskey-schedules wk-schedule-library';
      await expect(page.locator(`${LIB} [data-se-row="sch-contractors"]`)).toBeVisible({ timeout: 30_000 });
      await page.locator(`${LIB} [data-se-deploy="sch-contractors"]`).click();
      const drawer = `${LIB} sw-drawer[data-se-deploy-drawer="sch-contractors"]`;
      await expect(page.locator(drawer)).toHaveAttribute('open', '');
      await page.locator(`${drawer} [data-se-pick="entry-a"] input`).check();
      await page.locator(`${drawer} [data-se-pick="entry-b"] input`).check();
      await page.locator(`${drawer} [data-se-preview-all]`).click();
      await expect(page.locator(`${drawer} [data-se-target="entry-b"][data-phase="previewed"]`)).toBeVisible();
      await page.locator(`${drawer} [data-se-deploy-go]`).click();
      await page.locator(`${LIB} sw-dialog[data-se-confirm="deploy"] [data-se-confirm-send]`).click();
      const prog = page.locator(`${drawer} [data-se-progress]`);
      await expect(prog.locator('[data-se-result="entry-a"][data-status="blocked"]')).toBeVisible({ timeout: 20_000 });
      await page.waitForTimeout(2600);
      await prog.scrollIntoViewIfNeeded();
      await shot(page, 'deploy-missing', scheme);
      await expect(prog).toHaveAttribute('data-done', 'false');
      await expect(prog).toHaveAttribute('data-unknown', 'true');
      await expect(prog.locator('[data-se-result="entry-b"][data-status="missing"]')).toContainText('לא ידוע');
    });
  });
}
