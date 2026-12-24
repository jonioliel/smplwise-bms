import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ApiError } from '../src/api/client';
import { leavesNoGlobals } from './helpers/page-globals';

// FIX-FE3-2571 (deep review 2.57 FRONTEND-CORE, third pass FE3-NN). Node only: a stubbed fetch, the real modules. Every module under
// test is imported INSIDE its test, so a run against the code before the fix fails test by test (a missing export or the old behaviour)
// instead of failing the whole file at load. The component behaviour is in unit-fix-fe3-2571-ui.spec.ts.
//   npx playwright test -c playwright.unit.config.ts tests/unit-fix-fe3-2571.spec.ts --workers=1

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src');
const read = (rel: string) => readFileSync(path.join(SRC, rel), 'utf8');

type Call = { url: string; method: string; body: string | null };
type Reply = { status: number; body?: unknown };

async function withFetch<T>(reply: (n: number, c: Call) => Reply | Promise<Reply>, run: () => Promise<T>): Promise<T> {
  const orig = globalThis.fetch;
  const origDoc = (globalThis as { document?: unknown }).document;
  (globalThis as { document?: unknown }).document = { baseURI: 'http://h/app/' };
  let n = 0;
  globalThis.fetch = (async (url: string | URL, init?: RequestInit) => {
    const c = { url: String(url), method: init?.method ?? 'GET', body: typeof init?.body === 'string' ? init.body : null };
    const r = await reply(++n, c);
    return new Response(r.body === undefined ? null : JSON.stringify(r.body), { status: r.status, headers: { 'Content-Type': 'application/json' } });
  }) as typeof fetch;
  try {
    return await run();
  } finally {
    globalThis.fetch = orig;
    if (origDoc === undefined) delete (globalThis as { document?: unknown }).document;
    else (globalThis as { document?: unknown }).document = origDoc;
  }
}
const apiErr = (status: number, code: string, details: Record<string, unknown> = {}, msg = 'x') =>
  new ApiError(status, { code, user_message: msg, retryable: false, correlation_id: 'c', details });
const settle = (p: Promise<unknown>) => p.then(() => null, (e: unknown) => e);

// ------------------------------------------------------------------------------------------------ FE3-01: a door release the step-up stopped

test('FE3-01: a release stopped by the step-up gate (dialog cancelled, or "confirmed - press again") was NOT sent - no unknown, no hold', async () => {
  const { actionOutcome } = await import('../src/api/intercom');
  const { doorFailure } = await import('../src/components/incoming-call-logic');
  const cancelled = apiErr(403, 'step_up_required', { action: 'access.door.open', methods: ['totp'] });
  const pressAgain = apiErr(409, 'step_up_confirmed_press_again', { action: 'access.door.open' }, 'האישור נקלט. לחצו שוב כדי לבצע את הפעולה.');
  expect(actionOutcome(cancelled)).toBe('not_sent');
  expect(actionOutcome(pressAgain)).toBe('not_sent');
  expect(doorFailure(cancelled)).toEqual({ unknown: false, holdMs: 0 });
  expect(doorFailure(pressAgain)).toEqual({ unknown: false, holdMs: 0 });
  // unchanged: no answer / a bare 504 is still "unknown" and holds the button
  expect(actionOutcome(new TypeError('Failed to fetch'))).toBe('unknown');
  expect(actionOutcome(apiErr(504, 'http_504'))).toBe('unknown');
  expect(doorFailure(apiErr(504, 'http_504')).holdMs).toBeGreaterThan(0);
});

// ------------------------------------------------------------------------------------------------ FE3-02: "run now" in the drawer and the editor

test('FE3-02: the shared run note - 202 = "request sent", no answer / time-out = amber unknown, a refusal = red', async () => {
  const { runNote } = await import('../src/screens/run-note');
  expect(runNote('automation')).toEqual({ text: 'הבקשה להפעלת האוטומציה נשלחה', tone: 'ok' });
  expect(runNote('script')).toEqual({ text: 'הבקשה להפעלת הסקריפט נשלחה', tone: 'ok' });
  expect(runNote('automation', undefined, { conditions: true }).tone).toBe('ok');
  const timeout = apiErr(504, 'config_timeout', { outcome: 'unknown' }, 'לא ידוע אם ההפעלה התחילה');
  expect(runNote('automation', timeout)).toEqual({ text: 'לא ידוע אם האוטומציה הופעלה · בדקו במקום', tone: 'warn' });
  expect(runNote('script', timeout)).toEqual({ text: 'לא ידוע אם הסקריפט הופעל · בדקו במקום', tone: 'warn' });
  expect(runNote('automation', new TypeError('Failed to fetch')).tone).toBe('warn');
  expect(runNote('automation', timeout).text).not.toContain('נשמר'); // never "the change may have been saved" for a run
  const refused = runNote('automation', apiErr(429, 'run_too_soon'));
  expect(refused.tone).toBe('error');
  expect(refused.text).toBe('הפריט הורץ ממש עכשיו; נסו שוב בעוד כמה שניות.');
});

test('FE3-02: the drawer and the editor read every "run now" answer through the shared note (no "ran" for a 202, no red unknown)', () => {
  const drawer = read('screens/automation-drawer.ts');
  const editor = read('screens/automation-editor-base.ts');
  const run = drawer.slice(drawer.indexOf('private async run('), drawer.indexOf('private async stop('));
  expect(run).toMatch(/runNote\(it\.kind === 'script' \? 'script' : 'automation'\)/);
  expect(run).toMatch(/runNote\(it\.kind === 'script' \? 'script' : 'automation', err\)/);
  expect(run).not.toContain('האוטומציה הורצה');
  expect(run).not.toMatch(/else this\.failed\(err\);/);
  const runNow = editor.slice(editor.indexOf('protected async runNow('), editor.indexOf('protected async dryRun('));
  expect(runNow).toMatch(/runNote\(kind, undefined, \{ conditions: !skipCondition \}\)/);
  expect(runNow).toMatch(/runNote\(kind, e\)/);
  expect(runNow).not.toMatch(/tr\('הופעל'\)|tr\('הופעלה'\)|tr\('נבדקה והופעלה'\)/);
  expect(runNow).not.toMatch(/else this\.note = f\.message/);
});

// ------------------------------------------------------------------------------------------------ FE3-06: preference saves, the other ordering

test('FE3-06: A then B, B refused BEFORE A is saved - the screen ends on A (what the server holds), not on the value before A', async () => {
  const T = await import('../src/shell/tabs-mode');
  let releaseA: (r: Reply) => void = () => undefined;
  const heldA = new Promise<Reply>((r) => (releaseA = r));
  const refused = { status: 422, body: { code: 'validation', user_message: 'x', retryable: false, correlation_id: 'c', details: {} } };
  await withFetch((_n, c) => {
    if (c.method === 'GET') return { status: 200, body: { prefs: {}, stored: [], updated_at: null } };
    const b = JSON.parse(c.body ?? '{}') as Record<string, unknown>;
    if (b['ui.dd_settings_nav'] === 'dropdown') return heldA; // A: slow, then saved
    return refused; // B: refused at once
  }, async () => {
    await T.loadTabsMode('u-fe3', true);
    expect(T.ownSettingsNav()).toBeNull();
    const a = settle(T.saveOwnSettingsNav('dropdown'));
    const b = settle(T.saveOwnSettingsNav('tabs'));
    expect(await b).toBeInstanceOf(ApiError); // the caller still hears the refusal at once
    releaseA({ status: 200, body: { prefs: { 'ui.dd_settings_nav': 'dropdown' }, stored: ['ui.dd_settings_nav'], updated_at: null } });
    expect(await a).toBeNull();
    expect(T.ownSettingsNav()).toBe('dropdown');
  });
  // both refused: back to the value before A
  await withFetch((_n, c) => (c.method === 'GET' ? { status: 200, body: { prefs: {}, stored: [], updated_at: null } } : refused), async () => {
    await T.loadTabsMode('u-fe3b', true);
    const a = settle(T.saveOwnSettingsNav('dropdown'));
    const b = settle(T.saveOwnSettingsNav('tabs'));
    await Promise.all([a, b]);
    expect(T.ownSettingsNav()).toBeNull();
  });
});

// ------------------------------------------------------------------------------------------------ FE3-07: the scene_members_unknown sentence

test('FE3-07: a 403 `forbidden` with a stated reason shows the server\'s own sentence; a bare 403 keeps the table text', async () => {
  const { mapAutomationError } = await import('../src/api/automations');
  const sentence = 'לא ניתן לקבוע אילו התקנים הסצנה מפעילה, ולכן נדרשת הרשאה מלאה בכל ההתקנה.';
  expect(mapAutomationError(apiErr(403, 'forbidden', { entity_id: 'scene.x', reason: 'scene_members_unknown' }, sentence)).message).toBe(sentence);
  expect(mapAutomationError(apiErr(403, 'forbidden', {}, 'server text')).message).toBe('אין הרשאה לפעולה זו בהיקף המבוקש.');
});

// ------------------------------------------------------------------------------------------------ FE3-03 / FE3-10 / FE3-12: water

test('FE3-03: the snooze toast says the end the server returned, and names a duration only when one was sent', async () => {
  const { snoozedToast } = await import('../src/water/billing-format');
  const now = new Date('2026-11-29T12:00:00Z');
  const fourHours = { snoozed_until: '2026-11-29T16:00:00Z' }; // the server's configured default, not the button's hour
  const plain = snoozedToast(fourHours, undefined, now, 'Asia/Jerusalem');
  expect(plain).toContain('18:00');
  expect(plain).not.toContain('שעה');
  expect(snoozedToast({ snoozed_until: '2026-11-29T12:15:00Z' }, 15, now, 'Asia/Jerusalem')).toBe('ההתראה נודנדה ל-15 ד׳ (עד 14:15)');
  expect(snoozedToast(null, undefined, now)).toBe('ההתראה נודנדה');
});

test('FE3-10: the history change after a period without use is empty, never "+Infinity%" / "NaN%"', async () => {
  const { periodChange } = await import('../src/water/billing-format');
  expect(periodChange('5.000', '0.000')).toBeNull();
  expect(periodChange('0.000', '0.000')).toBeNull();
  expect(periodChange('6.000', '4.000')).toBe(50);
  expect(periodChange(null, '4.000')).toBeNull();
  expect(periodChange('4.000', null)).toBeNull();
  // the screen uses it
  expect(read('screens/water/page-accounts.ts')).toMatch(/change: periodChange\(p\.m3, prev\)/);
});

test('FE3-12: a date-only value is that calendar day in any zone; "today" is the installation\'s date, not the UTC one', async () => {
  const { fmtDate } = await import('../src/electricity/format');
  const was = process.env.TZ;
  process.env.TZ = 'America/New_York';
  try {
    expect(fmtDate('2026-11-01')).toBe('01.11.2026');
  } finally {
    if (was === undefined) delete process.env.TZ;
    else process.env.TZ = was;
  }
  const { waterToday } = await import('../src/water/access');
  // 00:30 on 1.12 in Israel is still 30.11 in UTC
  expect(waterToday(new Date('2026-11-30T22:30:00Z'), 'Asia/Jerusalem')).toBe('2026-12-01');
  expect(waterToday(new Date('2026-11-30T22:30:00Z'), 'UTC')).toBe('2026-11-30');
  const { accessOf } = await import('../src/water/access');
  const st = { enabled: true, can_view: true, can_manage: false, can_configure: false, can_ack: false, can_bills: false, meters: 1 };
  expect(accessOf({ ...st, time_zone: 'Europe/London' }).zone).toBe('Europe/London');
  expect(accessOf(st).zone).toBe('Asia/Jerusalem'); // an older server
  expect(accessOf({ ...st, time_zone: 'Not/AZone' }).zone).toBe('Asia/Jerusalem');
});

// ------------------------------------------------------------------------------------------------ FE3-16: the home presence card ages out

test('FE3-16: the home presence card keeps its last answer only until three failed reads in a row', async () => {
  const { presenceAfterRead } = await import('../src/api/building-presence-logic');
  let st: { snap: string | null; fails: number } = { snap: null, fails: 0 };
  st = presenceAfterRead(st, { ok: true, snap: 'A' });
  expect(st).toEqual({ snap: 'A', fails: 0 });
  st = presenceAfterRead(st, { ok: false });
  st = presenceAfterRead(st, { ok: false });
  expect(st.snap).toBe('A');
  st = presenceAfterRead(st, { ok: false });
  expect(st).toEqual({ snap: null, fails: 3 });
  st = presenceAfterRead(st, { ok: true, snap: 'B' });
  expect(st).toEqual({ snap: 'B', fails: 0 });
  // the card uses it
  expect(read('screens/devices-building.ts')).toMatch(/presenceAfterRead\(\{ snap: this\.presenceSnap, fails: this\.presenceFails \}, read\)/);
});

// ------------------------------------------------------------------------------------------------ FE3-13: un-hiding the WisKey area

test('FE3-13: un-hiding the WisKey area in the settings brings its tabs back without a reload', async () => {
  const N = await import('../src/shell/nav');
  N.applyWiskeyHidden({ 'ui.hide_wiskey': 'true' });
  for (const t of N.WISKEY_TABS) N.HIDDEN_HREFS.add(t.href ?? ''); // what the shell does once per session start (sw-app.ts)
  expect([...N.HIDDEN_HREFS].filter((h) => N.isWiskeyHref(h)).length).toBeGreaterThan(0);
  N.applyWiskeyHidden({ 'ui.hide_wiskey': 'false' }); // the settings screen after a save
  expect([...N.HIDDEN_HREFS].filter((h) => N.isWiskeyHref(h))).toEqual([]);
  expect(N.HIDDEN_HREFS.has('#/devices/notices')).toBe(true); // nothing else is touched
  expect(N.WISKEY_HIDDEN).toBe(false);
});

leavesNoGlobals();
