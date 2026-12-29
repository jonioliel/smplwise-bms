import { test, expect, type Page, type Route } from '@playwright/test';
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path, { join } from 'node:path';
import { TOKEN, lobbyFeed } from './notice-tv-fixtures';
import { digest, screen } from './bustimes-fixtures';

// FIX-UTIL3-2571 (third deep review, COMMS-UTILITIES): the screens' behaviour on the REAL components, bundled with esbuild and run on a
// mocked page (no backend, no dev server; every request is answered by the route table and recorded), as unit-fix-fe2-2570-ui.
//   CU3-03 the meter replacement (electricity, water): a preview first, an outlier needs the explicit confirmation;
//   CU3-07 the notice TV: a failed bus-times read keeps the reads going (backed off);
//   CU3-08 the alarm screen / the elevators screen: the last read is never shown as current when the link or the server is down;
//   CU3-37 the water meter card keeps its open alerts on a failed refresh.
// The bundle imports only modules that exist before the fix too, so the same spec run against the base fails test by test.
// Screenshots for the compare page with SW_SHOTS_DIR=<dir> (desktop + phone, light + dark).
//   npx playwright test -c playwright.unit.config.ts tests/unit-fix-util3-2571-ui.spec.ts

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ORIGIN = 'http://arx.test';
const LOADERS = { '.glb': 'empty', '.png': 'empty', '.jpg': 'empty', '.svg': 'text', '.css': 'text', '.woff2': 'empty', '.hdr': 'empty', '.ktx2': 'empty', '.wasm': 'empty' } as const;

test.use({ serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem' });

let bundled = '';
async function bundle(): Promise<string> {
  if (bundled) return bundled;
  const out = await build({
    stdin: {
      contents: [
        "import '../design/boot';",
        "import * as S from '../api/session';",
        "import '../electricity/meter-card';",
        "import '../water/meter-card';",
        "import '../screens/security-alarm';",
        "import '../screens/infra-elevators';",
        "import { DEMO_ALARM } from '../fixtures/alarm-demo';",
        "import { renderPreview } from '../insights/report-preview';",
        "import { render } from 'lit';",
        'Object.assign(window as unknown as Record<string, unknown>, { T: { S, DEMO_ALARM, renderPreview, render } });',
      ].join('\n'),
      resolveDir: path.join(HERE, '../src/shell'), loader: 'ts',
    },
    bundle: true, write: false, format: 'esm', platform: 'browser', target: 'es2022', tsconfig: path.join(HERE, '../tsconfig.json'), loader: LOADERS,
    define: { 'import.meta.env.BASE_URL': '"/app/"', 'import.meta.env.DEV': 'false', __ARX_BUILD__: '"test"' },
  });
  bundled = out.outputFiles[0].text;
  return bundled;
}

const PERMS = ['devices.read', 'devices.control', 'energy.view', 'energy.manage', 'water.view', 'water.manage', 'alarm.view', 'alarm.arm', 'alarm.disarm', 'alarm.bypass', 'system.configure'];
const ME = {
  user: { id: 'u-admin', username: 'admin', display_name: 'מנהל', source: 'ingress' }, channel: 'local', remote: null, active: true,
  bindings: [{ id: 'b1', role_id: 'system_admin', role_name: 'מנהל מערכת', scope_type: 'installation', scope_id: '*', scope_name: 'כל ההתקנה', effect: 'allow' }],
  permissions_installation: PERMS, permissions_any: PERMS, has_access: true, permission_revision: 1, permissions_fingerprint: 'fp', permissions_changed: false, bootstrap_state: 'done', mode: 'full',
};
const fail = (code: string, msg: string, status: number, details: Record<string, unknown> = {}) => ({ status, body: { code, user_message: msg, retryable: false, correlation_id: 'c', details } });

type Sent = { method: string; path: string; body: unknown };
type Answer = { status?: number; body?: unknown };
type Handler = (s: Sent) => Answer | undefined;

async function setup(page: Page, handler: Handler): Promise<Sent[]> {
  const sent: Sent[] = [];
  await page.routeWebSocket(/.*/, () => undefined);
  await page.route(`${ORIGIN}/**`, async (route: Route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.pathname === '/app/') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><html lang="he" dir="rtl"><head><title>t</title></head><body></body></html>' });
    const p = url.pathname.replace('/app/api/v1/', '') + url.search;
    let body: unknown = null;
    try {
      body = req.postDataJSON();
    } catch {
      body = null;
    }
    const s = { method: req.method(), path: p, body };
    if (p === 'me') return route.fulfill({ contentType: 'application/json', body: JSON.stringify(ME) });
    sent.push(s);
    const a = handler(s);
    if (a) return route.fulfill({ status: a.status ?? 200, contentType: 'application/json', body: JSON.stringify(a.body ?? {}) });
    return route.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ code: 'not_found', user_message: 'x', retryable: false, correlation_id: 'c', details: {} }) });
  });
  await page.goto(`${ORIGIN}/app/`);
  await page.addScriptTag({ content: await bundle(), type: 'module' });
  await page.waitForFunction(() => 'T' in window);
  await page.evaluate(async () => {
    await (window as unknown as { T: { S: { loadSession(): Promise<unknown> } } }).T.S.loadSession();
  });
  return sent;
}

async function mount(page: Page, tag: string, props: Record<string, unknown> = {}): Promise<void> {
  await page.evaluate(([t, p]) => {
    const el = document.createElement(t as string);
    Object.assign(el, p);
    document.body.append(el);
  }, [tag, props] as const);
}

const call = (page: Page, tag: string, method: string, ...args: unknown[]) =>
  page.evaluate(([t, m, a]) => (document.querySelector(t as string) as unknown as Record<string, (...x: unknown[]) => unknown>)[m as string](...(a as unknown[])), [tag, method, args] as const);

// ------------------------------------------------------------------------------------------------ CU3-03: electricity

const NOW = '2026-11-29T10:00:00Z';
const ELEC = {
  id: 'm1', display_name: 'לוח ראשי', source_kind: 'ha_entity', source_ref: 'sensor.main_energy', unit: 'kWh', device_id: null, device_name: null, entity_name: null,
  area_id: null, area_name: 'לובי', floor_id: null, floor_name: null, status: 'active', status_reason: null, max_kw: 100, revision: 3, created_at: '2026-01-01T00:00:00Z',
  retired_at: null, state: 'reporting', last_report_at: '2026-11-28T22:00:00Z', value_kwh: 9010, today_kwh: 12.5, month_kwh: 2930.4, accounts_count: 0, calibration: null,
  epochs: [{ id: 'e1', started_at: '2026-01-01T00:00:00Z', ended_at: null, start_reading_kwh: 0, end_reading_kwh: null, start_reading_wh: 0, end_reading_wh: null, reason: 'first', note: null }],
  used_in: [],
};
const ELEC_PV = {
  at: NOW, needs_confirm: true, undo_window_hours: 24, warnings: [{ code: 'outlier', at: null }],
  final: { effect: 'allocation', reason: 'replacement_final', from: '2026-11-28T22:00:00Z', to: NOW, last_reading_kwh: 9010, added_kwh: 340, typical_daily_kwh: 105.2, expected_kwh: 52.6 },
  start: { ratio: 1, reading_kwh: 0, shown_kwh: null, added_kwh: null, old_meter_shown: true },
};
const elecAnswer = (s: Sent): Answer | undefined => {
  if (s.method === 'GET' && s.path === 'energy/meters/m1') return { body: ELEC };
  if (s.method === 'GET' && s.path === 'energy/meters') return { body: { items: [ELEC], stale_after_minutes: 30 } };
  if (s.method === 'POST' && s.path === 'energy/meters/m1/replace/preview') return { body: ELEC_PV };
  if (s.method === 'POST' && s.path === 'energy/meters/m1/replace') {
    return (s.body as { confirm?: boolean }).confirm ? { body: { ...ELEC, revision: 4 } } : fail('replacement_needs_confirm', 'הקריאה הסופית חריגה לעומת הצריכה בימים האחרונים. בדקו אותה ואשרו את ההחלפה במפורש.', 409, { preview: ELEC_PV });
  }
  return undefined;
};
const SHOTS = process.env.SW_SHOTS_DIR || '';
/** The product's own font, so the words take the room they take in the system. */
async function productFont(page: Page) {
  const dir = path.join(HERE, '../public');
  const css = readFileSync(path.join(dir, 'fonts.css'), 'utf8').replace(/url\('\.\/(fonts\/[^']+)'\)/g, (_, f: string) => `url('data:font/woff2;base64,${readFileSync(path.join(dir, f)).toString('base64')}')`);
  await page.addStyleTag({ content: `${css}\nbody { font-family: Heebo, sans-serif; }` });
}
const posts = (sent: Sent[], p: string) => sent.filter((s) => s.method === 'POST' && s.path === p);

async function openWaterReplace(page: Page) {
  await mount(page, 'water-meter-card', { meterId: 'w1', canManage: true, canAck: true });
  await expect(page.locator('water-meter-card [data-epochs]')).toBeVisible();
  await call(page, 'water-meter-card', 'openDlg', 'replace');
  await page.locator('water-meter-card #wfr').fill('54.3');
  await page.locator('water-meter-card #wsr').fill('0');
}

async function openElecReplace(page: Page, final = '9350') {
  await mount(page, 'elec-meter-card', { meterId: 'm1', canManage: true });
  await expect(page.locator('elec-meter-card [data-meter-card="m1"]')).toBeVisible();
  await call(page, 'elec-meter-card', 'openReplace');
  await page.locator('elec-meter-card [data-replace-final]').fill(final);
  await page.locator('elec-meter-card [data-replace-start]').fill('0');
}

test.describe('CU3-03: the electricity meter replacement previews first and an outlier needs the explicit confirmation', () => {
  test('the first press previews (nothing replaced); the outlier is shown with a confirmation; then ONE replacement with confirm: true', async ({ page }) => {
    const sent = await setup(page, elecAnswer);
    await openElecReplace(page);
    await page.locator('elec-meter-card [data-replace-save]').click();
    await expect.poll(() => posts(sent, 'energy/meters/m1/replace/preview').length).toBe(1);
    expect(posts(sent, 'energy/meters/m1/replace')).toHaveLength(0);
    const pv = page.locator('elec-meter-card [data-replace-preview="confirm"]');
    await expect(pv).toBeVisible();
    await expect(pv.locator('[data-replace-warning="outlier"]')).toBeVisible();
    await expect(pv.locator('[data-replace-preview-main]')).toContainText('340');
    await expect(page.locator('elec-meter-card [data-replace-save]')).toHaveAttribute('disabled', '');
    await page.locator('elec-meter-card [data-replace-confirm]').click();
    await page.locator('elec-meter-card [data-replace-save]').click();
    await expect.poll(() => posts(sent, 'energy/meters/m1/replace').length).toBe(1);
    expect((posts(sent, 'energy/meters/m1/replace')[0].body as { confirm?: boolean; old_final_reading_kwh: number }).confirm).toBe(true);
  });

  test('a changed reading drops the preview: the next press previews again', async ({ page }) => {
    const sent = await setup(page, elecAnswer);
    await openElecReplace(page);
    await page.locator('elec-meter-card [data-replace-save]').click();
    await expect(page.locator('elec-meter-card [data-replace-preview]')).toBeVisible();
    await page.locator('elec-meter-card [data-replace-final]').fill('9020');
    await expect(page.locator('elec-meter-card [data-replace-preview]')).toHaveCount(0);
    await page.locator('elec-meter-card [data-replace-save]').click();
    await expect.poll(() => posts(sent, 'energy/meters/m1/replace/preview').length).toBe(2);
    expect(posts(sent, 'energy/meters/m1/replace')).toHaveLength(0);
  });
});

test.describe('METER-REPLACE-START-2800: the start reading is typed by a person, or taken from what the new meter shows', () => {
  test('electricity: an empty field, no replacement without it; one press takes the number shown now; the old number is said', async ({ page }) => {
    const sent = await setup(page, (s) => (s.method === 'GET' && s.path === 'energy/meters/m1' ? { body: { ...ELEC, new_meter_kwh: 12.5 } } : s.path.endsWith('/replace/preview') ? { body: { ...ELEC_PV, needs_confirm: false, warnings: [] } } : elecAnswer(s)));
    await mount(page, 'elec-meter-card', { meterId: 'm1', canManage: true });
    await expect(page.locator('elec-meter-card [data-meter-card="m1"]')).toBeVisible();
    await call(page, 'elec-meter-card', 'openReplace');
    const start = page.locator('elec-meter-card [data-replace-start]');
    await expect(start).toHaveValue('');
    await page.locator('elec-meter-card [data-replace-final]').fill('9010');
    await page.locator('elec-meter-card [data-replace-save]').click();
    await expect(page.locator('elec-meter-card [data-replace-error]')).toContainText('קריאת התחלה');
    expect(posts(sent, 'energy/meters/m1/replace/preview')).toHaveLength(0);
    await page.locator('elec-meter-card [data-replace-proposal]').click();
    await expect(start).toHaveValue('12.5');
    await expect(page.locator('elec-meter-card [data-replace-proposal]')).toHaveCount(0);
    await page.locator('elec-meter-card [data-replace-save]').click();
    await expect(page.locator('elec-meter-card [data-replace-old-shown]')).toBeVisible();
    expect(posts(sent, 'energy/meters/m1/replace/preview')[0].body).toMatchObject({ new_start_reading_kwh: 12.5 });
  });

  test('without a number of the new meter nothing is offered', async ({ page }) => {
    await setup(page, elecAnswer);
    await mount(page, 'elec-meter-card', { meterId: 'm1', canManage: true });
    await expect(page.locator('elec-meter-card [data-meter-card="m1"]')).toBeVisible();
    await call(page, 'elec-meter-card', 'openReplace');
    await expect(page.locator('elec-meter-card [data-replace-start]')).toHaveValue('');
    await expect(page.locator('elec-meter-card [data-replace-proposal]')).toHaveCount(0);
  });

  test('water: the same field and the same press, in cubic metres; a number far from the shown one is a warning', async ({ page }) => {
    const far = { ...WATER_PV, warnings: [{ code: 'start_jump', at: null }], start: { reading_l: 0, shown_l: 2500, added_l: 2500, old_meter_shown: false } };
    const sent = await setup(page, (s) => (s.method === 'GET' && s.path === 'infra/water/meters/w1' ? { body: { ...WATER, new_meter_l: 2500 } } : s.path.endsWith('/replace/preview') ? { body: far } : waterAnswer({ alertsDown: false })(s)));
    await mount(page, 'water-meter-card', { meterId: 'w1', canManage: true, canAck: true });
    await expect(page.locator('water-meter-card [data-epochs]')).toBeVisible();
    await call(page, 'water-meter-card', 'openDlg', 'replace');
    const save = page.locator('water-meter-card [data-meter-replace-dialog] [data-dialog-save]');
    await expect(page.locator('water-meter-card #wsr')).toHaveValue('');
    await save.click();
    expect(posts(sent, 'infra/water/meters/w1/replace/preview')).toHaveLength(0);
    await page.locator('water-meter-card [data-replace-proposal]').click();
    await expect(page.locator('water-meter-card #wsr')).toHaveValue('2.5');
    await page.locator('water-meter-card #wsr').fill('0');
    await save.click();
    await expect(page.locator('water-meter-card [data-replace-warning="start_jump"]')).toContainText('2.500');
    await expect(page.locator('water-meter-card [data-replace-confirm]')).toBeVisible();
  });
});

test.describe('METER-REPLACE-REFUSED-READING-2810: a final reading that is not counted is said before it is saved', () => {
  const warnings = [{ code: 'final_not_counted', at: null }];
  const kept = { effect: 'record', added_kwh: 0, typical_daily_kwh: null, expected_kwh: null };

  test('electricity: the amount, what the meter can measure, what to do, and a confirmation', async ({ page }) => {
    const over = { ...ELEC_PV, warnings, final: { ...ELEC_PV.final, ...kept, reason: 'implausible', not_counted_kwh: 500, possible_kwh: 90.05 } };
    const sent = await setup(page, (s) => (s.path.endsWith('/replace/preview') ? { body: over } : elecAnswer(s)));
    await openElecReplace(page, '9510');
    await page.locator('elec-meter-card [data-replace-save]').click();
    const pv = page.locator('elec-meter-card [data-replace-preview="confirm"]');
    await expect(pv.locator('[data-replace-preview-main]')).toContainText('היא גבוהה ב־500');
    await expect(pv.locator('[data-replace-preview-main]')).toContainText('90.05 קוט״ש');
    await expect(pv.locator('[data-replace-warning="final_not_counted"]')).toHaveText('ההפרש לא יחויב, והחשבון של התקופה יגיד את זה. אם הקריאה נכונה, העלו קודם את המגבלה של המונה, ואז היא תיספר.');
    await expect(page.locator('elec-meter-card [data-replace-save]')).toHaveAttribute('disabled', '');
    await pv.locator('[data-replace-confirm]').click();
    await page.locator('elec-meter-card [data-replace-save]').click();
    await expect.poll(() => posts(sent, 'energy/meters/m1/replace').length).toBe(1);
    expect(posts(sent, 'energy/meters/m1/replace')[0].body).toMatchObject({ confirm: true, seen: ['final_not_counted'] });
  });

  for (const [tag, path, final, open] of [
    ['elec-meter-card', 'energy/meters/m1/replace', '[data-replace-final]', (page: Page) => openElecReplace(page)],
    ['water-meter-card', 'infra/water/meters/w1/replace', '#wfr', openWaterReplace],
  ] as const) {
    test(`${tag}: the answer about a number that was changed meanwhile is not shown beside the new one`, async ({ page }) => {
      const sent = await setup(page, (s) => elecAnswer(s) ?? waterAnswer({ alertsDown: false })(s));
      let answer = () => {};
      const held = new Promise<void>((done) => { answer = done; });
      await open(page);
      await page.route(`**/${path}/preview`, async (r) => {
        await held;
        await r.fulfill({ contentType: 'application/json', body: JSON.stringify(tag === 'elec-meter-card' ? ELEC_PV : WATER_PV) });
      }, { times: 1 });
      const save = page.locator(`${tag} ${tag === 'elec-meter-card' ? '[data-replace-save]' : '[data-meter-replace-dialog] [data-dialog-save]'}`);
      await save.click();
      await page.locator(`${tag} ${final}`).fill('9999');
      const late = page.waitForResponse((r) => r.url().endsWith(`${path}/preview`));
      answer();
      await late;
      await expect(save).not.toHaveAttribute('disabled', '');
      await expect(page.locator(`${tag} [data-replace-preview]`)).toHaveCount(0);
      await save.click(); // asks again, about the new number
      await expect(page.locator(`${tag} [data-replace-preview]`)).toBeVisible();
      expect(posts(sent, `${path}/preview`)).toHaveLength(1);
      expect(posts(sent, path)).toHaveLength(0);
    });
  }

  // What was looked at by hand before: the whole question stands in the window, in both languages and in three sizes, and it can be answered there.
  for (const lang of ['he', 'en'] as const) {
    for (const [size, width, height] of [['desktop', 1440, 900], ['tablet', 820, 1180], ['phone', 390, 844]] as const) {
      for (const [tag, path] of [['elec-meter-card', 'energy/meters/m1/replace'], ['water-meter-card', 'infra/water/meters/w1/replace']] as const) {
        test(`the window of ${tag}, ${lang} ${size}: the title, the numbers, the reason and the confirmation are all inside it`, async ({ page }) => {
          const elec = tag === 'elec-meter-card';
          const over = elec
            ? { ...ELEC_PV, warnings, final: { ...ELEC_PV.final, ...kept, reason: 'implausible', not_counted_kwh: 500, possible_kwh: 90.05 } }
            : { ...WATER_PV, warnings, final: { ...WATER_PV.final, effect: 'record', reason: 'implausible', added_l: 0, typical_daily_l: null, expected_l: null, not_counted_l: 5000, possible_l: 920 } };
          await page.setViewportSize({ width, height });
          await page.emulateMedia({ reducedMotion: 'reduce' });
          const sent = await setup(page, (s) => (s.path === `${path}/preview` ? { body: over } : elecAnswer(s) ?? waterAnswer({ alertsDown: false })(s)));
          await productFont(page);
          await page.evaluate((l) => { document.documentElement.lang = l; document.documentElement.dir = l === 'he' ? 'rtl' : 'ltr'; }, lang);
          await page.locator(`html[data-lang-words="${lang}"]`).waitFor({ state: 'attached' });
          await (elec ? openElecReplace(page, '9510') : openWaterReplace(page));
          const card = page.locator(tag);
          const dialog = card.locator(elec ? 'sw-dialog:has([data-replace-final])' : '[data-meter-replace-dialog]');
          const save = dialog.locator(elec ? '[data-replace-save]' : '[data-dialog-save]');
          if (SHOTS) await page.screenshot({ path: join(SHOTS, `${elec ? 'electricity' : 'water'}-${size}-${lang}-1-asked.png`) });
          await save.click();
          const said = dialog.locator('[data-replace-preview="confirm"]');
          await expect(said).toBeVisible();
          await expect(said.locator('[data-replace-preview-main]')).toContainText(elec ? '500' : '5.000');
          await expect(said.locator('[data-replace-preview-main]')).toContainText(elec ? '90.05' : '0.920');
          expect(/[\u05d0-\u05ea]/.test((await said.innerText()))).toBe(lang === 'he');
          await page.evaluate(() => document.fonts.ready);
          await page.waitForTimeout(400); // the sheet of a phone has risen
          if (SHOTS) await page.screenshot({ path: join(SHOTS, `${elec ? 'electricity' : 'water'}-${size}-${lang}-2-said.png`) });
          for (const [what, part] of [['the title', dialog.getByRole('heading').first()], ['the first number', card.locator(elec ? '[data-replace-final]' : '#wfr')], ['what is said', said],
            ['the confirmation', said.locator('[data-replace-confirm]')], ['the key', save]] as const) {
            await expect(part, `${what} is in the window`).toBeInViewport({ ratio: 0.99 });
          }
          const wide = await said.evaluate((el) => [el, ...el.querySelectorAll('div, b')].filter((x) => x.scrollWidth > x.clientWidth + 1 && getComputedStyle(x).display !== 'inline').length);
          expect(wide, 'no words over the side of the window').toBe(0);
          await expect(save).toHaveAttribute('disabled', '');
          await said.locator('[data-replace-confirm]').click();
          await save.click();
          await expect.poll(() => posts(sent, path).length).toBe(1);
          expect(posts(sent, path)[0].body).toMatchObject({ confirm: true, seen: ['final_not_counted'] });
        });
      }
    }
  }

  test('electricity: after an unclear reading the amount is said, and a lower one has none', async ({ page }) => {
    let final: Record<string, unknown> = { ...ELEC_PV.final, ...kept, reason: 'counter_events', not_counted_kwh: 400.5, possible_kwh: null };
    await setup(page, (s) => (s.path.endsWith('/replace/preview') ? { body: { ...ELEC_PV, warnings, final } } : elecAnswer(s)));
    await openElecReplace(page, '9410.5');
    await page.locator('elec-meter-card [data-replace-save]').click();
    await expect(page.locator('elec-meter-card [data-replace-preview-main]')).toContainText('היא גבוהה ממנה ב־400.5');
    await expect(page.locator('elec-meter-card [data-replace-warning]')).toHaveText('ההפרש לא יחויב, והחשבון של התקופה יגיד את זה.');
    final = { ...ELEC_PV.final, ...kept, reason: 'below_counter', not_counted_kwh: null, possible_kwh: null };
    await page.locator('elec-meter-card [data-replace-final]').fill('9000');
    await page.locator('elec-meter-card [data-replace-save]').click();
    await expect(page.locator('elec-meter-card [data-replace-preview-main]')).toContainText('נמוכה מהקריאה האחרונה');
    await expect(page.locator('elec-meter-card [data-replace-warning]')).toHaveText('הקריאה הסופית לא תיספר. בדקו אותה.');
  });

  test('water: the same words in cubic metres', async ({ page }) => {
    const final = { ...WATER_PV.final, effect: 'record', reason: 'implausible', added_l: 0, typical_daily_l: null, expected_l: null, not_counted_l: 5000, possible_l: 920 };
    await setup(page, (s) => (s.path.endsWith('/replace/preview') ? { body: { ...WATER_PV, warnings, final } } : waterAnswer({ alertsDown: false })(s)));
    await mount(page, 'water-meter-card', { meterId: 'w1', canManage: true, canAck: true });
    await expect(page.locator('water-meter-card [data-epochs]')).toBeVisible();
    await call(page, 'water-meter-card', 'openDlg', 'replace');
    await page.locator('water-meter-card #wfr').fill('53.2');
    await page.locator('water-meter-card #wsr').fill('0');
    await page.locator('water-meter-card [data-meter-replace-dialog] [data-dialog-save]').click();
    await expect(page.locator('water-meter-card [data-replace-preview-main]')).toContainText('היא גבוהה ב־5.000 מ״ק');
    await expect(page.locator('water-meter-card [data-replace-preview-main]')).toContainText('0.920 מ״ק');
    await expect(page.locator('water-meter-card [data-replace-warning="final_not_counted"]')).toContainText('העלו קודם את המגבלה של המונה');
    await expect(page.locator('water-meter-card [data-replace-confirm]')).toBeVisible();
  });
});

// ------------------------------------------------------------------------------------------------ CU3-03 / CU3-37: water

const WATER = {
  id: 'w1', display_name: 'מונה ראשי עירוני', medium: 'water', kind: 'main', unit: 'L', device_name: null, area_id: null, area_name: 'לובי', floor_id: null, floor_name: null,
  status: 'active', status_reason: null, max_flow_lph: 4000, revision: 2, created_at: '2026-01-01T00:00:00Z', retired_at: null, muted_until: null, state: 'reporting',
  last_report_at: '2026-11-28T22:00:00Z', value_l: 48_213.4, today_l: 984, month_l: 21_430, source_ref: 'sensor.w1_water',
  epochs: [{ id: 'we1', started_at: '2026-01-01T00:00:00Z', ended_at: null, start_reading_l: 0, end_reading_l: null, reason: 'first', note: null }],
};
const WATER_PV = {
  at: NOW, needs_confirm: true, undo_window_hours: 24, warnings: [{ code: 'outlier', at: null }],
  final: { effect: 'allocation', reason: 'replacement_final', from: '2026-11-28T22:00:00Z', to: NOW, last_reading_l: 48_213.4, added_l: 6_000, typical_daily_l: 1_020, expected_l: 510 },
  start: { reading_l: 0, shown_l: null, added_l: null, old_meter_shown: true },
};
const ALERT = { id: 'ev1', meter_id: 'w1', kind: 'night_flow', severity: 'alarm', opened_at: '2026-11-29T02:10:00Z', closed_at: null, value: { lph: 42 }, ack_at: null, meter_name: WATER.display_name,
  meter_kind: 'main', area_name: 'לובי', floor_name: null, close_reason: null, suppressed: null, ack_by_display: null, can_ack: true, snoozed_until: null, can_snooze: true };

function waterAnswer(state: { alertsDown: boolean }) {
  return (s: Sent): Answer | undefined => {
    if (s.method === 'GET' && s.path === 'infra/water/meters/w1') return { body: WATER };
    if (s.method === 'GET' && s.path.startsWith('infra/water/events')) return state.alertsDown ? fail('unavailable', 'x', 503) : { body: { items: [ALERT], kpi: {} } };
    if (s.method === 'GET' && s.path === 'infra/water/meters/w1/manual-readings') return { body: { meter_id: 'w1', items: [] } };
    if (s.method === 'POST' && s.path === 'infra/water/meters/w1/replace/preview') return { body: WATER_PV };
    if (s.method === 'POST' && s.path === 'infra/water/meters/w1/replace') return (s.body as { confirm?: boolean }).confirm ? { body: { ...WATER, revision: 3 } } : fail('replacement_needs_confirm', 'x', 409, { preview: WATER_PV });
    return undefined;
  };
}

test.describe('CU3-03 / CU3-37: the water meter card', () => {
  test('the replacement previews first; the outlier needs the confirmation; then ONE replacement with confirm: true', async ({ page }) => {
    const sent = await setup(page, waterAnswer({ alertsDown: false }));
    await mount(page, 'water-meter-card', { meterId: 'w1', canManage: true, canAck: true });
    await expect(page.locator('water-meter-card [data-epochs]')).toBeVisible();
    await call(page, 'water-meter-card', 'openDlg', 'replace');
    await page.locator('water-meter-card #wfr').fill('54.3');
    await page.locator('water-meter-card #wsr').fill('0');
    await page.locator('water-meter-card [data-meter-replace-dialog] [data-dialog-save]').click();
    await expect.poll(() => posts(sent, 'infra/water/meters/w1/replace/preview').length).toBe(1);
    expect(posts(sent, 'infra/water/meters/w1/replace')).toHaveLength(0);
    await expect(page.locator('water-meter-card [data-replace-warning="outlier"]')).toBeVisible();
    await page.locator('water-meter-card [data-replace-confirm]').click();
    await page.locator('water-meter-card [data-meter-replace-dialog] [data-dialog-save]').click();
    await expect.poll(() => posts(sent, 'infra/water/meters/w1/replace').length).toBe(1);
    expect((posts(sent, 'infra/water/meters/w1/replace')[0].body as { confirm?: boolean }).confirm).toBe(true);
  });

  test('CU3-37: a failed refresh keeps the open leak alert on the card, marked as not refreshed', async ({ page }) => {
    const state = { alertsDown: false };
    await setup(page, waterAnswer(state));
    await mount(page, 'water-meter-card', { meterId: 'w1', canManage: true, canAck: true });
    await expect(page.locator('water-meter-card [data-alert="ev1"]')).toBeVisible();
    state.alertsDown = true;
    await call(page, 'water-meter-card', 'loadAlerts');
    await expect(page.locator('water-meter-card [data-alert="ev1"]')).toBeVisible();
    await expect(page.locator('water-meter-card [data-lists-stale]')).toBeVisible();
  });
});

// ------------------------------------------------------------------------------------------------ CU3-08: alarm and elevators

async function alarmSetup(page: Page, answer: { body: () => unknown; down: boolean }) {
  return setup(page, (s) => (s.method === 'GET' && s.path === 'alarm/panels' ? (answer.down ? fail('unavailable', 'x', 503) : { body: answer.body() }) : undefined));
}
const demoAlarm = (page: Page) => page.evaluate(() => JSON.parse(JSON.stringify((window as unknown as { T: { DEMO_ALARM: unknown } }).T.DEMO_ALARM)) as Record<string, unknown>);

test.describe('CU3-08: the alarm screen never shows the last read as current', () => {
  test('the platform link is down: "not current" on the hero and arming disabled; disarming stays (DISARM-NOT-CURRENT-FIX)', async ({ page }) => {
    const a = { body: () => ({}), down: false };
    await alarmSetup(page, a);
    const demo = await demoAlarm(page);
    a.body = () => ({ ...demo, sync: { connected: false } });
    await mount(page, 'security-alarm');
    await expect(page.locator('security-alarm [data-alarm-stale-note="link"]')).toBeVisible();
    await expect(page.locator('security-alarm .hero')).toHaveAttribute('data-alarm-stale', 'link');
    for (const b of await page.locator('security-alarm [data-arm]').all()) await expect(b).toHaveAttribute('disabled', '');
    await expect(page.locator('security-alarm [data-disarm]')).not.toHaveAttribute('disabled', '');
  });

  test('two failed reads in a row: "not current" (server); a good read clears it', async ({ page }) => {
    const a = { body: () => ({}), down: false };
    await alarmSetup(page, a);
    const demo = await demoAlarm(page);
    a.body = () => ({ ...demo, sync: { connected: true } });
    await mount(page, 'security-alarm');
    await expect(page.locator('security-alarm .hero')).toBeVisible();
    await expect(page.locator('security-alarm [data-alarm-stale-note]')).toHaveCount(0);
    a.down = true;
    await call(page, 'security-alarm', 'load', true);
    await expect(page.locator('security-alarm [data-alarm-stale-note]')).toHaveCount(0); // one miss is not yet "not current"
    await call(page, 'security-alarm', 'load', true);
    await expect(page.locator('security-alarm [data-alarm-stale-note="server"]')).toBeVisible();
    await expect(page.locator('security-alarm [data-alarm-stale-note="server"]')).toContainText(/אין קשר לשרת מאז \d{2}:\d{2}\./); // ALARM-SINCE-NOW-2850: a time, not "now"
    a.down = false;
    await call(page, 'security-alarm', 'load', true);
    await expect(page.locator('security-alarm [data-alarm-stale-note]')).toHaveCount(0);
  });
});

const ROLES = ['fault', 'fire_service', 'out_of_service', 'waiting'];
const lift = (id: string, name: string, state: string) => ({
  id, name, area_id: null, area_name: 'לובי', state, reason: state, partial: false, stale: false, since: '2026-11-29T08:00:00Z', roles: ROLES, extras: [],
  flags: { fault: state === 'fault', fire_service: false, out_of_service: false, waiting: state === 'waiting' }, history: [],
});

test('CU3-08: the elevators screen marks a failed refresh (the last answer stays, never as current)', async ({ page }) => {
  const st = { down: false };
  await setup(page, (s) => {
    if (s.method === 'GET' && s.path.startsWith('infra/elevators')) {
      return st.down ? fail('unavailable', 'x', 503) : { body: { elevators: [lift('e1', 'מעלית צפונית', 'waiting'), lift('e2', 'מעלית דרומית', 'fault')], summary: {}, stale: false, at: NOW } };
    }
    return undefined;
  });
  await mount(page, 'infra-elevators');
  await expect(page.locator('infra-elevators [data-elevators]')).toBeVisible();
  await expect(page.locator('infra-elevators [data-elevators-stale]')).toHaveCount(0);
  st.down = true;
  await call(page, 'infra-elevators', 'load');
  await expect(page.locator('infra-elevators [data-elevators-stale="server"]')).toBeVisible();
  await expect(page.locator('infra-elevators [data-elevators]')).toBeVisible();
});

// ------------------------------------------------------------------------------------------------ CU3-06: the report preview's coverage

test('CU3-06: the report preview says a section the state history does not cover - never "0 of 0"', async ({ page }) => {
  await setup(page, () => undefined);
  const got = await page.evaluate(() => {
    const T = (window as unknown as { T: { renderPreview: (m: unknown, o: unknown) => unknown; render: (t: unknown, el: HTMLElement) => void } }).T;
    const model = {
      v: 1, lang: 'he', month: '2026-09', zone: 'Asia/Jerusalem', from: 0, to: 1, generated: 1, sections: ['doors', 'waste'], omitted: [], digest: '', filename: 'r.pdf',
      data: {
        doors: { configured: true, total: { openings: 0, explained: 0, unexplained: 0, unverifiable: 0 }, ranking: [], doors: [], history_from: null, has_history: false },
        waste: { minutes: { empty_room: 30, after_hours: 0 }, top: [], anomalies: 0, anomaly_top: [], history_from: '2026-09-20T08:00:00Z', has_history: true },
      },
    };
    const el = document.createElement('div');
    document.body.append(el);
    T.render(T.renderPreview(model, { sections: ['doors', 'waste'], canDoors: true, canWaste: true, canManage: true }), el);
    return {
      doorsNone: !!el.querySelector('[data-sec="doors"] [data-history="none"]'),
      doorsTable: !!el.querySelector('[data-sec="doors"] table'),
      wastePartial: el.querySelector('[data-sec="waste"] [data-history="partial"]')?.textContent ?? '',
    };
  });
  expect(got.doorsNone).toBe(true);
  expect(got.doorsTable).toBe(false);
  expect(got.wastePartial).toContain('חלקי');
});

// ------------------------------------------------------------------------------------------------ CU3-07: the notice TV's bus times

test('CU3-07: one failed bus-times read does not stop the reads (the next one comes, backed off)', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-10-23T06:12:00Z') });
  const feed = lobbyFeed({ transit: screen({ layout: 'side', rows: 5 }) });
  let transitCalls = 0;
  await page.route(`${ORIGIN}/**`, async (route: Route) => {
    const url = new URL(route.request().url());
    if (url.pathname === '/b/notice-tv.html') {
      const html = readFileSync(path.join(HERE, '../notice-tv.html'), 'utf8').replace(/<script type="module" src="[^"]+"><\/script>/, '');
      return route.fulfill({ contentType: 'text/html', body: html });
    }
    if (url.pathname.endsWith('/api/v1/notices/display/lobby/transit')) {
      transitCalls += 1;
      return transitCalls === 1 ? route.fulfill({ status: 503, contentType: 'application/json', body: '{"code":"unavailable"}' }) : route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(digest({ layout: 'side', rows: 5 })) });
    }
    if (url.pathname.endsWith('/api/v1/notices/display/lobby')) {
      // the feed did not change: 304 after the first answer (the old restart of the bus-times reads came only with a new 200 document)
      if (route.request().headers()['if-none-match']) return route.fulfill({ status: 304 });
      return route.fulfill({ status: 200, contentType: 'application/json', headers: { ETag: `"${feed.board.version}"` }, body: JSON.stringify(feed) });
    }
    return route.fulfill({ status: 404, body: '' });
  });
  const out = await build({
    entryPoints: [path.join(HERE, '../src/notice-tv/main.ts')], bundle: true, write: false, format: 'esm', platform: 'browser', target: 'es2022',
    tsconfig: path.join(HERE, '../tsconfig.json'), loader: LOADERS, define: { 'import.meta.env.BASE_URL': '"/"', 'import.meta.env.DEV': 'false', __ARX_BUILD__: '"test"' },
  });
  await page.goto(`${ORIGIN}/b/notice-tv.html?board=lobby#t=${TOKEN}`);
  await page.addScriptTag({ content: out.outputFiles[0].text, type: 'module' });
  await expect.poll(() => transitCalls).toBe(1);
  for (let i = 0; i < 12 && transitCalls < 2; i++) await page.clock.runFor(30_000); // up to six minutes of TV time
  expect(transitCalls).toBeGreaterThanOrEqual(2);
});

// ------------------------------------------------------------------------------------------------ compare-page screenshots (SW_SHOTS_DIR only)

for (const scheme of ['light', 'dark'] as const) {
  for (const vp of [{ name: 'desktop', width: 1440, height: 900 }, { name: 'phone', width: 390, height: 844 }]) {
    test(`shots: ${vp.name} ${scheme}`, async ({ page }) => {
      test.skip(!SHOTS, 'SW_SHOTS_DIR not set');
      const fs = await import('node:fs');
      fs.mkdirSync(SHOTS, { recursive: true });
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
      const alarm = { body: () => ({}) as unknown, down: false };
      const water = waterAnswer({ alertsDown: false });
      const lifts = { down: false };
      const liftList = { elevators: [lift('e1', 'מעלית צפונית', 'waiting'), lift('e2', 'מעלית דרומית', 'fault')], summary: {}, stale: false, at: NOW };
      await setup(page, (s) => elecAnswer(s) ?? water(s) ?? (s.path === 'alarm/panels' ? { body: alarm.body() } : undefined)
        ?? (s.path.startsWith('infra/elevators') ? (lifts.down ? fail('unavailable', 'x', 503) : { body: liftList }) : undefined));
      const demo = await demoAlarm(page);
      alarm.body = () => ({ ...demo, sync: { connected: false } });
      await page.evaluate((dark) => {
        if (dark) document.documentElement.setAttribute('data-theme', 'dark');
        document.body.style.background = 'var(--sw-bg, Canvas)';
      }, scheme === 'dark');
      const shot = (name: string) => page.screenshot({ path: path.join(SHOTS, `${vp.name}-${scheme}-${name}.png`) });
      const clear = () => page.evaluate(() => { for (const el of [...document.body.children]) if (el.tagName.includes('-')) el.remove(); });
      // the electricity replacement: the first press (after the fix: the preview with the outlier warning)
      await openElecReplace(page);
      await page.waitForTimeout(300);
      await shot('elec-dialog');
      await page.locator('elec-meter-card [data-replace-save]').click();
      await page.waitForTimeout(500);
      await shot('elec-replace');
      await clear();
      // the water replacement
      await mount(page, 'water-meter-card', { meterId: 'w1', canManage: true, canAck: true });
      await expect(page.locator('water-meter-card [data-epochs]')).toBeVisible();
      await call(page, 'water-meter-card', 'openDlg', 'replace');
      await page.locator('water-meter-card #wfr').fill('54.3');
    await page.locator('water-meter-card #wsr').fill('0');
      await page.waitForTimeout(300);
      await shot('water-dialog');
      await page.locator('water-meter-card [data-meter-replace-dialog] [data-dialog-save]').click();
      await page.waitForTimeout(500);
      await shot('water-replace');
      await clear();
      // the alarm screen with the platform link down
      await mount(page, 'security-alarm');
      await expect(page.locator('security-alarm .hero')).toBeVisible();
      await page.waitForTimeout(400);
      await shot('alarm-link-down');
      await clear();
      // the elevators screen after a failed refresh
      await mount(page, 'infra-elevators');
      await expect(page.locator('infra-elevators [data-elevators]')).toBeVisible();
      lifts.down = true;
      await call(page, 'infra-elevators', 'load');
      await page.waitForTimeout(400);
      await shot('elevators-refresh-failed');
      await clear();
    });
  }
}
