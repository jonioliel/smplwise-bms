import { expect, test, type Page, type Route } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { settle } from './helpers/settle';
import { mockHome, overview } from './home-simple-mocks';

// FIX-MH3-2571 (third deep review of 2.57, docs/review/DEEP-REVIEW-2571-MAPS-HOME.md): the built app against MOCKED backends (nothing is
// sent anywhere). Each check fails on the build before the change (the train head 831da0898) and passes after it:
//   MH3-01  "+" on an A/C that is off, then "Heating" (or "Off") before the turn-on answered: every later +/- still sends, the last value
//           shown is the last value sent (the reviewer's end-to-end probe, rebuilt)
//   MH3-03  the site "turn off" dialog closed while it runs and opened again: the first run's end does not take it over
//   MH3-04  home "turn off": the tap says the request was sent, the end is told from the counts, the undo only with the result
//   MH3-06/07 the plan editor: an action that reloads or leaves the floor does not run over an unsaved pin move
//   MH3-08  English home at 360 px: the climate sub-line and the greeting follow the interface's direction
// With SHOTS_DIR set it also writes the pictures of the compare page (private/planning/fix_mh3_2571_compare_2026-11-29.html).
//   npx playwright test tests/evidence-fix-mh3-2571.spec.ts --project=desktop --project=mobile --workers=2

test.skip(process.env.SW_LIVE === '1', 'mocked-backend spec');
test.use({ launchOptions: { args: ['--disable-lcd-text'] } });
const OUT = process.env.SHOTS_DIR;
const SIDE = process.env.SHOTS_SIDE === 'before' ? 'before' : 'after';

const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const home = (page: Page) => page.locator('sw-home');
const inHome = (page: Page) => page.locator('sw-app sw-home');
const desktopOnly = (name: string) => test.skip(name !== 'desktop', 'the behaviour does not depend on the size');

async function openHome(page: Page, route: string, lang: 'he' | 'en' = 'he', scheme: 'light' | 'dark' = 'light') {
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: scheme });
  const layout = { welcomed: true, theme: scheme === 'dark' ? 'midnight' : 'classic', scheme };
  await page.route('**/api/v1/home/prefs', (r) => json(r, { favourites: {}, layout, seed: {} }));
  await page.route('**/api/v1/me/prefs', (r) => json(r, { prefs: { 'ui.lang': lang }, stored: ['ui.lang'], updated_at: null }));
  await page.addInitScript((l) => { try { localStorage.setItem('sw.ui.lang', l); } catch { /* about:blank */ } }, lang);
  await page.goto('about:blank');
  await page.goto(`/#/home/${route}`);
  await home(page).waitFor();
  await expect.poll(() => page.evaluate(() => !!document.querySelector('sw-app')?.shadowRoot?.querySelector('sw-home')?.shadowRoot?.querySelector('.hs.v2'))).toBe(true);
  // the house is read (the handlers below look rooms up in it)
  await expect.poll(() => home(page).evaluate((h) => !!(h as unknown as { d?: { rooms?: unknown[] } | null }).d?.rooms?.length)).toBe(true);
  await settle(page);
}

/** Runs a home action handler (`a_<name>`) with the data attributes a button would carry - the same entry the delegated click uses. */
async function act(page: Page, name: string, data: Record<string, string> = {}) {
  await home(page).evaluate((h, [n, d]) => {
    const el = document.createElement('button');
    for (const [k, v] of Object.entries(d as Record<string, string>)) el.dataset[k] = v;
    (h as unknown as Record<string, (e: HTMLElement) => unknown>)[`a_${n as string}`](el);
  }, [name, data] as const);
}

type Sent = { allowed_action_id: string; arguments: Record<string, unknown> };
const sentTo = (calls: { path: string; body: unknown }[], entity: string): Sent[] =>
  calls.filter((c) => c.path === `ha/entities/${encodeURIComponent(entity)}/actions` || c.path === `ha/entities/${entity}/actions`).map((c) => c.body as Sent);

/** Single-device commands answer "pending" (the platform has not confirmed yet) until the test lets them confirm. */
async function slowCommands(page: Page, calls: { method: string; path: string; body: unknown }[]) {
  const st = { confirm: false, n: 0 };
  // the server's state follows the commands (an overview read after a tap must not put the unit back to "off, 24°")
  const ov = overview('demo');
  const units = new Map<string, Record<string, unknown>>();
  for (const r of ov.rooms) for (const c of r.climate as Record<string, unknown>[]) units.set(c.entity_id as string, c);
  await page.route('**/api/v1/home/overview', (r) => json(r, ov));
  await page.route('**/api/v1/ha/entities/*/actions', (r) => {
    const body = r.request().postDataJSON() as Sent;
    const id = decodeURIComponent(new URL(r.request().url()).pathname.split('/').slice(-2)[0]);
    const u = units.get(id);
    if (u && body.allowed_action_id === 'climate.set_hvac_mode') Object.assign(u, { state: body.arguments.hvac_mode, hvac_mode: body.arguments.hvac_mode, active: true });
    if (u && body.allowed_action_id === 'climate.turn_off') Object.assign(u, { state: 'off', hvac_mode: 'off', active: false });
    if (u && body.allowed_action_id === 'climate.set_temperature') u.target_temperature = body.arguments.temperature;
    calls.push({ method: 'POST', path: new URL(r.request().url()).pathname.replace(/^.*api\/v1\//, ''), body: r.request().postDataJSON() });
    return json(r, { id: `act-${++st.n}`, status: 'pending', confirmation: 'state' }, 202);
  });
  await page.route('**/api/v1/ha/actions/*', (r) => json(r, { id: 'x', status: st.confirm ? 'confirmed' : 'pending', confirmation: 'state' }));
  return st;
}

const dialText = (page: Page) => page.evaluate(() => document.querySelector('sw-app')?.shadowRoot?.querySelector('sw-home')?.shadowRoot?.querySelector('.dial-c .huge')?.textContent?.trim() ?? '');

// ------------------------------------------------------------------------------------------------ MH3-01

test.describe('MH3-01: the A/C after a superseded turn-on', () => {
  test('"+" on the office A/C (off), "Heating" while it turns on, then "+" "+": every target is sent, the last one is the one shown', async ({ page }, info) => {
    desktopOnly(info.project.name);
    const mock = await mockHome(page);
    const st = await slowCommands(page, mock.calls);
    await openHome(page, 'climate');
    await act(page, 'zone', { v: 'climate.office' });
    await act(page, 'temp', { zone: 'climate.office', d: '1' }); // 24 -> 25: the unit is turned on in cool first
    await expect.poll(() => sentTo(mock.calls, 'climate.office').length).toBe(1);
    await act(page, 'modeSeg', { v: 'heat' }); // inside the turn-on's window
    await expect.poll(() => sentTo(mock.calls, 'climate.office').length).toBeGreaterThanOrEqual(2);
    st.confirm = true; // both mode commands are confirmed now
    await page.waitForTimeout(1500);
    await act(page, 'temp', { zone: 'climate.office', d: '1' });
    await act(page, 'temp', { zone: 'climate.office', d: '1' });
    const temps = () => sentTo(mock.calls, 'climate.office').filter((b) => b.allowed_action_id === 'climate.set_temperature').map((b) => b.arguments.temperature);
    await expect.poll(temps, { timeout: 12_000 }).toContain(27);
    const modes = sentTo(mock.calls, 'climate.office').filter((b) => b.allowed_action_id === 'climate.set_hvac_mode').map((b) => b.arguments.hvac_mode);
    expect(modes).toEqual(['cool', 'heat']);
    expect(temps().at(-1)).toBe(27);
    expect(await dialText(page)).toBe('27°');
  });

  test('"+" then "Off" while it turns on: no setpoint wakes it; "+" again turns it on and sends the target', async ({ page }, info) => {
    desktopOnly(info.project.name);
    const mock = await mockHome(page);
    const st = await slowCommands(page, mock.calls);
    await openHome(page, 'climate');
    await act(page, 'zone', { v: 'climate.office' });
    await act(page, 'temp', { zone: 'climate.office', d: '1' });
    await expect.poll(() => sentTo(mock.calls, 'climate.office').length).toBe(1);
    await act(page, 'modeSeg', { v: 'off' });
    st.confirm = true;
    await page.waitForTimeout(2500);
    expect(sentTo(mock.calls, 'climate.office').map((b) => b.allowed_action_id)).toEqual(['climate.set_hvac_mode', 'climate.turn_off']);
    await act(page, 'temp', { zone: 'climate.office', d: '1' }); // 25 -> 26, the unit is off again: turned on first
    await expect.poll(() => sentTo(mock.calls, 'climate.office').map((b) => b.allowed_action_id), { timeout: 12_000 })
      .toEqual(['climate.set_hvac_mode', 'climate.turn_off', 'climate.set_hvac_mode', 'climate.set_temperature']);
    // the target sent last is the one the screen shows (the "+" counted from what the unit has: "off" dropped the unsent 25)
    expect(`${sentTo(mock.calls, 'climate.office').at(-1)!.arguments.temperature}°`).toBe(await dialText(page));
  });
});

// ------------------------------------------------------------------------------------------------ MH3-04

/** The bulk route: the run answers "on its way" and its status read says done only when the test lets it, with the counts it sets. */
async function slowBulk(page: Page, calls: { method: string; path: string; body: unknown }[]) {
  const st = { done: false, total: 3, confirmed: 3 };
  const rec = () => {
    const c = st.done ? { queued: 0, accepted: 0, confirmed: st.confirmed, sent: 0, not_confirmed: st.total - st.confirmed, refused: 0, unknown: 0, total: st.total } : { queued: 0, accepted: st.total, confirmed: 0, sent: 0, not_confirmed: 0, refused: 0, unknown: 0, total: st.total };
    return { id: 'bk1', scope: 'area', scope_id: 'kitchen', scope_name: null, kind: 'lights_off', kind_label: '', status: st.done ? 'done' : 'waiting', done: st.done, all_confirmed: st.done && st.confirmed === st.total, counts: c, items: [], note: '' };
  };
  await page.route('**/api/v1/devices/actions', (r) => {
    if (r.request().method() !== 'POST') return r.fallback();
    calls.push({ method: 'POST', path: 'devices/actions', body: r.request().postDataJSON() });
    return json(r, rec(), 202);
  });
  await page.route('**/api/v1/devices/actions/bk1', (r) => json(r, rec()));
  return st;
}

const toastOf = (page: Page) => inHome(page).locator('.toast2');

test.describe('MH3-04: home "turn off" says what happened, when it happened', () => {
  test('the tap says "sent" (no undo while it runs); one of three confirmed reads "2 of 3 did not confirm", amber, no undo', async ({ page }, info) => {
    desktopOnly(info.project.name);
    const mock = await mockHome(page);
    const st = await slowBulk(page, mock.calls);
    await openHome(page, 'r/kitchen');
    await act(page, 'roomOffId', { room: 'kitchen' });
    await expect.poll(() => mock.calls.some((c) => c.path === 'devices/actions')).toBe(true);
    await expect(toastOf(page)).toContainText('נשלחה בקשה');
    await expect(toastOf(page)).not.toContainText('כובו');
    await expect(toastOf(page).locator('[data-act="undo"]')).toHaveCount(0);
    st.confirmed = 1;
    st.done = true;
    await expect(toastOf(page)).toContainText('2 מתוך 3 לא אישרו כיבוי', { timeout: 6000 });
    await expect(toastOf(page)).toHaveAttribute('data-tone', 'warn');
    await expect(toastOf(page).locator('[data-act="undo"]')).toHaveCount(0);
  });

  test('every light confirmed: "turned off" and the undo come with the result, not with the tap', async ({ page }, info) => {
    desktopOnly(info.project.name);
    const mock = await mockHome(page);
    const st = await slowBulk(page, mock.calls);
    await openHome(page, 'r/kitchen');
    await act(page, 'roomLights', { room: 'kitchen' });
    await expect.poll(() => mock.calls.some((c) => c.path === 'devices/actions')).toBe(true);
    await expect(toastOf(page).locator('[data-act="undo"]')).toHaveCount(0);
    await expect(toastOf(page)).not.toContainText('כובו');
    st.done = true;
    await expect(toastOf(page)).toContainText('אורות כובו', { timeout: 6000 });
    await expect(toastOf(page).locator('[data-act="undo"]')).toHaveCount(1);
  });
});

// ------------------------------------------------------------------------------------------------ MH3-03

test('MH3-03: the site turn-off closed while it runs, then opened again - the first run ending does not take the dialog over', async ({ page }, info) => {
  desktopOnly(info.project.name);
  test.setTimeout(120_000);
  await mockHome(page);
  const st = { done: false, runs: 0 };
  await page.route('**/api/v1/devices/actions/preview?**', (r) => {
    const q = new URL(r.request().url()).searchParams;
    return json(r, { scope: q.get('scope'), id: q.get('id'), name: q.get('id'), floor_name: null, kind: q.get('kind'), kind_label: '', count: 2, targets: [], by_domain: { light: 2 }, domain_labels: {}, skipped: { already: 0, unavailable: 0 }, excluded: [], never_included: {}, digest: 'dg', note: '', building_id: q.get('building') ?? null, server_time_ms: Date.now() });
  });
  const rec = (id: string) => ({ id, scope: 'area', scope_id: id, scope_name: null, kind: 'all_off', kind_label: '', status: st.done ? 'done' : 'waiting', done: st.done, all_confirmed: st.done, counts: { queued: 0, accepted: st.done ? 0 : 2, confirmed: st.done ? 2 : 0, sent: 0, not_confirmed: 0, refused: 0, unknown: 0, total: 2 }, items: [], note: '' });
  await page.route('**/api/v1/devices/actions', (r) => {
    if (r.request().method() !== 'POST') return r.fallback();
    st.runs += 1;
    return json(r, rec(`run${st.runs}`), 202);
  });
  await page.route('**/api/v1/devices/actions/run*', (r) => json(r, rec(new URL(r.request().url()).pathname.split('/').pop()!)));
  // the dialog's chunk is a lazy part of the devices screens: loaded here from the build itself (the same module the screen imports)
  await openHome(page, '');
  const chunk = fs.readdirSync(path.join(process.cwd(), 'dist', 'assets')).find((f) => /^home-site-off-[\w-]+\.js$/.test(f));
  expect(chunk, 'the dialog chunk of the build').toBeTruthy();
  await page.evaluate(async (c) => { await import(/* @vite-ignore */ `/assets/${c}`); }, chunk!);
  await page.waitForFunction(() => !!customElements.get('home-site-off'), undefined, { timeout: 30_000 });
  const b = (id: string) => ({ id, name: `בניין ${id}`, shared: false, targets: [{ scope: 'area', id: `a-${id}`, building: id }], lightsOn: 2, activeOn: 2 });
  await page.evaluate((bs) => {
    const el = document.createElement('home-site-off') as HTMLElement & { show: (o: unknown) => void };
    document.body.append(el);
    (window as unknown as { __siteOff: typeof el }).__siteOff = el;
    el.show({ kind: 'all_off', buildings: bs, checked: { A: true, B: true }, single: false });
  }, [b('A'), b('B')]);
  const dlg = page.locator('body > home-site-off');
  await dlg.locator('[data-site-off-next]').click();
  await dlg.locator('[data-site-off-ack]').check();
  await dlg.locator('[data-site-off-confirm]').click();
  await expect(dlg.locator('sw-dialog[data-site-off="running"]')).toHaveCount(1);
  await expect.poll(() => st.runs).toBe(2);
  await expect(dlg.locator('sw-button[data-site-off-cancel]:not([disabled])')).toHaveCount(1); // every request answered (MH4-01)
  await dlg.locator('[data-site-off-cancel]').click(); // "you may close this window"
  await expect(dlg.locator('sw-dialog[data-site-off="closed"]')).toHaveCount(1);
  await page.evaluate((bs) => (window as unknown as { __siteOff: { show: (o: unknown) => void } }).__siteOff.show({ kind: 'lights_off', buildings: bs, checked: { A: true }, single: false }), [b('A'), b('B')]);
  await expect(dlg.locator('sw-dialog[data-site-off="pick"]')).toHaveCount(1);
  st.done = true; // the first run ends on the server
  await page.waitForTimeout(2500);
  await expect(dlg.locator('sw-dialog[data-site-off="pick"]')).toHaveCount(1);
  await expect(dlg.locator('[data-site-off-result]')).toHaveCount(0);
  expect(st.runs).toBe(2);
});

test('MH4-01: while the page still sends the buildings\' requests the dialog cannot be closed and says so; afterwards it can', async ({ page }, info) => {
  desktopOnly(info.project.name);
  test.setTimeout(120_000);
  await mockHome(page);
  let release: () => void = () => undefined;
  const held = new Promise<void>((r) => (release = r));
  const st = { runs: 0 };
  await page.route('**/api/v1/devices/actions/preview?**', (r) => {
    const q = new URL(r.request().url()).searchParams;
    return json(r, { scope: q.get('scope'), id: q.get('id'), name: q.get('id'), floor_name: null, kind: q.get('kind'), kind_label: '', count: 2, targets: [], by_domain: { light: 2 }, domain_labels: {}, skipped: { already: 0, unavailable: 0 }, excluded: [], never_included: {}, digest: 'dg', note: '', building_id: q.get('building') ?? null, server_time_ms: Date.now() });
  });
  const rec = (id: string) => ({ id, scope: 'area', scope_id: id, scope_name: null, kind: 'all_off', kind_label: '', status: 'waiting', done: false, all_confirmed: false, counts: { queued: 0, accepted: 2, confirmed: 0, sent: 0, not_confirmed: 0, refused: 0, unknown: 0, total: 2 }, items: [], note: '' });
  await page.route('**/api/v1/devices/actions', async (r) => {
    if (r.request().method() !== 'POST') return r.fallback();
    st.runs += 1;
    const n = st.runs;
    if (n === 2) await held; // the second building's request has not been answered yet
    return json(r, rec(`run${n}`), 202);
  });
  await page.route('**/api/v1/devices/actions/run*', (r) => json(r, rec(new URL(r.request().url()).pathname.split('/').pop()!)));
  await openHome(page, '');
  const chunk = fs.readdirSync(path.join(process.cwd(), 'dist', 'assets')).find((f) => /^home-site-off-[\w-]+\.js$/.test(f));
  await page.evaluate(async (c) => { await import(/* @vite-ignore */ `/assets/${c}`); }, chunk!);
  await page.waitForFunction(() => !!customElements.get('home-site-off'), undefined, { timeout: 30_000 });
  const b = (id: string) => ({ id, name: `בניין ${id}`, shared: false, targets: [{ scope: 'area', id: `a-${id}`, building: id }], lightsOn: 2, activeOn: 2 });
  await page.evaluate((bs) => {
    const el = document.createElement('home-site-off') as HTMLElement & { show: (o: unknown) => void };
    document.body.append(el);
    el.show({ kind: 'all_off', buildings: bs, checked: { A: true, B: true }, single: false });
  }, [b('A'), b('B')]);
  const dlg = page.locator('body > home-site-off');
  await dlg.locator('[data-site-off-next]').click();
  await dlg.locator('[data-site-off-ack]').check();
  await dlg.locator('[data-site-off-confirm]').click();
  await expect.poll(() => st.runs).toBe(2);
  await expect(dlg.locator('[data-site-off-sending="1/2"]')).toHaveCount(1);
  await expect(dlg.locator('sw-button[data-site-off-cancel][disabled]')).toHaveCount(1);
  await dlg.locator('[data-site-off-cancel]').click({ force: true });
  await page.keyboard.press('Escape');
  await expect(dlg.locator('sw-dialog[data-site-off="running"]')).toHaveCount(1); // still open: closing now would leave building B unsent
  release();
  await expect(dlg.locator('[data-site-off-sending]')).toHaveCount(0);
  await expect(dlg.locator('sw-button[data-site-off-cancel]:not([disabled])')).toHaveCount(1);
});

test('MH4-04: "room off" while a "+" turn-on is in flight - no setpoint after the turn-off, and the turn-off reports its end', async ({ page }, info) => {
  desktopOnly(info.project.name);
  const mock = await mockHome(page);
  const st = await slowCommands(page, mock.calls);
  await openHome(page, 'r/office');
  await act(page, 'temp', { zone: 'climate.office', d: '1' }); // the office A/C is off: turned on first
  await expect.poll(() => sentTo(mock.calls, 'climate.office').length).toBe(1);
  await act(page, 'roomOffId', { room: 'office' });
  await expect.poll(() => sentTo(mock.calls, 'climate.office').map((b) => b.allowed_action_id)).toEqual(['climate.set_hvac_mode', 'climate.turn_off']);
  st.confirm = true;
  await expect(toastOf(page)).toContainText('כובו', { timeout: 10_000 }); // the end of the turn-off, not the tap's "request sent"
  await page.waitForTimeout(1500);
  expect(sentTo(mock.calls, 'climate.office').map((b) => b.allowed_action_id)).toEqual(['climate.set_hvac_mode', 'climate.turn_off']);
});

test('a "+" whose turn-on got no answer reads amber "unknown", not a red failure', async ({ page }, info) => {
  desktopOnly(info.project.name);
  const mock = await mockHome(page);
  await page.route('**/api/v1/ha/entities/*/actions', (r) => {
    mock.calls.push({ method: 'POST', path: new URL(r.request().url()).pathname.replace(/^.*api\/v1\//, ''), body: r.request().postDataJSON() });
    return r.abort('connectionreset'); // the request left; no answer came back
  });
  await openHome(page, 'climate');
  await act(page, 'zone', { v: 'climate.office' });
  await act(page, 'temp', { zone: 'climate.office', d: '1' });
  await expect(toastOf(page)).toBeVisible({ timeout: 10_000 });
  await expect(toastOf(page)).toHaveAttribute('data-tone', 'warn');
  expect(sentTo(mock.calls, 'climate.office').map((b) => b.allowed_action_id)).toEqual(['climate.set_hvac_mode']); // no setpoint, no retry
});

// ------------------------------------------------------------------------------------------------ MH3-06 / MH3-07

test.describe('MH3-06 / MH3-07: the plan editor never reloads or leaves over an unsaved pin move', () => {
  type Ed = HTMLElement & Record<string, unknown> & { updateComplete: Promise<boolean> };
  async function editor(page: Page) {
    const reqs: string[] = [];
    // the demo floor (no backend behind the preview); every request the editor makes is recorded
    page.on('request', (r) => { if (r.url().includes('/api/v1/')) reqs.push(`${r.method()} ${new URL(r.url()).pathname.replace(/^.*api\/v1\//, '')}`); });
    await page.goto('about:blank');
    await page.goto('/?design=a#/explore/floors/f0/edit');
    const ed = page.locator('explore-plan-editor');
    await expect(ed.locator('.mapwrap')).toBeVisible({ timeout: 30_000 });
    // a pin moved and not saved, and a save that lands but leaves it unsaved (it was moved again while the save ran)
    await ed.evaluate((n) => {
      const e = n as Ed;
      const w = window as unknown as { __saves: number; __loads: number };
      w.__saves = 0;
      w.__loads = 0;
      e.dirty = new Set(['pin-1']);
      e.save = async () => { w.__saves += 1; return true; };
      e.load = async () => { w.__loads += 1; };
    });
    return { ed, reqs };
  }
  const counts = (page: Page) => page.evaluate(() => { const w = window as unknown as { __saves: number; __loads: number }; return { saves: w.__saves, loads: w.__loads }; });

  test('the render-mode switch and "realign": the moves are saved first, and with one still unsaved nothing is sent or reloaded', async ({ page }, info) => {
    desktopOnly(info.project.name);
    const { ed, reqs } = await editor(page);
    const before = reqs.length;
    await ed.evaluate(async (n) => {
      const e = n as Ed & { useRender: (m: string) => Promise<void>; realign: (m: string) => Promise<void>; bundle: Record<string, unknown> | null };
      if (e.bundle && !e.bundle.planVersionId) e.bundle = { ...e.bundle, planVersionId: 'pv-1' };
      e.busy = false;
      await e.useRender('stylized');
      e.busy = false;
      await e.realign('crop');
    });
    const c = await counts(page);
    expect(c.saves).toBeGreaterThan(0);
    expect(c.loads).toBe(0);
    expect(reqs.slice(before).filter((r) => /plan-versions|anchors\/realign/.test(r))).toEqual([]);
  });

  test('"go to the home floor" of a shared room does not leave with a pin still unsaved', async ({ page }, info) => {
    desktopOnly(info.project.name);
    const { ed } = await editor(page);
    const hash = await page.evaluate(() => location.hash);
    await ed.evaluate(async (n) => {
      const e = n as Ed & { gotoHomeFloor: (z: unknown) => Promise<void> };
      await e.gotoHomeFloor({ id: 'z1', shared: { role: 'mirror', home_floor_id: 'f-home', zone_id: 'z1', home_floor_name: 'x' } });
    });
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => location.hash)).toBe(hash);
    expect((await counts(page)).saves).toBeGreaterThan(0);
  });
});

// ------------------------------------------------------------------------------------------------ MH3-08

/** Where the text of an element sits inside it (left / right offsets, px), and whether it is cut. */
const textBox = (page: Page, sel: string) => page.evaluate((s) => {
  const root = document.querySelector('sw-app')?.shadowRoot?.querySelector('sw-home')?.shadowRoot;
  const el = root?.querySelector(s) as HTMLElement | null;
  if (!el) return null;
  const box = el.getBoundingClientRect();
  const r = document.createRange();
  r.selectNodeContents(el);
  const t = r.getBoundingClientRect();
  const cs = getComputedStyle(el);
  return { text: el.textContent?.trim() ?? '', left: Math.round(t.left - box.left), right: Math.round(box.right - t.right), cut: el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1, bidi: cs.unicodeBidi, dir: cs.direction, align: cs.textAlign, w: Math.round(box.width), h: Math.round(box.height), sh: el.scrollHeight, ch: el.clientHeight };
}, sel);

test.describe('MH3-08: English home at 360 px', () => {
  test('the climate sub-line starts at the left (the room name isolated) and is not cut at its start', async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile', 'a phone width');
    await page.setViewportSize({ width: 360, height: 780 });
    await mockHome(page);
    await openHome(page, 'climate', 'en');
    const sub = await textBox(page, '.hs-head .sub');
    if (OUT) fs.mkdirSync(OUT, { recursive: true });
    if (OUT) fs.writeFileSync(path.join(OUT, 'diag-climate-sub.json'), JSON.stringify(sub, null, 1));
    expect(sub).not.toBeNull();
    expect(sub!.text).toContain('Cooling now');
    expect(sub!.left, JSON.stringify(sub)).toBeLessThanOrEqual(2);
    expect(sub!.cut, JSON.stringify(sub)).toBe(false);
  });

  test('the greeting keeps the name', async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile', 'a phone width');
    await page.setViewportSize({ width: 360, height: 780 });
    await mockHome(page);
    await page.clock.setFixedTime(new Date('2026-11-03T09:00:00+02:00'));
    await openHome(page, '', 'en');
    await expect.poll(async () => !!(await textBox(page, '.favz > .bar h2')), { timeout: 10_000 }).toBe(true);
    const g = await textBox(page, '.favz > .bar h2');
    if (OUT) fs.mkdirSync(OUT, { recursive: true });
    if (OUT) fs.writeFileSync(path.join(OUT, 'diag-greeting.json'), JSON.stringify(g, null, 1));
    expect(g).not.toBeNull();
    expect(g!.text.replace(/\s+/g, ' ')).toMatch(/^Good morning, \S+/);
    expect(g!.cut, JSON.stringify(g)).toBe(false);
    // the name itself is shown whole (the greeting word may give way on a narrow bar, never the name)
    const name = await page.evaluate(() => {
      const h = document.querySelector('sw-app')?.shadowRoot?.querySelector('sw-home')?.shadowRoot?.querySelector('.favz > .bar h2');
      const n = h?.querySelector('bdi') as HTMLElement | null;
      if (!h || !n) return null;
      const a = h.getBoundingClientRect();
      const b = n.getBoundingClientRect();
      return { whole: n.scrollWidth <= n.clientWidth + 1, inside: b.bottom <= a.bottom + 1 && b.top >= a.top - 1 && b.width > 0 };
    });
    expect(name).toEqual({ whole: true, inside: true });
    expect(g!.left, JSON.stringify(g)).toBeLessThanOrEqual(2);
  });
});

// ------------------------------------------------------------------------------------------------ pictures (SHOTS_DIR only)

test.describe('compare pictures', () => {
  test.skip(!OUT, 'evidence pictures: only with SHOTS_DIR');
  const shot = async (page: Page, name: string) => {
    fs.mkdirSync(OUT!, { recursive: true });
    await page.evaluate(async () => { await document.fonts.ready; });
    await settle(page);
    await page.screenshot({ path: path.join(OUT!, `${name}.jpg`), type: 'jpeg', quality: 72, animations: 'disabled' });
  };
  // FE3-09: the floor-map room card after "all off" when two of three commands got no answer (amber "not known", not "not turned off")
  for (const scheme of ['light', 'dark'] as const) {
    test(`room card unknown line ${scheme}`, async ({ page }, info) => {
      test.skip(info.project.name === 'tablet', 'desktop and phone');
      test.setTimeout(120_000);
      await page.goto(`/?design=a&skin=${scheme === 'dark' ? 'midnight' : 'classic'}&scheme=${scheme}#/explore/floors/f0`);
      await page.waitForFunction(() => !!customElements.get('sw-room-card'), undefined, { timeout: 60000 });
      const spec = (id: string, label: string) => ({ id, label, sensitive: false, arguments: [], granted: true });
      const model = {
        id: 'z-west', name: 'סלון', levelName: 'קרקע', presence: true, quietMin: null, open: 0,
        lights: ['a', 'b', 'c'].map((x) => ({ entityId: `light.${x}`, label: `תאורה ${x}`, on: true, spec: spec('light.turn_off', 'כבה'), forbidden: false })),
        climate: null, openings: [], cameras: [], areaHref: null, busy: null, stale: false,
      };
      await page.evaluate(([m, sd]) => {
        const box = document.createElement('div');
        box.id = 'ev-box';
        box.style.cssText = 'position:fixed;inset:0;z-index:99999;background:var(--sw-map-bg, #eef1f5);direction:rtl';
        const card = document.createElement('sw-room-card') as unknown as HTMLElement & Record<string, unknown>;
        card.model = m; card.place = innerWidth < 700 ? 'sheet' : 'side'; card.camera = 'none'; card.sheet = 'full';
        // before the change the map counted both unknown commands as failed: "2 of 3 not turned off"
        card.bulkResult = sd === 'before' ? { failed: 2, total: 3 } : { failed: 0, total: 3, unknown: 2 };
        box.appendChild(card);
        document.body.appendChild(box);
      }, [model, SIDE] as const);
      await page.locator('#ev-box sw-room-card [data-room-light="light.a"]').waitFor();
      await page.waitForTimeout(600);
      await shot(page, `roomcard-${info.project.name}-${scheme}`);
    });
  }
  for (const w of [360, 390]) {
    for (const lang of ['he', 'en'] as const) {
      for (const scheme of ['light', 'dark'] as const) {
        test(`home ${w} ${lang} ${scheme}`, async ({ page }, info) => {
          test.skip(info.project.name !== 'mobile', 'phone pictures');
          await page.setViewportSize({ width: w, height: 780 });
          await mockHome(page);
          await page.clock.setFixedTime(new Date('2026-11-03T09:00:00+02:00'));
          await openHome(page, '', lang, scheme);
          await shot(page, `main-${w}-${lang}-${scheme}`);
          await openHome(page, 'climate', lang, scheme);
          await shot(page, `climate-${w}-${lang}-${scheme}`);
          if (w !== 360) return;
          // MH3-04: the turn-off toast at the tap (the run still going on the server)
          const st = await slowBulk(page, []);
          await openHome(page, 'r/kitchen', lang, scheme);
          await act(page, 'roomOffId', { room: 'kitchen' });
          await page.waitForTimeout(400);
          await shot(page, `off-tap-${w}-${lang}-${scheme}`);
          st.confirmed = 1;
          st.done = true;
          await page.waitForTimeout(2200);
          await shot(page, `off-end-${w}-${lang}-${scheme}`);
        });
      }
    }
  }
});
