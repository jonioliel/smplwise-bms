import { test, expect } from '@playwright/test';
import { ApiError } from '../src/api/client';
import { leavesNoGlobals } from './helpers/page-globals';

// FIX-FE4-2572 (deep review 2.57 FRONTEND-CORE, fourth pass FE4-NN). Node only: a stubbed fetch, the real modules. Every module under
// test is imported INSIDE its test, so a run against the code before the fix fails test by test (a missing export or the old behaviour)
// instead of failing the whole file at load. The components' behaviour (the drawer / editor "run now", the meter card) is in
// unit-fix-fe4-2572-ui.spec.ts.
//   npx playwright test -c playwright.unit.config.ts tests/unit-fix-fe4-2572.spec.ts --workers=1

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

const NOT_PAIRED = 'פעולות אלו דורשות את גשר SMPLWISE מותקן ומצומד.';
const HA_DOWN = 'תשתית המערכת אינה זמינה כרגע.';

// ------------------------------------------------------------------------------------------------ FE4-01: "not sent" is not "unknown"

test('FE4-01: a run the server marks not_sent (503 ha_unavailable / bridge_not_paired / bridge_too_old) is red with the server sentence', async () => {
  const { runNote } = await import('../src/screens/run-note');
  for (const [code, msg] of [['ha_unavailable', HA_DOWN], ['bridge_not_paired', NOT_PAIRED], ['bridge_too_old', 'נדרש עדכון של רכיב החיבור כדי לשמור אוטומציות.']]) {
    for (const kind of ['script', 'automation'] as const) {
      const marked = runNote(kind, apiErr(503, code, { outcome: 'not_sent' }, msg));
      expect(marked).toEqual({ text: msg, tone: 'error' });
      // an add-on from before the mark (no `outcome` at all): the same reading
      expect(runNote(kind, apiErr(503, code, {}, msg))).toEqual({ text: msg, tone: 'error' });
    }
  }
});

test('FE4-01: what may have run stays the amber unknown; a plain refusal stays red', async () => {
  const { runNote } = await import('../src/screens/run-note');
  const { physicalOutcome } = await import('../src/api/physical-outcome');
  const timeout = apiErr(504, 'config_timeout', { outcome: 'unknown' }, 'לא ידוע אם ההפעלה בוצעה');
  expect(runNote('script', timeout).tone).toBe('warn');
  expect(runNote('automation', new TypeError('Failed to fetch')).tone).toBe('warn');
  expect(runNote('automation', apiErr(502, 'http_502')).tone).toBe('warn'); // a proxy page: the run may have started
  expect(runNote('automation', apiErr(503, 'ha_unavailable', { outcome: 'unknown' })).tone).toBe('warn'); // the server's word wins
  expect(runNote('automation', apiErr(429, 'run_too_soon', {}, 'מוקדם מדי')).tone).toBe('error');
  // the general reading of other physical commands is unchanged (an NVR pulse 503 without a mark stays unknown)
  expect(physicalOutcome(apiErr(503, 'ha_unavailable'))).toBe('unknown');
  expect(physicalOutcome(apiErr(503, 'ha_unavailable', { outcome: 'not_sent' }))).toBe('refused');
});

// ------------------------------------------------------------------------------------------------ FE4-02: a multi-day snooze, an old alert

test('FE4-02: "snoozed until" and "since" name the day when it is not today (installation zone)', async () => {
  const { zonedUntil, zonedSince } = await import('../src/water/zone-time');
  const now = new Date('2026-11-29T10:00:00Z'); // 12:00 in Israel
  const Z = 'Asia/Jerusalem';
  expect(zonedUntil('2026-11-29T12:10:00Z', now, Z)).toBe('14:10');
  expect(zonedUntil('2026-11-30T12:10:00Z', now, Z)).toBe('מחר 14:10');
  expect(zonedUntil('2026-12-02T12:10:00Z', now, Z)).toBe('02.12.2026 14:10');
  expect(zonedSince('2026-11-29T01:12:00Z', now, Z)).toBe('03:12');
  expect(zonedSince('2026-11-22T01:12:00Z', now, Z)).toBe('22.11.2026 03:12');
  // the same instant in another installation zone is another clock time
  expect(zonedUntil('2026-11-29T12:10:00Z', now, 'Asia/Tokyo')).toBe('21:10');
});

// ------------------------------------------------------------------------------------------------ FE4-03: the installation's clock

test('FE4-03: a datetime-local value is the installation\'s wall clock; the night window is the installation\'s night', async () => {
  const { fromZonedInput, zonedInput } = await import('../src/water/zone-time');
  expect(fromZonedInput('2026-11-29T10:00', 'Asia/Tokyo')?.toISOString()).toBe('2026-11-29T01:00:00.000Z');
  expect(fromZonedInput('2026-11-29T10:00', 'Asia/Jerusalem')?.toISOString()).toBe('2026-11-29T08:00:00.000Z');
  expect(fromZonedInput('2026-03-27T03:30', 'Asia/Jerusalem')?.toISOString()).toBe('2026-03-27T00:30:00.000Z'); // after the summer-time change
  expect(fromZonedInput('', 'Asia/Jerusalem')).toBeNull();
  expect(zonedInput(new Date('2026-11-29T01:00:00Z'), 'Asia/Tokyo')).toBe('2026-11-29T10:00');
  const { lastNightWindow } = await import('../src/api/water');
  // 09:30 in Tokyo = 00:30 UTC: the installation's last night window is Tokyo's 01:00-05:00 of today, whatever the browser's zone
  const w = lastNightWindow({ night_from: '01:00', night_to: '05:00' }, new Date('2026-11-29T00:30:00Z'), 'Asia/Tokyo');
  expect([w.from.toISOString(), w.to.toISOString()]).toEqual(['2026-11-28T16:00:00.000Z', '2026-11-28T20:00:00.000Z']);
  // a window across midnight, while it runs (03:00 Israel): it started yesterday at 22:00 and ends now
  const now = new Date('2026-11-29T01:00:00Z');
  const run = lastNightWindow({ night_from: '22:00', night_to: '05:00' }, now, 'Asia/Jerusalem');
  expect([run.from.toISOString(), run.to.toISOString()]).toEqual(['2026-11-28T20:00:00.000Z', now.toISOString()]);
});

// ------------------------------------------------------------------------------------------------ FE4-05: tabs only where a call can answer

test('FE4-05: announcements, generator and transit need installation scope; the RFQ tab needs tickets.view as every read does', async () => {
  const nav = await import('../src/shell/nav');
  const scoped = (perms: string[], where: 'installation' | 'floor') => (p: string, installationOnly?: boolean) => perms.includes(p) && (where === 'installation' || !installationOnly);
  for (const [href, perm] of [[nav.ANNOUNCE_HREF, 'media.announce'], [nav.INFRA_GENERATOR_HREF, 'generator.view'], ['#/system/transit', 'system.configure']]) {
    expect(nav.tabAllowed(href, scoped([perm], 'floor'))).toBe(false);
    expect(nav.tabAllowed(href, scoped([perm], 'installation'))).toBe(true);
  }
  expect(nav.tabAllowed(nav.TICKETS_RFQS_HREF, scoped(['tickets.costs'], 'installation'))).toBe(false); // the shipped tickets_costs role
  expect(nav.tabAllowed(nav.TICKETS_RFQS_HREF, scoped(['tickets.external'], 'installation'))).toBe(false); // tickets_external
  expect(nav.tabAllowed(nav.TICKETS_RFQS_HREF, scoped(['tickets.view'], 'installation'))).toBe(false); // view alone: not a requester
  expect(nav.tabAllowed(nav.TICKETS_RFQS_HREF, scoped(['tickets.view', 'tickets.costs'], 'floor'))).toBe(true); // any scope, as the server
});

// ------------------------------------------------------------------------------------------------ FE4-07: user switch, lost alarm answers

test('FE4-07: a save of the previous user still on its way never decides what the next user\'s refused save goes back to', async () => {
  const T = await import('../src/shell/tabs-mode');
  let releaseA: (r: Reply) => void = () => undefined;
  const heldA = new Promise<Reply>((r) => (releaseA = r));
  let releaseB: (r: Reply) => void = () => undefined;
  const heldB = new Promise<Reply>((r) => (releaseB = r));
  const refused = { status: 422, body: { code: 'validation', user_message: 'x', retryable: false, correlation_id: 'c', details: {} } };
  let user = 'a';
  await withFetch((_n, c) => {
    if (c.method === 'GET') {
      return user === 'a'
        ? { status: 200, body: { prefs: {}, stored: [], updated_at: null } }
        : { status: 200, body: { prefs: { 'ui.dd_settings_nav': 'tabs' }, stored: ['ui.dd_settings_nav'], updated_at: null } };
    }
    return user === 'a' ? heldA : heldB;
  }, async () => {
    await T.loadTabsMode('u-fe4-a', true);
    const a = settle(T.saveOwnSettingsNav('dropdown')); // user A, slow
    user = 'b';
    await T.loadTabsMode('u-fe4-b', true); // another user signs in without a reload
    expect(T.ownSettingsNav()).toBe('tabs');
    const b = settle(T.saveOwnSettingsNav(null)); // user B, refused later
    releaseA({ status: 200, body: { prefs: { 'ui.dd_settings_nav': 'dropdown' }, stored: ['ui.dd_settings_nav'], updated_at: null } });
    await a;
    releaseB(refused);
    expect(await b).toBeInstanceOf(ApiError);
    expect(T.ownSettingsNav()).toBe('tabs'); // B's own stored value - never A's 'dropdown'
  });
  // leave no signed-in test user behind for the next spec of this worker (module state is shared across files)
  await withFetch(() => ({ status: 200, body: { prefs: {}, stored: [], updated_at: null } }), () => T.loadTabsMode('u-fe4-reset', true));
  expect(T.ownSettingsNav()).toBeNull();
});

test('FE4-07: a lost answer of an alarm command is "not known"; the server\'s own refusals are not', async () => {
  const { answerLost } = await import('../src/api/physical-outcome');
  expect(answerLost(new TypeError('Failed to fetch'))).toBe(true);
  expect(answerLost(apiErr(502, 'http_502'))).toBe(true); // a proxy page
  expect(answerLost(apiErr(504, 'http_504'))).toBe(true);
  expect(answerLost(apiErr(503, 'bridge_not_paired', {}, NOT_PAIRED))).toBe(false); // refused before anything was sent (routers/alarm.py)
  expect(answerLost(apiErr(503, 'code_unreadable'))).toBe(false);
  expect(answerLost(apiErr(429, 'code_locked'))).toBe(false);
});

// ------------------------------------------------------------------------------------------------ FE4-08: the night window a viewer sees

test('FE4-08: without the rules the viewer gets the status\'s window, else none - never the built-in 01:00-05:00', async () => {
  const { viewerNight, nightFlows, DEFAULT_RULES } = await import('../src/api/water');
  const { accessOf } = await import('../src/water/access');
  const st = { enabled: true, can_view: true, can_manage: false, can_configure: false, can_ack: false, can_bills: false, meters: 1 };
  expect(accessOf({ ...st, night_from: '22:00', night_to: '02:00' }).night).toEqual({ night_from: '22:00', night_to: '02:00' });
  expect(accessOf(st).night).toBeNull(); // an older server
  expect(accessOf({ ...st, night_from: '25:00', night_to: '02:00' }).night).toBeNull();
  expect(viewerNight(null, { night_from: '22:00', night_to: '02:00' })).toEqual({ night_from: '22:00', night_to: '02:00' });
  expect(viewerNight(null, null)).toBeNull();
  expect(viewerNight({ rules: { ...DEFAULT_RULES, night_from: '23:00', night_to: '04:00' } }, null)).toEqual({ night_from: '23:00', night_to: '04:00' });
  // no window: no series is read and no figure is invented
  const calls: Call[] = [];
  const meter = { id: 'm1', kind: 'sub', status: 'active', value_l: 1000 } as never;
  const out = await withFetch((_n, c) => {
    calls.push(c);
    return { status: 200, body: { items: [] } };
  }, () => nightFlows([meter, { id: 'm2', kind: 'irrigation', status: 'active', value_l: 5 } as never], null));
  expect(out).toEqual({ m1: null, m2: 'off' });
  expect(calls).toHaveLength(0);
});

leavesNoGlobals();
