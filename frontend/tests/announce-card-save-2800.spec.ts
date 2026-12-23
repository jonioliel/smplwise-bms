import { test, expect, type Page, type Route } from '@playwright/test';
import { PERMS, installCastMock } from './cast-mocks';

// ANNOUNCE-CARD-SAVE-2800 (invented names; nothing is sent to any device): Settings > multimedia > announcements saves every change at once, so a second change
// often comes while the first is on its way. The two are both kept, whatever the order of the answers, and the screen shows what was chosen last.
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/announce-card-save-2800.spec.ts
// The server below does not depend on speed: it holds the answer to a change until a later request was answered. When none comes (the page
// waits for the answer first) it answers after `HOLD` ms.

const HOLD = 250;
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
interface Target { key: string; area_id: string | null; device_key: string | null }

type Which = (body: Record<string, unknown>) => boolean;
async function open(page: Page, opts: { fail?: Which; silent?: Which } = {}) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await installCastMock(page, { perms: [...PERMS.admin, 'media.announce'] });
  const cfg = {
    enabled: true, engine: 'tts.demo_engine', engine_kind: 'local', cloud_enabled: false, cloud_key_set: false, emergency_languages: ['he'], language: 'he', devices: [] as string[], max_per_minute: 6, max_text: 200, cooldown_s: 5,
    volume: null, pause_music: false,
    quiet: { enabled: false, from: '22:00', to: '07:00', days: ['sun', 'mon'], mode: 'suppress', night_volume: null },
    notify: { enabled: false, scope: 'area', ref: '', categories: [] as string[], min_severity: 'alert' },
    screens: { enabled: true, default_on: true, seconds: 30, critical_seconds: 180, poll_s: 5, targets: [{ key: 'board:b1', area_id: null, device_key: null }] as Target[] },
  };
  const answer = () => {
    const c = JSON.parse(JSON.stringify(cfg)) as typeof cfg;
    const t = c.screens.targets.find((x) => x.key === 'board:b1');
    return {
      config: c, engines: ['tts.demo_engine'], history: [], templates: [],
      speakers: [['sp-1', 'רמקול סלון', 'living', 'סלון'], ['sp-2', 'רמקול מטבח', 'kitchen', 'מטבח']].map(([key, name, area_id, area_name]) => (
        { key, name, kind: 'speaker', floor_name: 'קומת קרקע', area_id, area_name, allowed: c.devices.includes(key) })),
      screen_options: { screens: [{ key: 'board:b1', kind: 'board', name: 'לוח הלובי', area_id: t?.area_id ?? null, device_key: t?.device_key ?? null, allowed: !!t }], devices: [{ key: 'tv-1', name: 'טלוויזיה סלון', area_id: 'living' }] },
    };
  };
  const seen = { puts: [] as Record<string, unknown>[], open: 0, most: 0 };
  let release: (() => void) | null = null; // the answer that is held now
  const held = () => new Promise<void>((done) => {
    const mine = () => { clearTimeout(timer); if (release === mine) release = null; done(); };
    const timer = setTimeout(mine, HOLD);
    release = mine;
  });
  /** Answers now when an older answer is held, and lets that one go after it; otherwise this one is held. */
  const inReverse = async (route: Route, body: unknown, status = 200) => {
    seen.open += 1;
    seen.most = Math.max(seen.most, seen.open);
    const older = release;
    if (!older) await held();
    await json(route, body, status);
    seen.open -= 1;
    if (older) setTimeout(older, 60);
  };
  await page.route(/\/api\/v1\/announcements(\/|\?|$)/, async (route) => {
    const req = route.request();
    const p = new URL(req.url()).pathname.replace(/^.*\/api\/v1\/announcements\/?/, '');
    if (p === 'config' && req.method() === 'PUT') {
      const body = JSON.parse(req.postData() as string) as Record<string, unknown>;
      seen.puts.push(body);
      if (opts.silent?.(body)) return; // never answered, never stored
      if (opts.fail?.(body)) return inReverse(route, { code: 'server_error', message: 'boom' }, 500);
      for (const [k, v] of Object.entries(body)) {
        const now = (cfg as Record<string, unknown>)[k];
        (cfg as Record<string, unknown>)[k] = v && typeof v === 'object' && !Array.isArray(v) ? { ...(now as object), ...v } : v;
      }
      return inReverse(route, { changed: Object.keys(body), ...answer() });
    }
    if (p === 'config') return json(route, answer());
    if (p === 'areas') return json(route, { enabled: true, max_text: 200, areas: [], templates: [], languages: ['he', 'en'], default_language: 'he', emergency_languages: ['he'], quiet_mode: 'suppress' });
    return json(route, {});
  });
  await page.goto('/?design=a#/system/multimedia?tab=announce');
  const card = page.locator('sw-app system-multimedia system-announcements');
  await expect(card.locator('[data-announce-screens]')).toBeVisible({ timeout: 30_000 }); // the first load of the page
  return { card, cfg, seen };
}

test('a room and at once a media screen: both are kept, also when the answers come in reverse', async ({ page }) => {
  const { card, cfg, seen } = await open(page);
  const row = card.locator('[data-announce-screen="board:b1"]');
  await row.locator('[data-announce-screen-area]').selectOption('living');
  await row.locator('[data-announce-screen-device]').selectOption('tv-1');
  await expect(card.locator('.ok')).toBeVisible();
  await expect.poll(() => cfg.screens.targets).toEqual([{ key: 'board:b1', area_id: 'living', device_key: 'tv-1' }]);
  await expect(row.locator('[data-announce-screen-area]')).toHaveValue('living');
  await expect(row.locator('[data-announce-screen-device]')).toHaveValue('tv-1');
  expect(seen.most, 'one save at a time').toBe(1);
});

test('one field twice: the later number stays on the screen, and an older answer does not bring back the first', async ({ page }) => {
  const { card, cfg, seen } = await open(page);
  const seconds = card.locator('[data-announce-screens-seconds]');
  const shown = await seconds.evaluateHandle((el) => {
    const seenValues: string[] = [];
    const timer = setInterval(() => { const v = (el as HTMLInputElement).value; if (seenValues.at(-1) !== v) seenValues.push(v); }, 5);
    return { seenValues, stop: () => clearInterval(timer) };
  });
  for (const v of ['45', '60']) {
    await seconds.fill(v);
    await seconds.press('Enter');
  }
  await expect.poll(() => cfg.screens.seconds).toBe(60);
  await expect.poll(() => seen.open).toBe(0);
  await expect(card.locator('.ok')).toBeVisible();
  await expect(seconds).toHaveValue('60');
  const values = await shown.evaluate((s) => { s.stop(); return s.seenValues; });
  expect(values.slice(values.lastIndexOf('60') + 1), 'nothing after the last choice').toEqual([]);
  expect(values.filter((v) => v === '60'), 'the last choice was never replaced').toHaveLength(1);
});

test('two speakers, one after the other: both are allowed', async ({ page }) => {
  const { card, cfg } = await open(page);
  for (const key of ['sp-1', 'sp-2']) await card.locator(`[data-announce-speaker="${key}"] [data-announce-allow]`).click();
  await expect.poll(() => [...cfg.devices].sort()).toEqual(['sp-1', 'sp-2']);
  for (const key of ['sp-1', 'sp-2']) await expect(card.locator(`[data-announce-speaker="${key}"] [data-announce-test]`)).toBeEnabled();
});

test('a change that was not saved does not take the next one with it, and the screen says so', async ({ page }) => {
  const { card, cfg, seen } = await open(page, { fail: (b) => (b.screens as { seconds?: number } | undefined)?.seconds === 45 });
  const seconds = card.locator('[data-announce-screens-seconds]');
  await seconds.fill('45');
  await card.locator('[data-announce-screens-poll]').fill('9'); // leaving the first field saves it
  await card.locator('[data-announce-screens-poll]').press('Enter');
  await expect.poll(() => cfg.screens.poll_s).toBe(9);
  await expect(card.locator('.err')).toContainText('השינויים האחרים נשמרו');
  await expect(card.locator('[data-announce-screens-poll]')).toHaveValue('9');
  await expect(seconds, 'the screen shows what is stored').toHaveValue('30');
  await expect(card.locator('.ok')).toHaveCount(0);
  expect(seen.puts).toHaveLength(2);
});

test('a change that gets no answer is given up after its time: the next one is saved, and the screen says so', async ({ page }) => {
  await page.clock.install();
  const { card, cfg, seen } = await open(page, { silent: (b) => (b.screens as { seconds?: number } | undefined)?.seconds === 45 });
  const seconds = card.locator('[data-announce-screens-seconds]');
  await seconds.fill('45');
  await card.locator('[data-announce-screens-poll]').fill('9');
  await card.locator('[data-announce-screens-poll]').press('Enter');
  await expect.poll(() => seen.puts.length).toBe(1);
  await page.clock.fastForward(21_000);
  await expect.poll(() => cfg.screens.poll_s).toBe(9);
  await expect(card.locator('.err')).toContainText('השינויים האחרים נשמרו');
  await expect(seconds).toHaveValue('30');
  await expect(card.locator('[data-announce-screens-poll]')).toHaveValue('9');
});

test('the only change was not saved: the reason alone, and the stored value', async ({ page }) => {
  const { card } = await open(page, { fail: () => true });
  const seconds = card.locator('[data-announce-screens-seconds]');
  await seconds.fill('45');
  await seconds.press('Enter');
  await expect(card.locator('.err')).toBeVisible();
  await expect(card.locator('.err')).not.toContainText('השינויים האחרים');
  await expect(seconds).toHaveValue('30');
});
