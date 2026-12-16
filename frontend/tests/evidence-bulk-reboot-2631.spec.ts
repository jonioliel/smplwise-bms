import { test, expect, type Page, type Route, type TestInfo } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { installMulti } from './multi-nvr-mock';
import { appReady } from './helpers/app-ready';
import { settlePage } from './pixel-settle';

// BULK-REBOOT-2631 (owner request 11.12): "אתחול כל המצלמות" and "אתחול המקליט" in the NVR system card (Settings › connections), for a
// Hikvision and a Provision-ISR recorder: the confirmation (count, downtime, recordings, pace), the progress while the server sends,
// each camera's honest result, the typed word of the recorder restart, and the buttons disabled with their reason (the writes switch,
// Provision's missing camera reboot). Against a MOCKED backend (page.route on api/v1; `npm run build` first, the preview serves dist/);
// every value is fake. BULK_REBOOT_SHOTS=<dir> writes screenshots there (desktop and phone).
const SHOTS = process.env.BULK_REBOOT_SHOTS || '';

async function shot(page: Page, info: TestInfo, name: string) {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  await settlePage(page);
  await page.screenshot({ path: path.join(SHOTS, `${name}-${info.project.name}.png`) });
}

interface World {
  vendor: 'hikvision' | 'provision_isr';
  writes: boolean;
  polls: number;
  starts: unknown[];
  stops: number;
  reboots: unknown[];
  job: Record<string, unknown> | null;
}

const NAMES = ['כניסה ראשית', 'חניון תת־קרקעי', 'לובי', 'מעלית 1', 'מחסן', 'גג', 'חצר אחורית', 'שער רכב'];
const COUNTS = (items: { result: string }[]) => {
  const c: Record<string, number> = { queued: 0, sending: 0, sent: 0, refused: 0, not_sent: 0, timeout: 0, unknown: 0 };
  for (const i of items) c[i.result] += 1;
  return c;
};

function jobOf(phase: 'start' | 'mid' | 'done' | 'stopped') {
  const result = (n: number): [string, string | null, boolean | null] => {
    if (phase === 'start') return [n === 0 ? 'sending' : 'queued', null, null];
    if (phase === 'mid') return [n < 3 ? 'sent' : n === 3 ? 'sending' : 'queued', null, n === 0 ? true : null];
    if (phase === 'stopped') return n < 4 ? ['sent', null, null] : ['not_sent', 'stopped', null];
    if (n === 5) return ['refused', 'nvr_not_supported', null];
    if (n === 6) return ['not_sent', 'cooldown', null];
    if (n === 7) return ['unknown', 'action_outcome_unknown', null];
    return ['sent', null, n < 3 ? true : false];
  };
  const items = NAMES.map((name, n) => {
    const [r, reason, connected] = result(n);
    return { camera_id: `cam-${n + 1}`, channel: n + 1, name, result: r, reason, method: r === 'sent' ? 'GET' : null, sent_at: r === 'queued' ? null : '2026-12-12T08:00:00Z',
      finished_at: null, connected };
  });
  const state = phase === 'start' || phase === 'mid' ? 'running' : phase === 'stopped' ? 'stopped' : 'done';
  return { id: 'job-1', recorder_id: 'nvr-1', state, halt: null, started_at: '2026-12-12T08:00:00Z', finished_at: state === 'running' ? null : '2026-12-12T08:00:30Z',
    started_by: 'joni', concurrency: 4, stagger_s: 3, total: items.length, counts: COUNTS(items), camera_down_s: 120, items };
}

function stateOf(w: World) {
  const prov = w.vendor === 'provision_isr';
  const running = w.job?.state === 'running';
  const camReason = prov ? 'no_channel_reboot' : !w.writes ? 'writes_off' : running ? 'job_running' : null;
  const recReason = !w.writes ? 'writes_off' : running ? 'job_running' : null;
  return {
    recorder_id: 'nvr-1', vendor: w.vendor, writes_enabled: w.writes,
    cameras: { supported: !prov, evidence: prov ? null : 'legacy', verified_on_device: false, reason: camReason, permitted: true, can_start: camReason === null,
      count: prov ? 0 : NAMES.length, cooling: prov ? 0 : 1, down_s: 120 },
    recorder: { supported: true, evidence: 'vendor_doc', verified_on_device: false, reason: recReason, permitted: true, can_reboot: recReason === null, hold_s: 0, down_s: 300 },
    defaults: { concurrency: 4, stagger_s: 3, concurrency_max: 8 },
    rebooting_until: w.reboots.length ? '2026-12-12T08:15:00Z' : null,
    job: w.job,
  };
}

async function mock(page: Page, w: World) {
  await installMulti(page, { count: 1 });
  const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
  await page.route('**/api/v1/nvr/system**', (route) => {
    if (w.vendor === 'provision_isr') {
      return json(route, { time: null, disks: [], outputs: [], errors: {}, can: { time: false, storage: false, alarm: false, reboot: false, osd: false, connection: false },
        recorder_id: 'nvr-1', supported: false, reason: 'not_supported_for_recorder', vendor: 'provision_isr' });
    }
    return json(route, { time: { local_time: '2026-12-12T10:00:00', mode: 'NTP', drift_s: 0, ntp: null }, disks: [], outputs: [], errors: {},
      can: { time: false, storage: false, alarm: false, reboot: w.writes, osd: false, connection: true }, writes_enabled: w.writes, recorder_id: 'nvr-1', supported: true });
  });
  await page.route('**/api/v1/recorders/nvr-1/reboot**', async (route) => {
    const req = route.request();
    const p = new URL(req.url()).pathname.replace(/^.*\/api\/v1\//, '');
    if (p === 'recorders/nvr-1/reboot' && req.method() === 'GET') return json(route, stateOf(w));
    if (p === 'recorders/nvr-1/reboot' && req.method() === 'POST') {
      w.reboots.push(req.postDataJSON());
      return json(route, { recorder_id: 'nvr-1', vendor: w.vendor, change_id: 'ch-9', status: 'applied', created_at: '2026-12-12T08:00:00Z', verified_on_device: false, down_s: 300,
        rebooting_until: '2026-12-12T08:15:00Z' }, 201);
    }
    if (p === 'recorders/nvr-1/reboot-cameras' && req.method() === 'POST') {
      w.starts.push(req.postDataJSON());
      w.job = jobOf('start');
      return json(route, w.job, 202);
    }
    if (p === 'recorders/nvr-1/reboot-cameras/job-1/stop') {
      w.stops += 1;
      w.job = jobOf('stopped');
      return json(route, w.job);
    }
    if (p === 'recorders/nvr-1/reboot-cameras/job-1') {
      w.polls += 1;
      if (w.job?.state === 'running') w.job = jobOf(w.polls >= 2 ? 'done' : 'mid');
      return json(route, w.job);
    }
    return route.fallback();
  });
}

const PANEL = 'sw-app system-setup [data-nvr-system] recorder-reboot-panel';
const noOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

async function open(page: Page, w: World) {
  await mock(page, w);
  await page.goto('about:blank');
  await page.goto('/?design=a#/system/setup');
  await appReady(page);
  const panel = page.locator(`${PANEL} [data-reboot-panel]`);
  await expect(panel).toBeVisible({ timeout: 30_000 });
  await panel.scrollIntoViewIfNeeded();
  return panel;
}

test.describe('bulk camera reboot and recorder restart', () => {
  test.beforeEach(({}, info) => {
    test.skip(info.project.name === 'tablet', 'desktop and phone');
    test.skip(process.env.SW_LIVE === '1', 'mocked-backend spec');
  });

  test('Hikvision: confirm (count, downtime, recordings, pace), the progress, then each camera\'s honest result', async ({ page }, info) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const w: World = { vendor: 'hikvision', writes: true, polls: 0, starts: [], stops: 0, reboots: [], job: null };
    const panel = await open(page, w);
    const run = panel.locator('[data-reboot-cameras-run]');
    await expect(run).toContainText('אתחול כל המצלמות');
    await expect(run).not.toHaveAttribute('disabled', '');
    await expect(panel.locator('[data-reboot-cameras]')).toContainText('8 מצלמות');
    await shot(page, info, 'bulk-reboot-ready');
    await run.click();
    const dlg = page.locator('sw-confirm-dialog');
    const text = dlg.locator('[data-confirm-text]');
    await expect(text).toContainText('פקודת אתחול תישלח ל־8 מצלמות של המקליט.');
    await expect(text).toContainText('לא תשדר ולא תקליט כ־2 דקות');
    await expect(text).toContainText('עד 4 בו־זמנית, 3 שנ׳');
    await expect(text).toContainText('מצלמה אחת קיבלה פקודת אתחול לפני פחות מ־5 דקות');
    await expect(dlg.locator('[data-confirm-ok]')).toContainText('אתחל 8 מצלמות');
    await shot(page, info, 'bulk-reboot-confirm');
    await dlg.locator('[data-confirm-cancel]').click();
    await expect(dlg).toHaveCount(0);
    expect(w.starts, 'cancel sends nothing').toEqual([]);
    await run.click();
    await dlg.locator('[data-confirm-ok]').click();
    await expect(panel.locator('[data-reboot-job="running"]')).toBeVisible();
    expect(w.starts).toEqual([{ confirm: true, expected_count: 8 }]);
    await expect(panel.locator('[data-reboot-job-state]')).toContainText('שולח פקודות אתחול…');
    await expect(panel.locator('[data-reboot-stop]')).toBeVisible();
    await shot(page, info, 'bulk-reboot-progress');
    await expect(panel.locator('[data-reboot-job="done"]')).toBeVisible({ timeout: 15_000 });
    await expect(panel.locator('[data-reboot-job-counts]')).toHaveText('נשלחו 5 מתוך 8 · המקליט דחה 1 · לא נשלחו 1 · לא ידוע 1');
    // only the exceptions get a chip; the sent ones are a count until the list is opened
    await expect(panel.locator('[data-reboot-item]')).toHaveCount(3);
    await expect(panel.locator('[data-reboot-item="6"]')).toHaveAttribute('data-result', 'refused');
    await expect(panel.locator('[data-reboot-item="8"]')).toContainText('לא ידוע');
    await expect(panel.locator('[data-reboot-sent-rest]')).toContainText('נשלח ל־5 מצלמות'); // COUNT-NOUNS-2670: names the cameras
    await expect(panel).not.toContainText('אותחל');
    await expect(panel.locator('[data-reboot-item="7"]')).toContainText('לא נשלחה · קיבלה פקודה לפני פחות מ־5 דק׳');
    await shot(page, info, 'bulk-reboot-results');
    await panel.locator('[data-reboot-show-all]').click();
    await expect(panel.locator('[data-reboot-item]')).toHaveCount(8);
    await expect(panel.locator('[data-reboot-item="1"]')).toContainText('נשלחה · חזרה');
    await expect(panel.locator('[data-reboot-item="4"]')).toContainText('עוד לא חזרה');
    await shot(page, info, 'bulk-reboot-results-all');
    await noOverflow(page);
    expect(errors).toEqual([]);
  });

  test('stop: nothing more is sent, the rest is "not sent · stopped"', async ({ page }) => {
    const w: World = { vendor: 'hikvision', writes: true, polls: -50, starts: [], stops: 0, reboots: [], job: null }; // polls stay "mid" until stop
    const panel = await open(page, w);
    await panel.locator('[data-reboot-cameras-run]').click();
    await page.locator('sw-confirm-dialog [data-confirm-ok]').click();
    await panel.locator('[data-reboot-stop]').click();
    await expect(panel.locator('[data-reboot-job="stopped"]')).toBeVisible();
    expect(w.stops).toBe(1);
    await expect(panel.locator('[data-reboot-item="5"]')).toContainText('לא נשלחה · נעצר');
  });

  test('Hikvision: the recorder restart keeps the typed word; the reply says "accepted", the window is shown', async ({ page }, info) => {
    const w: World = { vendor: 'hikvision', writes: true, polls: 0, starts: [], stops: 0, reboots: [], job: null };
    const panel = await open(page, w);
    await panel.locator('[data-nvr-reboot]').click();
    const dlg = panel.locator('[data-nvr-reboot-dialog]');
    await expect(dlg).toHaveAttribute('open', '');
    await expect(dlg.locator('[data-nvr-reboot-word]')).toBeVisible();
    const runBtn = dlg.locator('[data-nvr-reboot-run]');
    await expect(runBtn).toHaveAttribute('disabled', '');
    await dlg.locator('[data-nvr-reboot-word]').fill('restart');
    await expect(runBtn).not.toHaveAttribute('disabled', '');
    await shot(page, info, 'recorder-reboot-dialog');
    await runBtn.click();
    await expect(panel.locator('[data-reboot-msg="ok"]')).toContainText('המקליט קיבל את פקודת ההפעלה מחדש');
    expect(w.reboots).toEqual([{ confirm: 'restart' }]);
    await expect(panel.locator('[data-reboot-window]')).toContainText('ההתראות עליו מושהות עד');
    await shot(page, info, 'recorder-reboot-sent');
  });

  test('Provision-ISR: no camera reboot through the recorder (disabled, with why); the recorder restart is offered, marked unverified', async ({ page }, info) => {
    const w: World = { vendor: 'provision_isr', writes: true, polls: 0, starts: [], stops: 0, reboots: [], job: null };
    const panel = await open(page, w);
    await expect(page.locator('sw-app system-setup [data-nvr-system-unsupported]')).toBeVisible();
    await expect(panel.locator('[data-reboot-cameras-run]')).toHaveAttribute('disabled', '');
    await expect(panel.locator('[data-reboot-cameras-why="no_channel_reboot"]')).toContainText('Provision');
    await expect(panel.locator('[data-nvr-reboot]')).not.toHaveAttribute('disabled', '');
    await expect(panel.locator('[data-reboot-unverified]')).toContainText('טרם נבדקה על מקליט אמיתי');
    await shot(page, info, 'provision-reboot');
    await noOverflow(page);
  });

  test('the writes switch off: both buttons disabled with the reason, nothing can be sent', async ({ page }, info) => {
    const w: World = { vendor: 'hikvision', writes: false, polls: 0, starts: [], stops: 0, reboots: [], job: null };
    const panel = await open(page, w);
    await expect(panel.locator('[data-reboot-cameras-run]')).toHaveAttribute('disabled', '');
    await expect(panel.locator('[data-nvr-reboot]')).toHaveAttribute('disabled', '');
    await expect(panel.locator('[data-reboot-cameras-why="writes_off"]')).toContainText('שינויים ב־NVR כבויים');
    await expect(panel.locator('[data-reboot-recorder-why="writes_off"]')).toBeVisible();
    await shot(page, info, 'reboot-writes-off');
    expect(w.starts).toEqual([]);
    expect(w.reboots).toEqual([]);
  });
});
