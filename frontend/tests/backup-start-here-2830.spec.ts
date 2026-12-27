import { expect, test, type Page } from '@playwright/test';
import { MB, backup, json, noSideScroll, open, screen, shot, type World } from './helpers/backup-world';

// BACKUP-START-HERE-2830: "it is meant, start from here" beside the mark of missing measurements (mocked).
//   SW_BASE_URL=http://127.0.0.1:5262/ npx playwright test tests/backup-start-here-2830.spec.ts --workers=1

type Row = ReturnType<typeof backup>;
const row = (name: string, day: string, over: object = {}): Row => ({ ...backup(name, 40 * MB), created_at: `2026-12-${day}T03:00:00Z`, ...over });
const GAP = { missing_parts: ['energy'] };

async function openGap(page: Page, after: string[] | number, over: Partial<World> = {}) {
  const sent: unknown[] = [];
  const w: World = await open(page, { rows: [row('auto-daily-20261225-030000.zip', '25', GAP), row('auto-daily-20261224-030000.zip', '24')], ...over, more: async (route, p, method) => {
    if (p !== 'backups' || method !== 'POST') return false;
    sent.push(route.request().postDataJSON());
    if (typeof after === 'number') await json(route, { code: 'backup_no_space', user_message: 'server: no space', retryable: false, correlation_id: 'mock', details: {} }, after);
    else {
      const made = row('manual-20261225-060000.zip', '26', { kind: 'manual', missing_parts: after });
      w.rows = [made, ...(w.rows ?? [])];
      await json(route, made, 201);
    }
    return true;
  } });
  return { w, sent };
}
const button = (page: Page) => screen(page).locator('[data-start-here]');

test('the last backup misses measurements: it is meant, a new backup is made and the button is gone', async ({ page }) => {
  const { sent } = await openGap(page, []);
  await expect(button(page)).toHaveCount(1);
  await noSideScroll(page);
  await button(page).evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await shot(page, 'start-here-row');
  await button(page).click();
  const dialog = screen(page).locator('[data-start-here-dialog]');
  await expect(dialog).toContainText('יישמר עוד 30 יום');
  await shot(page, 'start-here-dialog');
  await dialog.locator('[data-start-here-go]').click();
  await expect(screen(page).locator('[data-backup-msg]')).toContainText('מעכשיו משווים אליו');
  await expect(button(page)).toHaveCount(0);
  expect(sent).toHaveLength(1);
  expect(sent[0]).toMatchObject({ start_here: true });
});

test('the measurements could not be read at all: no success, and the button stays', async ({ page }) => {
  await openGap(page, ['energy']);
  await button(page).click();
  await screen(page).locator('[data-start-here-go]').click();
  await expect(screen(page).locator('[data-backup-error]')).toContainText('לא התחלנו מכאן');
  await expect(screen(page).locator('[data-backup-msg]')).toHaveCount(0);
  await expect(button(page)).toHaveCount(1);
  await shot(page, 'start-here-unread');
});

test('a refusal stays in the dialog, and nothing changed', async ({ page }) => {
  await openGap(page, 507);
  await button(page).click();
  await screen(page).locator('[data-start-here-go]').click();
  await expect(screen(page).locator('[data-start-here-error]')).toContainText('server: no space');
  await expect(screen(page).locator('[data-start-here-dialog]')).toHaveCount(1);
});

test('the answer was lost: a second press is the same request, and there is one new backup', async ({ page }) => {
  const { w, sent } = await openGap(page, []);
  const answer = w.more;
  let lost = 0;
  w.more = async (route, p, method) => {
    if (p !== 'backups' || method !== 'POST' || lost) return (await answer?.(route, p, method)) ?? false;
    lost += 1;
    sent.push(route.request().postDataJSON());
    await route.abort('connectionreset');
    return true;
  };
  await button(page).click();
  const go = screen(page).locator('[data-start-here-go]');
  await go.click();
  await expect(screen(page).locator('[data-start-here-error]')).toBeVisible();
  await go.click();
  await expect(button(page)).toHaveCount(0);
  const ids = sent.map((b) => (b as { request_id?: string }).request_id);
  expect(ids).toHaveLength(2);
  expect(ids[0]).toMatch(/^[A-Za-z0-9-]{16,64}$/);
  expect(ids[1]).toBe(ids[0]);
});

test('only the last whole backup that was made here offers it', async ({ page }) => {
  await openGap(page, [], { rows: [row('upload-20261225-040000.zip', '27', { kind: 'upload', ...GAP }), row('auto-pre-upgrade-20261225-030000.zip', '26', { kind: 'auto-pre-upgrade', without_files: true, ...GAP }),
    row('auto-daily-20261225-030000.zip', '25'), row('auto-daily-20261224-030000.zip', '24', GAP)] });
  await expect(screen(page).locator('[data-backup-missing-parts]')).toHaveCount(3);
  await expect(button(page)).toHaveCount(0);
});

test('how long the older backup is kept is a setting, and the question tells it', async ({ page }) => {
  const saved: unknown[] = [];
  const { w } = await openGap(page, [], { settings: { 'backup.measurements_hold_days': 7 } });
  const gap = w.more;
  w.more = async (route, p, method) => {
    if (p !== 'settings' || method !== 'PATCH') return (await gap?.(route, p, method)) ?? false;
    const body = route.request().postDataJSON() as Record<string, unknown>;
    saved.push(body);
    await json(route, { settings: { 'ui.design': 'a', ...body }, can_edit: true });
    return true;
  };
  const days = screen(page).locator('[data-backup-hold-days]');
  await expect(days).toHaveValue('7');
  await button(page).click();
  await expect(screen(page).locator('[data-start-here-dialog]')).toContainText('יישמר עוד 7 ימים');
  await screen(page).locator('[data-start-here-dialog] sw-button[variant="ghost"]').click();
  await days.fill('400');
  await days.blur();
  await expect(screen(page).locator('[data-backup-error]')).toContainText('בין 7 ל־365');
  await expect(days).toHaveValue('7');
  await days.fill('60');
  await days.blur();
  await expect.poll(() => saved).toEqual([{ 'backup.measurements_hold_days': 60 }]);
  await shot(page, 'start-here-setting');
});

test('the settings did not load: the question promises no number of days', async ({ page }) => {
  const rows = [row('auto-daily-20261225-030000.zip', '25', GAP), row('auto-daily-20261224-030000.zip', '24')];
  await open(page, { rows, more: async (route, p) => {
    if (p !== 'settings') return false;
    await json(route, { code: 'internal', user_message: 'server: settings', retryable: false, correlation_id: 'mock', details: {} }, 500);
    return true;
  } });
  await button(page).click();
  const dialog = screen(page).locator('[data-start-here-dialog]');
  await expect(dialog).toContainText('יישמר כמספר הימים שנקבע בהגדרות');
  await expect(dialog).not.toContainText('30');
});

test('while the backup is made the dialog says that it can take long', async ({ page }) => {
  const { w } = await openGap(page, []);
  const answer = w.more;
  let go = () => {};
  const held = new Promise<void>((ok) => { go = ok; });
  w.more = async (route, p, method) => {
    if (p === 'backups' && method === 'POST') await held;
    return (await answer?.(route, p, method)) ?? false;
  };
  await button(page).click();
  await screen(page).locator('[data-start-here-go]').click();
  await expect(screen(page).locator('[data-start-here-busy]')).toContainText('יכול לקחת כמה דקות');
  await shot(page, 'start-here-busy');
  go();
  await expect(screen(page).locator('[data-start-here-dialog]')).toHaveCount(0);
});

test('English: the button and the question', async ({ page }) => {
  await openGap(page, [], { lang: 'en' });
  await expect(button(page)).toHaveText('This is intended, start from here');
  await button(page).click();
  await expect(screen(page).locator('[data-start-here-dialog]')).toContainText('kept for another 30 days');
  await noSideScroll(page);
  await shot(page, 'start-here-english');
});
