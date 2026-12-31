import { test, expect, type Page } from '@playwright/test';
import { mount, openForms, type Sent } from './helpers/form-page';

// WALL-ALARM-STATE-2870: the state of the alarm on the wall display and on the camera screen, as a small tag or as a large bar, and its setting.
//   npx playwright test -c playwright.unit.config.ts tests/unit-wall-alarm-2870.spec.ts --workers=1
// SW_SHOTS=<directory>: also a picture of every case.

test.use({ serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem', hasTouch: true });
test.describe.configure({ timeout: 120_000 });

type State = 'armed' | 'partial' | 'disarmed' | 'alarm' | 'offline';
type Shown = { show: 'chip' | 'bar'; name: string; state: State } | null;
const WORDS: Record<State, string> = { armed: 'דרוכה', partial: 'דרוכה חלקית', disarmed: 'מנוטרלת', alarm: 'אזעקה!', offline: 'אין קשר' };
const STATES = Object.keys(WORDS) as State[];
const NOW = '2026-12-28T18:40:00Z';
const SIZES = [['wall', 1920, 1080], ['wall-small', 1280, 800], ['tablet', 1024, 768], ['tablet-portrait', 800, 1280]] as const;
const SCREENS = ['sw-wall', 'kiosk-wall'] as const;
const SHOTS = process.env.SW_SHOTS;
const NAMES = ['כניסה ראשית', 'לובי', 'מסדרון קומה 2', 'חניון', 'אולם', 'חצר אחורית'];
const SCENES = ['entrance', 'lobby', 'corridor', 'parking', 'hall', 'backyard'];
const CONFIG = {
  cameras: [], scope: 'cameras', layout: 'auto', grid: 'auto', rotate_s: 0, stream: 'sub', strip: ['clock', 'date', 'health'], state_entities: [], show_map: false, theme: 'dark',
  alerts: { enabled: false, categories: [], min_severity: 'alert', ack_allowed: false, takeover_timeout_s: 120, sound: false },
  frame: { enabled: false, folder: null, idle_min: 10, interval_s: 30, fit: 'contain', clock: true, motion: 'none' },
  burn_in: { shift: false, dim_after_min: 0, dim_to: 1, shuffle_h: 0 }, schedule: { windows: [] as object[], wake_on_alert_severity: 'critical', wake_on_touch: true }, offline: { show_last_frame_s: 60, then: 'clock' },
};

/** A screen of a wall display; `server.alarm` is what the server answers now, 'down' = no answer. */
async function open(page: Page, tag: (typeof SCREENS)[number], [w, h]: readonly [number, number], first: Shown, more: { config?: object; alerts?: object[]; announcement?: object; display?: boolean; lang?: 'en' | 'ar' | 'ru' } = {}) {
  const server: { alarm: Shown | 'down'; asked: number } = { alarm: first, asked: 0 };
  await page.setViewportSize({ width: w, height: h });
  await page.addInitScript(([sw, sh]) => {
    Object.defineProperty(window.screen, 'width', { get: () => sw });
    Object.defineProperty(window.screen, 'height', { get: () => sh });
  }, [w, h] as const);
  await page.clock.install({ time: new Date(NOW) });
  const n = tag === 'sw-wall' ? 4 : 6;
  const cameras = NAMES.slice(0, n).map((name, i) => ({ id: `cam-${i}`, name, recorder_id: 'r', channel: i + 1, enabled: true, status: 'online', sort_order: i }));
  await openForms(page, ["import '../wall/sw-wall';", "import '../screens/kiosk-wall';", ...(more.lang ? ["import { ensureLangPack } from '../i18n/lang-packs';", 'Object.assign(window, { ensureLangPack });'] : [])], (s) => {
    if (s.path === 'wall/alarm') {
      server.asked += 1;
      return server.alarm === 'down' ? { status: 503, body: { code: 'busy', user_message: 'x', retryable: true, correlation_id: 'c', details: {} } } : { body: { poll_s: server.alarm ? 5 : 0, alarm: server.alarm } };
    }
    if (s.path === 'health/summary') return { body: { status: 'ok', items: [], checked_at: NOW, version: 'x' } };
    if (s.path === 'wall/config') return { body: { title: 'עמדת קבלה', area_id: null, floor_id: null, version: 1, config: { ...CONFIG, ...more.config }, cameras, server_time: NOW, zone: 'Asia/Jerusalem', alerts: more.alerts ?? [] } };
    if (s.path === 'cameras') return { body: { cameras, floors: [], rooms: [], recorder: null } };
    if (s.path === 'settings') return { body: { settings: {} } };
    if (s.path === 'wall/announcement') return { body: { announcement: more.announcement ?? null, poll_s: 0 } };
    return undefined;
  });
  await page.addStyleTag({ content: 'html,body{margin:0;block-size:100%} kiosk-wall{block-size:100dvh;box-sizing:border-box} *{animation-duration:0s!important;transition-duration:0s!important}' });
  await page.evaluate((display) => {
    const s = (window as unknown as { T: { S: { session: { me: Record<string, unknown> } } } }).T.S.session;
    s.me.wall = display ? { enabled: true, profile_version: 1, desktop: true, foldable_open: 'tablet' } : null;
  }, more.display ?? true);
  if (more.lang) await page.evaluate(async (lang) => {
    await (window as unknown as { ensureLangPack(l: string): Promise<boolean> }).ensureLangPack(lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, more.lang);
  await mount(page, tag, {});
  await expect(page.locator('sw-camera-tile')).not.toHaveCount(0); // a page of the display: in portrait not all of them
  return server;
}

/** What is cut, what leaves the screen, and whether anything scrolls. */
const fit = (page: Page) => page.evaluate(() => {
  const host = document.querySelector('sw-wall, kiosk-wall') as HTMLElement;
  const root = host.shadowRoot as ShadowRoot;
  const bad = [...root.querySelectorAll('.al, .al b, .albar, .alw b, .alw .unsure, .stat span, .place, h1, .clock, .exit, .strip, .band, .stats, .grid, .stat')].filter((x) => {
    const r = x.getBoundingClientRect();
    return r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1 || (!x.matches('.place, .grid') && x.scrollWidth > x.clientWidth + 2);
  }).map((x) => x.className || x.tagName);
  const tops = [...root.querySelectorAll('.strip > *, .chips > *, header > *:not(.spacer), .end > *, .albar, .stat')].map((x) => [x, x.getBoundingClientRect()] as const).filter(([, r]) => r.width > 0);
  const over = tops.flatMap(([a, ra], i) => tops.slice(i + 1).filter(([b, rb]) => !a.contains(b) && !b.contains(a) && Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left) > 1 && Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top) > 1).map(([b]) => `${a.className || a.tagName}/${b.className || b.tagName}`));
  return { bad, over, scroll: Math.max(document.documentElement.scrollWidth - innerWidth, document.documentElement.scrollHeight - innerHeight, host.scrollHeight - host.clientHeight) };
});

async function picture(page: Page, name: string): Promise<void> {
  if (!SHOTS) return;
  await page.evaluate((scenes) => {
    const root = (document.querySelector('sw-wall, kiosk-wall') as HTMLElement).shadowRoot as ShadowRoot;
    root.querySelectorAll('[data-wall-badge], [data-wall-lost]').forEach((x) => ((x as HTMLElement).style.display = 'none'));
    root.querySelectorAll('sw-camera-tile').forEach((t, i) => Object.assign(t, { live: false, cameraId: '', poster: '', state: 'live', scene: scenes[i] }));
  }, SCENES);
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
}

const NAME = 'אזעקה ראשית';
// first: the pictures of the light look, on a wall and on a tablet
for (const [size, w, h] of [SIZES[0], SIZES[2]]) for (const show of ['chip', 'bar'] as const) {
  test(`sw-wall ${size} ${show}, light: the five states are whole`, async ({ page }) => {
    const server = await open(page, 'sw-wall', [w, h], { show, name: NAME, state: 'disarmed' }, { config: { theme: 'light' } });
    await expect(page.locator('sw-wall[data-wall-theme="light"]')).toHaveCount(1);
    for (const state of STATES) {
      server.alarm = { show, name: NAME, state };
      await page.clock.runFor(6_000);
      await expect(page.locator(`[data-wall-alarm="${show}"]`)).toHaveAttribute('data-al', state);
      expect(await fit(page), state).toEqual({ bad: [], over: [], scroll: 0 });
      await picture(page, `light_${size}_${show}_${state}`);
    }
  });
}

for (const tag of SCREENS) for (const [size, w, h] of SIZES) for (const show of ['chip', 'bar'] as const) {
  test(`${tag} ${size} ${show}: the five states, whole on the screen and without scrolling`, async ({ page }) => {
    const server = await open(page, tag, [w, h], { show, name: NAME, state: 'armed' });
    const el = page.locator(`[data-wall-alarm="${show}"]`);
    const looks = new Set<string>();
    for (const state of STATES) {
      server.alarm = { show, name: NAME, state };
      await page.clock.runFor(6_000);
      await expect(el).toHaveAttribute('data-al', state);
      await expect(el.locator('b')).toHaveText(WORDS[state]);
      await expect(el).toContainText(NAME);
      if (show === 'bar' && state === 'offline') expect(await el.locator('.unsure').evaluate((x) => { const c = getComputedStyle(x); return [c.backgroundColor, c.paddingInlineStart, x.getBoundingClientRect().top === x.previousElementSibling?.getBoundingClientRect().top]; })).toEqual(['rgba(0, 0, 0, 0)', '0px', true]); // no style of the screen's own on it
      expect(await fit(page), state).toEqual({ bad: [], over: [], scroll: 0 });
      const look = await el.evaluate((x) => { const c = getComputedStyle(x); return [c.borderTopStyle, c.backgroundImage === 'none' ? 'plain' : 'stripes', c.backgroundColor, c.borderTopColor].join(); });
      expect(look.startsWith(state === 'offline' ? 'dashed,stripes' : 'solid,plain'), look).toBe(true);
      looks.add(look);
      await picture(page, `${tag === 'sw-wall' ? 'wall' : 'cameras'}_${size}_${show}_${state}`);
    }
    expect(looks.size).toBe(5);
    await expect(page.locator('[data-wall-alarm]')).toHaveCount(1); // one form at a time
  });
}

for (const tag of SCREENS) {
  test(`${tag}: a screen without the setting or the permission has nothing of the alarm`, async ({ page }) => {
    await open(page, tag, [1280, 800], null);
    await page.clock.runFor(8_000);
    await expect(page.locator('[data-wall-alarm]')).toHaveCount(0);
    expect(await page.evaluate(() => (document.querySelector('sw-wall, kiosk-wall') as HTMLElement).shadowRoot!.textContent)).not.toMatch(/אזעק|דרוכה|מנוטרל/);
    await picture(page, `${tag === 'sw-wall' ? 'wall' : 'cameras'}_no-permission`);
  });

  test(`${tag}: the server stops answering: "no connection", never the last state; it answers again: the state`, async ({ page }) => {
    const server = await open(page, tag, [1280, 800], { show: 'bar', name: NAME, state: 'armed' });
    const el = page.locator('[data-wall-alarm]');
    await expect(el).toHaveAttribute('data-al', 'armed');
    server.alarm = 'down';
    await page.clock.runFor(22_000);
    await expect(el).toHaveAttribute('data-al', 'offline');
    await expect(el).toContainText('לא ידוע אם היא דרוכה');
    server.alarm = { show: 'bar', name: NAME, state: 'disarmed' };
    await page.clock.runFor(6_000);
    await expect(el).toHaveAttribute('data-al', 'disarmed');
  });

  test(`${tag}: a long name is cut, the word is not; the setting is turned off: it is gone`, async ({ page }) => {
    const long = 'אזעקת בניין המשרדים הראשי, כניסה צפונית וחניון תחתון';
    const server = await open(page, tag, [1024, 768], { show: 'chip', name: long, state: 'partial' });
    await expect(page.locator('[data-wall-alarm] b')).toHaveText(WORDS.partial);
    expect(await fit(page)).toEqual({ bad: [], over: [], scroll: 0 });
    server.alarm = { show: 'bar', name: long, state: 'offline' };
    await page.clock.runFor(6_000);
    await expect(page.locator('[data-wall-alarm="bar"]')).toHaveCount(1);
    expect(await fit(page)).toEqual({ bad: [], over: [], scroll: 0 });
    server.alarm = null;
    await page.clock.runFor(6_000);
    await expect(page.locator('[data-wall-alarm]')).toHaveCount(0);
  });
}

const OTHER = { en: ['Partly armed', 'Not known if it is armed'], ar: ['مفعّل جزئيًا', 'لا يُعرف إن كان مفعّلًا'], ru: ['Частично на охране', 'Неизвестно, на охране ли она'] } as const;
for (const tag of SCREENS) for (const lang of ['en', 'ar', 'ru'] as const) {
  test(`${tag}: in ${lang} both forms are whole on a tablet`, async ({ page }) => {
    const server = await open(page, tag, [1024, 768], null, { lang });
    const el = page.locator('[data-wall-alarm]');
    await page.clock.runFor(2_000);
    const without = await fit(page);
    expect(without).toEqual({ bad: [], over: [], scroll: 0 });
    server.alarm = { show: 'chip', name: 'Main building', state: 'partial' };
    await page.clock.runFor(61_000);
    await expect(el.locator('b')).toHaveText(OTHER[lang][0]);
    expect(await fit(page)).toEqual(without);
    await picture(page, `${tag === 'sw-wall' ? 'wall' : 'cameras'}_${lang}_chip`);
    server.alarm = { show: 'bar', name: 'Main building', state: 'partial' };
    await page.clock.runFor(6_000);
    await expect(el.locator('b')).toHaveText(OTHER[lang][0]);
    expect(await fit(page)).toEqual(without);
    await picture(page, `${tag === 'sw-wall' ? 'wall' : 'cameras'}_${lang}_bar`);
    server.alarm = { show: 'bar', name: 'Main building', state: 'offline' };
    await page.clock.runFor(6_000);
    await expect(el).toContainText(OTHER[lang][1]);
    expect(await fit(page)).toEqual(without);
  });
}

for (const lang of [undefined, 'en', 'ar', 'ru'] as const) {
  test(`kiosk-wall: the labels of the counters are whole in ${lang ?? 'he'}, from a tablet to a wall`, async ({ page }) => {
    await open(page, 'kiosk-wall', [1024, 768], null, { lang });
    await page.clock.runFor(2_000);
    for (const [w, h] of [[1024, 768], [1100, 800], [1280, 800], [800, 1280], [1920, 1080]] as const) {
      await page.setViewportSize({ width: w, height: h });
      await page.clock.runFor(500);
      expect(await fit(page), `${w}x${h}`).toEqual({ bad: [], over: [], scroll: 0 });
      const lines = await page.locator('.stat span').evaluateAll((all) => all.map((x) => { const r = document.createRange(); r.selectNodeContents(x); return new Set([...r.getClientRects()].map((c) => Math.round(c.top))).size; }));
      expect(lines).toHaveLength(4);
      if (!lang || w === 1920) expect(lines, `${w}x${h}`).toEqual([1, 1, 1, 1]); // the second line is only where a label needs it
      else expect(Math.max(...lines), `${w}x${h}`).toBeLessThanOrEqual(2);
    }
    if (lang === 'en') {
      await page.setViewportSize({ width: 1024, height: 768 });
      await picture(page, 'cameras_en_labels');
    }
  });
}

test('the camera screen of a person without a wall display does not ask about the alarm', async ({ page }) => {
  const server = await open(page, 'kiosk-wall', [1280, 800], { show: 'chip', name: NAME, state: 'armed' }, { display: false });
  await page.clock.runFor(70_000);
  expect(server.asked).toBe(0);
  await expect(page.locator('[data-wall-alarm]')).toHaveCount(0);
});

test('an active alarm wakes a sleeping display; an armed one does not', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  // 28.12 is a Monday, 20:40 here: the display is awake from 08:00 to 09:00
  const server: { alarm: Shown } = { alarm: { show: 'chip', name: NAME, state: 'armed' } };
  await page.clock.install({ time: new Date(NOW) });
  const answer = (s: Sent) => {
    if (s.path === 'wall/alarm') return { body: { poll_s: 5, alarm: server.alarm } };
    if (s.path === 'health/summary') return { body: { status: 'ok', items: [], checked_at: NOW, version: 'x' } };
    if (s.path === 'wall/config') return { body: { title: 'עמדת קבלה', area_id: null, floor_id: null, version: 1, config: { ...CONFIG, schedule: { windows: [{ days: [1], from: '08:00', to: '09:00' }], wake_on_alert_severity: 'critical', wake_on_touch: true } }, cameras: [], server_time: NOW, zone: 'Asia/Jerusalem', alerts: [] } };
    if (s.path === 'wall/announcement') return { body: { announcement: null, poll_s: 0 } };
    return undefined;
  };
  await openForms(page, ["import '../wall/sw-wall';", "import '../screens/kiosk-wall';"], answer);
  await mount(page, 'sw-wall', {});
  await expect(page.locator('[data-wall-state="sleep"]')).toHaveCount(1);
  await page.clock.runFor(6_000);
  await expect(page.locator('[data-wall-state="sleep"]')).toHaveCount(1);
  server.alarm = { show: 'chip', name: NAME, state: 'alarm' };
  await page.clock.runFor(7_000);
  await expect(page.locator('[data-wall-alarm]')).toHaveAttribute('data-al', 'alarm');
});

// ---- a display that dims after a minute without a touch
const DIM = { ...CONFIG.burn_in, dim_after_min: 1, dim_to: 0.2 };
/** The opacity fades for 3 s of real time, which the page's clock does not move; the class changes at once. */
const strength = (page: Page, want: [string, boolean]) => expect.poll(() => page.locator('.wall').evaluate((x) => [getComputedStyle(x).opacity, x.classList.contains('dim')]), { timeout: 15_000 }).toEqual(want);

for (const show of ['bar', 'chip'] as const) {
  test(`a ringing alarm is never dimmed (${show}), and the dim is back when it ends`, async ({ page }) => {
    const server = await open(page, 'sw-wall', [1920, 1080], { show, name: NAME, state: 'armed' }, { config: { burn_in: DIM } });
    await strength(page, ['1', false]);
    await page.clock.runFor(70_000);
    await strength(page, ['0.2', true]); // armed: dimmed like everything else
    server.alarm = { show, name: NAME, state: 'alarm' };
    await page.clock.runFor(7_000);
    await expect(page.locator(show === 'bar' ? '.albar' : '[data-wall-alarm]')).toHaveAttribute('data-al', 'alarm');
    await strength(page, ['1', false]);
    await page.clock.runFor(130_000);
    await strength(page, ['1', false]);
    server.alarm = { show, name: NAME, state: 'disarmed' };
    await page.clock.runFor(7_000);
    await strength(page, ['0.2', true]);
  });
}

test('a critical alert is not dimmed while it holds the screen', async ({ page }) => {
  const alert = { id: 'c1', source: 's', category: 'safety', severity: 'critical', title: 'עשן בחדר חשמל', place: null, body: '', count: 1, first_at: NOW, last_at: NOW, camera_id: null };
  await open(page, 'sw-wall', [1920, 1080], null, { config: { burn_in: DIM, alerts: { ...CONFIG.alerts, enabled: true, categories: ['safety'] } }, alerts: [alert] });
  await page.clock.runFor(90_000);
  await expect(page.locator('[data-wall-takeover]')).toHaveCount(1);
  await strength(page, ['1', false]);
  await page.locator('sw-wall').evaluate((x) => { (x as unknown as { alerts: object[] }).alerts = []; }); // it was closed in the system
  await page.clock.runFor(1_000);
  await expect(page.locator('[data-wall-takeover]')).toHaveCount(0);
  await strength(page, ['0.2', true]);
});

test('an emergency announcement is not dimmed while it holds the screen', async ({ page }) => {
  const said = { id: 'a1', critical: true, until: new Date(Date.parse(NOW) + 90_000).toISOString(), texts: [{ language: 'he', text: 'נא לצאת מהבניין' }] };
  await open(page, 'sw-wall', [1920, 1080], null, { config: { burn_in: DIM }, announcement: said });
  await page.clock.runFor(70_000);
  await expect(page.locator('[data-wall-announcement]')).toHaveCount(1);
  await strength(page, ['1', false]);
  await page.clock.runFor(30_000);
  await expect(page.locator('[data-wall-announcement]')).toHaveCount(0);
  await strength(page, ['0.2', true]);
});

// ---- the setting
const PROFILE = {
  user_id: 'u1', username: 'lobby', display_name: 'lobby', title: 'עמדת קבלה', area_id: null, floor_id: null, enabled: true, remote_allowed: false, desktop: false, alarm_show: 'off', alarm_panel_id: null, version: 3,
  config: CONFIG, status: 'connected', connections: 1, last_seen_at: NOW, last_channel: 'local', created_at: NOW, updated_at: NOW, camera_names: [],
};
type Panel = { id: string; name: string; display_may_view: boolean };
async function drawer(page: Page, panels: Panel[], profile: object = {}) {
  const sent: Sent[] = [];
  await openForms(page, ["import '../screens/system-wall';"], (s) => {
    if (s.method === 'PATCH') { sent.push(s); return { body: { ...PROFILE, ...s.body } }; }
    if (s.path === 'wall/profiles') return { body: { profiles: [{ ...PROFILE, ...profile }], max_profiles: 20, foldable_open: 'tablet' } };
    if (s.path === 'wall/profiles/u1/alarm') return { body: { panels } };
    if (s.path === 'cameras') return { body: { cameras: [], floors: [], rooms: [], recorder: null } };
    if (s.path === 'wall/photo-sets') return { body: { sets: [], limits: { max_files: 1, max_bytes: 1, formats: [] } } };
    return undefined;
  });
  await mount(page, 'system-wall', {});
  await page.evaluate(() => {
    const el = document.querySelector('system-wall') as unknown as { profiles: unknown[]; openDrawer(p: unknown): Promise<void> };
    return new Promise<void>((done) => { const wait = () => (el.profiles ? void el.openDrawer(el.profiles[0]).then(done) : setTimeout(wait, 20)); wait(); });
  });
  const sec = page.locator('[data-wall-section="alarm"]');
  await sec.scrollIntoViewIfNeeded();
  return { sec, sent, show: sec.locator('[data-wall-field="alarm-show"]'), panel: sec.locator('[data-wall-field="alarm-panel"]') };
}

for (const [size, w, h] of [['desktop', 1280, 800], ['tablet', 800, 1280], ['phone', 390, 844]] as const) {
  test(`the setting on a ${size}: off, tag, bar; one alarm needs no choice`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    const { sec, sent, show, panel } = await drawer(page, [{ id: 'p1', name: NAME, display_may_view: true }]);
    await expect(show).toHaveValue('off');
    expect(await show.locator('option').allTextContents()).toEqual(['כבוי', 'תג קטן בשורה העליונה', 'פס גדול למטה']);
    await expect(sec.locator('[data-wall-alarm-seen]')).toHaveCount(0);
    await show.selectOption('bar');
    await expect(sec.locator('[data-wall-alarm-seen]')).toBeVisible();
    await expect(panel).toHaveCount(0);
    await expect(sec.locator('.warn')).toHaveCount(0);
    expect(await sec.evaluate((x) => [...x.querySelectorAll('*')].every((e) => e.getBoundingClientRect().right <= innerWidth + 1 && e.getBoundingClientRect().left >= -1))).toBe(true);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/settings_${size}.png` });
    await page.locator('[data-wall-save]').click();
    await expect.poll(() => sent.length).toBe(1);
    expect(sent[0].body).toMatchObject({ alarm_show: 'bar', alarm_panel_id: 'p1', version: 3 });
    expect(JSON.stringify(sent[0].body?.config)).not.toContain('alarm_show');
  });
}

test('the setting with two alarms: chosen by name; a screen whose user may not see it is told so', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const { sec, sent, show, panel } = await drawer(page, [{ id: 'p1', name: NAME, display_may_view: false }, { id: 'p2', name: 'אזעקת מחסן', display_may_view: true }]);
  await show.selectOption('chip');
  expect(await panel.locator('option').allTextContents()).toEqual(['בחירת אזעקה', NAME, 'אזעקת מחסן']);
  await panel.selectOption('p1');
  await expect(sec.locator('[data-wall-alarm-not-allowed]')).toBeVisible();
  await expect(panel.locator('option:checked')).toHaveText(NAME); // what is written is what was chosen
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/settings_not-allowed.png` });
  await panel.selectOption('p2');
  await expect(panel.locator('option:checked')).toHaveText('אזעקת מחסן');
  await expect(sec.locator('[data-wall-alarm-not-allowed]')).toHaveCount(0);
  await page.locator('[data-wall-save]').click();
  await expect.poll(() => sent.length).toBe(1);
  expect(sent[0].body).toMatchObject({ alarm_show: 'chip', alarm_panel_id: 'p2' });
});

test('the setting of a screen that shows an alarm opens as it was saved', async ({ page }) => {
  const { show, panel } = await drawer(page, [{ id: 'p1', name: NAME, display_may_view: true }, { id: 'p2', name: 'אזעקת מחסן', display_may_view: true }], { alarm_show: 'bar', alarm_panel_id: 'p2' });
  await expect(show).toHaveValue('bar');
  await expect(panel).toHaveValue('p2');
});
