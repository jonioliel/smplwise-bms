import { test, expect, type Locator, type Page } from '@playwright/test';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

// BUTTON-DISABLED-2830: arming the alarm and the one-click emergency announcement leave the screen only while their button is on. Both layers are
// checked apart: a press on the button (the element, components/sw-button.ts) and the screen's own function called while the button is off.
// The real screens, bundled with esbuild, on a mocked page (no backend, no dev server; nothing is armed or said anywhere); every request is
// recorded. The bundle imports only modules that exist before the fix too, so the same spec run against the base fails test by test.
//   npx playwright test -c playwright.unit.config.ts tests/unit-physical-press-2830.spec.ts
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ORIGIN = 'http://arx.test';
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
const DESK = { viewport: { width: 1440, height: 900 } };
const PANEL = 'alarm_control_panel.demo_house';
const PERMS = ['devices.read', 'alarm.view', 'alarm.arm', 'alarm.disarm', 'media.announce'];
const ME = {
  user: { id: 'u-1', username: 'user1', display_name: 'משתמש 1', source: 'ingress' }, channel: 'local', remote: null, active: true,
  bindings: [{ id: 'b1', role_id: 'operator', role_name: 'מפעיל', scope_type: 'installation', scope_id: '*', scope_name: 'כל ההתקנה', effect: 'allow' }],
  permissions_installation: PERMS, permissions_any: PERMS, has_access: true, permission_revision: 1, permissions_fingerprint: 'fp', permissions_changed: false, bootstrap_state: 'done', mode: 'full',
};
const FORM = {
  enabled: true, areas: [{ area_id: 'a1', name: 'לובי', floor_name: 'קרקע' }], max_text: 200, languages: ['he'], default_language: 'he', emergency_languages: ['he'], quiet_mode: 'suppress',
  templates: [{ id: 't1', kind: 'emergency', name: { he: 'פינוי' }, text: { he: 'נא לצאת' } }, { id: 't2', kind: 'emergency', name: { he: 'אש' }, text: { he: 'אש בבניין' } }],
};

test.use({ serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem' });

let bundled = '';
async function bundle(): Promise<string> {
  bundled ||= (await build({
    stdin: {
      contents: [
        "import '../design/boot';",
        "import * as S from '../api/session';",
        "import '../screens/security-alarm';",
        "import '../screens/devices-announce';",
        "import { DEMO_ALARM } from '../fixtures/alarm-demo';",
        'Object.assign(window as unknown as Record<string, unknown>, { T: { S, DEMO_ALARM } });',
      ].join('\n'),
      resolveDir: path.join(HERE, '../src/shell'), loader: 'ts',
    },
    bundle: true, write: false, format: 'esm', platform: 'browser', target: 'es2022', tsconfig: path.join(HERE, '../tsconfig.json'),
    loader: { '.glb': 'empty', '.png': 'empty', '.jpg': 'empty', '.svg': 'text', '.css': 'text', '.woff2': 'empty', '.hdr': 'empty', '.ktx2': 'empty', '.wasm': 'empty' },
    define: { 'import.meta.env.BASE_URL': '"/app/"', 'import.meta.env.DEV': 'false', __ARX_BUILD__: '"test"' },
  })).outputFiles[0].text;
  return bundled;
}

type Panel = Record<string, unknown>;
/** The page with one screen on it. `sent`: every command that left the page; the answer to a command is held until `release`. */
async function open(page: Page, tag: string, panel: Panel = {}, sync: Record<string, unknown> = { connected: true }) {
  const sent: string[] = [];
  let release = () => {};
  const held = new Promise<void>((done) => (release = done));
  let alarm: unknown = {};
  await page.routeWebSocket(/.*/, () => undefined);
  await page.route(`${ORIGIN}/**`, async (route) => {
    const req = route.request();
    const p = new URL(req.url()).pathname.replace('/app/api/v1/', '');
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (p === '/app/') return route.fulfill({ contentType: 'text/html; charset=utf-8', body: '<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>t</title></head><body></body></html>' });
    if (req.method() === 'POST' && /^(alarm|announcements)\b/.test(p)) {
      sent.push(`${p} ${JSON.stringify(req.postDataJSON()?.action ?? req.postDataJSON()?.template_id ?? '')}`);
      await held;
      return json(p.startsWith('alarm') ? { id: 'x1', entity_id: PANEL, action_id: 'arm', status: 'confirmed', error: null, expected_state: null, note: null } : { id: 'n1', status: 'sent', targets: 1, screens: 0 });
    }
    if (p === 'me') return json(ME);
    if (p === 'alarm/panels') return json(alarm);
    if (p === 'announcements/areas') return json(FORM);
    if (p === 'marker') return json({});
    return json({ code: 'not_found', user_message: 'x', retryable: false, correlation_id: 'c', details: {} }, 404);
  });
  await page.goto(`${ORIGIN}/app/`);
  await page.addScriptTag({ content: await bundle(), type: 'module' });
  await page.waitForFunction(() => 'T' in window);
  const demo = await page.evaluate(async () => {
    const { S, DEMO_ALARM } = (window as unknown as { T: { S: { loadSession(): Promise<unknown> }; DEMO_ALARM: { panels: Panel[] } } }).T;
    await S.loadSession();
    return JSON.parse(JSON.stringify(DEMO_ALARM)) as { panels: Panel[] };
  });
  // a person who arms without a code: the press itself is the command
  alarm = { ...demo, sync, panels: [{ ...demo.panels[0], state: 'disarmed', available: true, can: { arm: true, disarm: true, bypass: false }, code: { arm: 'none', disarm: 'pin', bypass: 'pin' }, ...panel }] };
  await page.evaluate((t) => document.body.append(document.createElement(t)), tag);
  return { sent, release: () => release() };
}

const box = async (l: Locator) => (await l.boundingBox())!;
/** A press on the empty part of the element and one on the label of the button drawn in it. */
async function press(page: Page, button: Locator, where: 'beside' | 'label', touch: boolean) {
  await button.scrollIntoViewIfNeeded();
  const host = await box(button);
  const inner = await box(button.locator('button'));
  const left = inner.x - host.x;
  const right = host.x + host.width - (inner.x + inner.width);
  if (where === 'beside') expect(Math.max(left, right), 'the element is wider than the button that is drawn').toBeGreaterThan(8);
  const x = where === 'label' ? inner.x + inner.width / 2 : left > right ? host.x + left / 2 : inner.x + inner.width + right / 2;
  const y = inner.y + inner.height / 2;
  if (touch) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
}
/** A later request was answered: a command that a press sent is in `sent` by then. */
const settled = (page: Page) => page.evaluate(async () => {
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  await fetch('/app/api/v1/marker');
});

test.describe('arming on a phone', () => {
  test.use(PHONE);
  const away = (page: Page) => page.locator('security-alarm [data-arm="arm_away"]');
  const armByCode = (page: Page, action: string) => page.evaluate((a) => {
    const el = document.querySelector('security-alarm') as unknown as { panel: unknown; start(p: unknown): void };
    el.start({ kind: 'panel', action: a, panel: el.panel, prompt: 'none', needsConfirm: false });
  }, action);

  test('the button is on: one press, one command', async ({ page }) => {
    const { sent, release } = await open(page, 'security-alarm');
    await expect(away(page)).not.toHaveAttribute('disabled');
    await press(page, away(page), 'label', true);
    await expect.poll(() => sent).toEqual([`alarm/panels/${PANEL}/actions "arm_away"`]);
    release();
    await expect(away(page)).not.toHaveAttribute('disabled');
    await settled(page);
    expect(sent).toHaveLength(1);
  });

  for (const [why, panel, sync] of [
    ['the state on the screen is not current', {}, { connected: false }],
    ['the panel is not available', { available: false }, { connected: true }],
    ['the panel is in this mode already', { state: 'armed_away' }, { connected: true }],
  ] as const) {
    for (const where of ['beside', 'label'] as const) {
      test(`${why}: a press (${where}) sends nothing`, async ({ page }) => {
        const { sent } = await open(page, 'security-alarm', panel, sync);
        await expect(away(page)).toHaveAttribute('disabled');
        await press(page, away(page), where, true);
        await settled(page);
        expect(sent).toEqual([]);
      });
    }
    test(`${why}: the function itself sends nothing`, async ({ page }) => {
      const { sent } = await open(page, 'security-alarm', panel, sync);
      await expect(away(page)).toHaveAttribute('disabled');
      await armByCode(page, 'arm_away');
      await settled(page);
      expect(sent).toEqual([]);
    });
  }

  for (const way of ['beside', 'label', 'function'] as const) {
    test(`a command is on its way: another mode is not sent (${way})`, async ({ page }) => {
      const { sent, release } = await open(page, 'security-alarm');
      await press(page, away(page), 'label', true);
      const home = page.locator('security-alarm [data-arm="arm_home"]');
      await expect(home).toHaveAttribute('disabled');
      if (way === 'function') await armByCode(page, 'arm_home');
      else await press(page, home, way, true);
      await settled(page);
      expect(sent).toEqual([`alarm/panels/${PANEL}/actions "arm_away"`]);
      release();
      await expect(home).not.toHaveAttribute('disabled'); // and it is back when the answer came
      await press(page, home, 'label', true);
      await expect.poll(() => sent.length).toBe(2);
    });
  }
});

for (const [size, use, touch] of [['phone', PHONE, true], ['desk', DESK, false]] as const) {
  test.describe(`the emergency announcement, ${size}`, () => {
    test.use(use);
    for (const way of ['beside', 'label', 'function'] as const) {
      test(`one press says it once, also when it is pressed again while it is sent (${way})`, async ({ page }) => {
        const { sent, release } = await open(page, 'devices-announce');
        const first = page.locator('devices-announce [data-announce-emergency-button="t1"]');
        await press(page, first, 'label', touch);
        await expect(first).toHaveAttribute('disabled');
        if (way === 'function') await page.evaluate(() => (document.querySelector('devices-announce') as unknown as { emergency(id: string): Promise<void> }).emergency('t1'));
        else await press(page, first, way, touch);
        await settled(page);
        expect(sent).toEqual(['announcements/emergency "t1"']);
        release();
        await expect(first).not.toHaveAttribute('disabled'); // the next one leaves as usual
        await press(page, page.locator('devices-announce [data-announce-emergency-button="t2"]'), 'label', touch);
        await expect.poll(() => sent).toEqual(['announcements/emergency "t1"', 'announcements/emergency "t2"']);
      });
    }
  });
}
