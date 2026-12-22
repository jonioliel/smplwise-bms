import { test, expect, type Page, type Route } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installMaintenanceMock } from './maintenance-mocks';
import { url } from './tickets-mocks';

// CAMERA-DENY-REPORTS-2780 (docs/changes/CAMERA-DENY-REPORTS-2780.md), mocked answers, desktop, tablet and phone:
// - a rule says how many cameras of its scope are not open to the reader, in the list and in the editor; a rule about such a camera alone does
//   not read as a rule of the whole site; a save and a dry run send what the editor shows and never the count;
// - the emergency settings say the same of the chosen cameras;
// - the details of the hand-over report say that the document will be partial.
// What it does not prove: the server's side (tests/test_camera_deny_reports_2780.py).
//   SW_BASE_URL=http://127.0.0.1:4391/ npx playwright test tests/evidence-camera-deny-reports-2780.spec.ts --workers=1

const EVIDENCE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../docs/design/evidence/CAMERA-DENY-REPORTS-2780');
const json = (r: Route, body: unknown, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

async function shot(page: Page, name: string) {
  fs.mkdirSync(EVIDENCE, { recursive: true });
  await page.screenshot({ path: path.join(EVIDENCE, `${name}-${test.info().project.name}.png`) });
}

const SCOPE = { site_ids: [], building_ids: [], floor_ids: [], zone_ids: [], camera_ids: [] as string[], entity_ids: [] };
const rule = (id: string, name: string, cameras: string[], hidden?: number) => ({
  id, name, description: '', enabled: true, owner: 'local', ha_automation_id: null, trigger: { types: ['person'], sources: [], severity_min: 'info' },
  scope: { ...SCOPE, camera_ids: cameras }, window: { days: [], from: '22:00', to: '06:00' }, cooldown_s: 300, actions: [{ kind: 'notify', message: 'זוהה אדם' }], revision: 3,
  created_by_username: 'admin', updated_by_username: 'admin', created_at: '2026-12-01T10:00:00Z', updated_at: '2026-12-20T10:00:00Z', last_fired_at: null,
  ...(hidden ? { hidden_cameras: hidden } : {}), alerts: { total: 0, open: 0 },
});

async function rulesPage(page: Page) {
  const sent: { method: string; path: string; body: Record<string, unknown> }[] = [];
  await installMaintenanceMock(page, { extraPerms: ['rules.manage', 'events.read', 'events.ack', 'map.read', 'video.live'] });
  const rules = [rule('r-one', 'אדם בלילה', ['cam-1'], 1), rule('r-only', 'אדם בחניון', [], 1), rule('r-two', 'אדם בחצר', ['cam-1', 'cam-2'], 2), rule('r-open', 'אדם בכל האתר', [])];
  await page.route('**/api/v1/cameras', (r) => json(r, { cameras: ['כניסה ראשית', 'לובי'].map((name, i) => ({ id: `cam-${i + 1}`, name, enabled: true, channel: i + 1, recorder_id: 'nvr-1', status: 'online' })), recorder: null, can_sync: false }));
  await page.route('**/api/v1/sites?tree=true', (r) => json(r, { sites: [], can_create_site: false }));
  await page.route('**/api/v1/rules**', (r) => {
    const req = r.request();
    const p = new URL(req.url()).pathname.replace(/^.*\/api\/v1\//, '');
    if (req.method() !== 'GET') sent.push({ method: req.method(), path: p, body: req.postDataJSON() as Record<string, unknown> });
    if (p === 'rules/alerts') return json(r, { alerts: [], unacked: 0 });
    if (p === 'rules/dry-run') return json(r, { rule_name: 'x', hours: 24, since: '2026-12-21T10:00:00Z', until: '2026-12-22T10:00:00Z', evaluated: 4, would_fire: [], suppressed: [], not_matched: 4, note: '' });
    if (p === 'rules') return json(r, { rules, types: ['person', 'motion'], sources: ['alertstream'], action_kinds: ['notify'], days: ['sun', 'mon'] });
    return json(r, rules.find((x) => p.endsWith(x.id)) ?? rules[0]);
  });
  await page.goto('about:blank');
  await page.goto(url('/investigate/rules'));
  await expect(page.locator('investigate-rules [data-rule-row]').first()).toBeVisible({ timeout: 30_000 });
  return sent;
}

test.describe('CAMERA-DENY-REPORTS-2780', () => {
  test('a rule says that it covers a camera that is not open to the reader', async ({ page }) => {
    const sent = await rulesPage(page);
    const row = (name: string) => page.locator('investigate-rules [data-rule-row]', { hasText: name });
    await expect(row('אדם בלילה')).toContainText('מצלמה נוספת שאינה פתוחה לך');
    await expect(row('אדם בחניון')).toContainText('מצלמה נוספת שאינה פתוחה לך');
    await expect(row('אדם בחניון')).not.toContainText('כל המתקן');
    await expect(row('אדם בחצר')).toContainText('2 מצלמות נוספות שאינן פתוחות לך');
    await expect(row('אדם בכל האתר')).toContainText('כל המתקן');
    await shot(page, 'rules-list');

    await row('אדם בלילה').locator('[data-rule-edit]').click();
    const dialog = page.locator('investigate-rules [data-rule-dialog]');
    const line = dialog.locator('[data-rule-hidden-cameras]');
    await expect(line).toHaveText('מצלמה נוספת שאינה פתוחה לך · שמירת החוק לא תשנה זאת');
    await line.scrollIntoViewIfNeeded();
    await shot(page, 'rule-editor');
    await dialog.locator('[data-rule-dryrun]').click();
    await expect(dialog.locator('[data-dryrun-result]')).toBeVisible();
    await dialog.locator('[data-rule-save]').click();
    await expect(dialog).toHaveCount(0);
    expect(sent.map((x) => `${x.method} ${x.path}`)).toEqual(['POST rules/dry-run', 'PATCH rules/r-one']);
    expect(sent[0].body.rule_id).toBe('r-one');
    expect((sent[1].body.scope as { camera_ids: string[] }).camera_ids).toEqual(['cam-1']);
    expect(Object.keys(sent[1].body)).not.toContain('hidden_cameras');

    await row('אדם בכל האתר').locator('[data-rule-edit]').click();
    await expect(dialog.locator('[data-rule-name]')).toBeVisible();
    await expect(line).toHaveCount(0);
  });

  test('the emergency settings say that one more camera is marked', async ({ page }) => {
    await installMaintenanceMock(page, {});
    const cameras = { selected: ['cam-1'], hidden: 1, choices: [{ id: 'cam-1', name: 'כניסה ראשית', recorder: 'מקליט ראשי' }, { id: 'cam-2', name: 'לובי', recorder: 'מקליט ראשי' }] };
    await page.route('**/api/v1/emergency-readiness**', (r) => {
      const p = new URL(r.request().url()).pathname.replace(/^.*\/emergency-readiness/, '');
      if (p === '/module') return json(r, { enabled: true, can: { view: true, manage: true } });
      if (p === '/config') return json(r, { revision: 1, slots: {}, suggestions: {}, not_applicable: {}, thresholds: { effective: {}, defaults: {}, overrides: {}, ranges: {} }, cameras, history_keep_days: 90 });
      return json(r, { verdict: 'ready', counts: { green: 1, amber: 0, red: 0, unknown: 0, not_applicable: 0, hidden: 0 }, items: [], banners: [], checked_at: '2026-12-22T10:00:00Z', groups: [], can: { manage: true }, disclaimer: '' });
    });
    await page.goto('about:blank');
    await page.goto(url('/tickets/maintenance/emergency'));
    await page.locator('emergency-readiness-page [data-emerg-views] button').last().click();
    const line = page.locator('emergency-settings-panel [data-emerg-cam-hidden]');
    await expect(line).toHaveText('מסומנת גם מצלמה נוספת שאינה פתוחה לך. היא נשארת מסומנת.', { timeout: 20_000 });
    await line.scrollIntoViewIfNeeded();
    await shot(page, 'emergency-settings');
  });

  test('the details of the hand-over report say that the document will be partial', async ({ page }) => {
    let partial = true;
    await installMaintenanceMock(page, { extraPerms: ['reports.handover', 'devices.read'] });
    await page.route('**/api/v1/reports/handover', (r) => json(r, {
      site_name: 'בניין המגדל', copies: ['installer', 'customer'], counts: { recorders: 2, cameras: 9, online: 7, offline: 1, unknown: 1, disabled: 0, stations: 1 },
      readiness: { score: 82, level: 'almost', level_text: 'כמעט מוכן', advice_score: 85, advice_met: false, handover_done: false }, issues: 3, equipment: { devices: 3, recorded: 1, warranty_soon: 0 },
      settings: { 'handover.site_name': 'בניין המגדל', 'handover.include_register': true, 'handover.include_issues': true, 'handover.include_snapshots': true }, can_generate: true, can_configure: false,
      last_report: null, ...(partial ? { partial: true } : {}),
    }));
    await page.route('**/api/v1/equipment-register', (r) => json(r, { devices: [], today: '2026-12-22', warranty_notice_days: 30, can_edit: false }));
    for (const shown of [true, false]) {
      partial = shown;
      await page.goto('about:blank');
      await page.goto(url('/system/readiness?tab=handover'));
      await page.locator('system-handover [data-handover-open-details]').click({ timeout: 30_000 });
      const details = page.locator('system-handover [data-handover-details]');
      await expect(details.locator('[data-handover-advice]')).toBeVisible();
      if (shown) {
        await expect(details.locator('[data-handover-partial]')).toHaveText('המסמך יהיה חלקי: חלק מהפריטים באתר אינם פתוחים לך. זה כתוב גם במסמך עצמו.');
        await shot(page, 'handover-details');
      } else await expect(details.locator('[data-handover-partial]')).toHaveCount(0);
    }
  });
});
