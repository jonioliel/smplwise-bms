import { test, expect, type Route } from '@playwright/test';
import { installMaintenanceMock } from './maintenance-mocks';
import { url } from './tickets-mocks';

// RULES-DEVICES-2830 (docs/changes/RULES-DEVICES-2830.md), mocked answers, desktop, tablet and phone: a rule says how many devices of its scope are not
// open to the reader, in the list and in the editor; a rule about devices alone does not read as a rule of the whole site; a save sends what the
// editor was given and never the count. The server's side: tests/test_rules_devices_2830.py.
//   SW_BASE_URL=http://127.0.0.1:4391/ npx playwright test tests/evidence-rules-devices-2830.spec.ts --workers=1

const json = (r: Route, body: unknown) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
const SCOPE = { site_ids: [], building_ids: [], floor_ids: [], zone_ids: [], camera_ids: [] };
const rule = (id: string, name: string, entities: string[], hidden?: number) => ({
  id, name, description: '', enabled: true, owner: 'local', ha_automation_id: null, trigger: { types: ['person'], sources: [], severity_min: 'info' },
  scope: { ...SCOPE, entity_ids: entities }, window: { days: [], from: null, to: null }, cooldown_s: 300, actions: [{ kind: 'notify', message: 'x' }], revision: 3,
  created_by_username: 'admin', updated_by_username: 'admin', created_at: '2026-12-01T10:00:00Z', updated_at: '2026-12-20T10:00:00Z', last_fired_at: null,
  ...(hidden ? { hidden_entities: hidden } : {}), alerts: { total: 0, open: 0 },
});

test('RULES-DEVICES-2830: a rule says that it covers a device that is not open to the reader', async ({ page }) => {
  const sent: Record<string, unknown>[] = [];
  await installMaintenanceMock(page, { extraPerms: ['rules.manage', 'events.read', 'events.ack', 'map.read', 'video.live'] });
  const rules = [rule('r-one', 'דלת בלילה', ['binary_sensor.a'], 1), rule('r-only', 'דלת המחסן', [], 2), rule('r-seen', 'דלת הלובי', ['binary_sensor.a', 'binary_sensor.b']), rule('r-all', 'כל האתר', [])];
  await page.route('**/api/v1/cameras', (r) => json(r, { cameras: [] }));
  await page.route('**/api/v1/sites?tree=true', (r) => json(r, { sites: [], can_create_site: false }));
  await page.route('**/api/v1/rules**', (r) => {
    const req = r.request();
    const p = new URL(req.url()).pathname.replace(/^.*\/api\/v1\//, '');
    if (req.method() !== 'GET') sent.push(req.postDataJSON() as Record<string, unknown>);
    if (p === 'rules/alerts') return json(r, { alerts: [], unacked: 0 });
    if (p === 'rules') return json(r, { rules, types: ['person'], sources: ['ha'], action_kinds: ['notify'], days: ['sun'] });
    return json(r, rules.find((x) => p.endsWith(x.id)) ?? rules[0]);
  });
  await page.goto('about:blank');
  await page.goto(url('/investigate/rules'));
  const row = (name: string) => page.locator('investigate-rules [data-rule-row]', { hasText: name });
  await expect(row('דלת בלילה')).toContainText('התקן אחד · התקן נוסף שאינו פתוח לך', { timeout: 30_000 });
  await expect(row('דלת המחסן')).toContainText('2 התקנים נוספים שאינם פתוחים לך');
  await expect(row('דלת הלובי')).toContainText('2 התקנים');
  for (const name of ['דלת בלילה', 'דלת המחסן', 'דלת הלובי']) await expect(row(name)).not.toContainText('כל המתקן');
  await expect(row('כל האתר')).toContainText('כל המתקן');

  await row('דלת בלילה').locator('[data-rule-edit]').click();
  const dialog = page.locator('investigate-rules [data-rule-dialog]');
  await expect(dialog.locator('[data-rule-hidden-devices]')).toHaveText('התקן נוסף שאינו פתוח לך · שמירת החוק לא תשנה זאת');
  await dialog.locator('[data-rule-save]').click();
  await expect(dialog).toHaveCount(0);
  expect((sent[0].scope as { entity_ids: string[] }).entity_ids).toEqual(['binary_sensor.a']);
  expect(Object.keys(sent[0])).not.toContain('hidden_entities');
  expect(sent[0].shown, 'a save says what the editor was given').toEqual({ camera_ids: [], entity_ids: ['binary_sensor.a'] });

  await row('דלת הלובי').locator('[data-rule-edit]').click();
  await expect(dialog.locator('[data-rule-name]')).toBeVisible();
  await expect(dialog.locator('[data-rule-hidden-devices]')).toHaveCount(0);
});

test('RULES-DEVICES-2830: a save that is refused because the rule changed meanwhile is said in the open editor', async ({ page }) => {
  await installMaintenanceMock(page, { extraPerms: ['rules.manage', 'events.read', 'events.ack', 'map.read', 'video.live'] });
  let reads = 0;
  await page.route('**/api/v1/cameras', (r) => json(r, { cameras: [] }));
  await page.route('**/api/v1/sites?tree=true', (r) => json(r, { sites: [], can_create_site: false }));
  await page.route('**/api/v1/rules**', (r) => {
    const p = new URL(r.request().url()).pathname.replace(/^.*\/api\/v1\//, '');
    if (r.request().method() !== 'GET')
      return r.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ code: 'stale_revision', user_message: 'החוק השתנה בינתיים; טען מחדש.', retryable: false, correlation_id: 'x', details: {} }) });
    if (p === 'rules/alerts') return json(r, { alerts: [], unacked: 0 });
    reads += 1;
    return json(r, { rules: [rule('r-one', 'דלת בלילה', ['binary_sensor.a'])], types: ['person'], sources: ['ha'], action_kinds: ['notify'], days: ['sun'] });
  });
  await page.goto('about:blank');
  await page.goto(url('/investigate/rules'));
  await page.locator('investigate-rules [data-rule-edit]').click({ timeout: 30_000 });
  const dialog = page.locator('investigate-rules [data-rule-dialog]');
  await dialog.locator('[data-rule-name]').fill('דלת בלילה, שם חדש');
  const before = reads;
  await dialog.locator('[data-rule-save]').click();
  await expect.poll(() => reads, { message: 'the list is read again' }).toBeGreaterThan(before);
  await expect(dialog.locator('[data-rule-save]')).toBeEnabled();
  await expect(dialog.locator('.err')).toContainText('החוק השתנה בינתיים');
  await expect(dialog.locator('[data-rule-name]')).toHaveValue('דלת בלילה, שם חדש');
});
