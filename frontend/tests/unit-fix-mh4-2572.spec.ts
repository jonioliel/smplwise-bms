import { test, expect } from '@playwright/test';
import { ApiError } from '../src/api/client';
import * as logic from '../src/home/home-p3-logic';
import * as clock from '../src/home/home-playback-clock';
import * as wall from '../src/home/wall-rest-logic';

// FIX-MH4-2572 (fourth deep review of 2.57, maps / home: docs/review/DEEP-REVIEW-2572-MAPS-HOME.md MH4-02, 03, 05, 06, 07, 09), the pure
// rules in Node, through the code the screens run. Each test fails on the train head before the change (57e454601) and passes after it.
// The browser half (the built home interface and plan editor against mocks) is tests/evidence-fix-mh4-2572.spec.ts; the server half
// smplwise_vms/backend/tests/test_fix_mh4_2572.py.
//   npx playwright test -c playwright.unit.config.ts tests/unit-fix-mh4-2572.spec.ts
// The modules are imported as namespaces, and the modules that are new are loaded inside their tests, so that a helper or a module
// missing on the base build fails its test, not the whole file.
const rollbackMod = () => import('../src/screens/geometry-rollback');
const memoMod = () => import('../src/api/request-memo');
const guestMod = () => import('../src/home/home-guest-window');
const zoneMod = () => import('../src/home/home-zone');

const apiErr = (status: number, code: string) => new ApiError(status, { code, user_message: code, retryable: false, correlation_id: 'c', details: {} });

// ------------------------------------------------------------------------------------------------ MH4-02

test.describe('MH4-02: "restore structure" says when the draft is thrown away', () => {
  function rig(differs: boolean | 'fail', answers: unknown[] = [undefined]) {
    const asked: { body: string; danger: boolean }[] = [];
    const sent: boolean[] = [];
    const deps = {
      flush: async () => true,
      draftDiffers: async () => { if (differs === 'fail') throw new Error('net'); return differs; },
      confirm: async (o: { body: string; danger: boolean }) => { asked.push(o); return true; },
      rollback: async (discard: boolean) => { sent.push(discard); const a = answers.shift(); if (a instanceof Error) throw a; },
    };
    return { asked, sent, deps };
  }

  test('a draft with unpublished changes: the confirmation says they are deleted (danger), and only then the server may discard them', async () => {
    const rollback = await rollbackMod();
    const r = rig(true);
    expect(await rollback.runRollback('1.11 10:00', r.deps)).toBe('restored');
    expect(r.asked).toHaveLength(1);
    expect(r.asked[0].danger).toBe(true);
    expect(r.asked[0].body).toContain('יימחקו ולא יישמרו בהיסטוריה');
    expect(r.sent).toEqual([true]);
  });

  test('a draft equal to the published structure: the plain confirmation, nothing discarded', async () => {
    const rollback = await rollbackMod();
    const r = rig(false);
    expect(await rollback.runRollback('1.11 10:00', r.deps)).toBe('restored');
    expect(r.asked[0]).toEqual({ body: expect.not.stringContaining('יימחקו'), danger: false });
    expect(r.sent).toEqual([false]);
  });

  test('the draft check fails: the warning is shown rather than a loss hidden', async () => {
    const rollback = await rollbackMod();
    const r = rig('fail');
    await rollback.runRollback('x', r.deps);
    expect(r.asked[0].danger).toBe(true);
  });

  test('the server finds a draft that changed meanwhile (409 draft_pending): asked again with the warning, then discarded', async () => {
    const rollback = await rollbackMod();
    const r = rig(false, [apiErr(409, 'draft_pending'), undefined]);
    expect(await rollback.runRollback('x', r.deps)).toBe('restored');
    expect(r.asked.map((a) => a.danger)).toEqual([false, true]);
    expect(r.sent).toEqual([false, true]);
  });

  test('the autosave could not be saved: nothing is asked, nothing restored', async () => {
    const rollback = await rollbackMod();
    const r = rig(true);
    expect(await rollback.runRollback('x', { ...r.deps, flush: async () => false })).toBe('not_saved');
    expect(r.asked).toEqual([]);
    expect(r.sent).toEqual([]);
  });
});

// ------------------------------------------------------------------------------------------------ MH4-03

test.describe('MH4-03: unknown is never shown as good news', () => {
  const meter = (state: string) => ({ status: 'active' as const, today_l: 100, month_l: 1000, state: state as 'reporting' });

  test('the leak summary read failed: "unknown", not "no leak"', () => {
    const w = logic.waterView({ items: [meter('reporting')] }, null, {});
    expect(w.leaks).toBe(0);
    expect(logic.leakState(w)).toBe('unknown');
  });

  test('every meter silent: unknown; some silent: partial; all reporting: ok; a leak wins', () => {
    expect(logic.leakState(logic.waterView({ items: [meter('not_reporting'), meter('paused')] }, { open_leaks: 0 }, {}))).toBe('unknown');
    expect(logic.leakState(logic.waterView({ items: [meter('reporting'), meter('not_reporting')] }, { open_leaks: 0 }, {}))).toBe('partial');
    expect(logic.leakState(logic.waterView({ items: [meter('reporting')] }, { open_leaks: 0 }, {}))).toBe('ok');
    expect(logic.leakState(logic.waterView({ items: [meter('not_reporting')] }, { open_leaks: 2 }, {}))).toBe('leak');
  });

  test('house systems: an offline freezer sensor, an unknown supply, a stale lift and a failed read are "not reporting", never "all fine"', () => {
    const fine = { gen: { supply: 'mains', items: [{ state: 'standby' }] }, elev: [{ state: 'active', stale: false }], temps: [{ status: 'ok', stale: false }] };
    expect(logic.sysCounts(fine)).toEqual({ bad: 0, unknown: 0 });
    expect(logic.sysLine(0, 0)).toBe('הכל תקין');
    expect(logic.sysCounts({ ...fine, temps: [{ status: 'offline', stale: false }] })).toEqual({ bad: 0, unknown: 1 });
    expect(logic.sysCounts({ ...fine, gen: { supply: 'unknown', items: [{ state: 'standby' }] } })).toEqual({ bad: 0, unknown: 1 });
    expect(logic.sysCounts({ ...fine, elev: [{ state: 'fault', stale: true }] })).toEqual({ bad: 0, unknown: 1 });
    expect(logic.sysCounts({ ...fine, gen: null, failed: ['gen'] })).toEqual({ bad: 0, unknown: 1 });
    expect(logic.sysLine(0, 2)).not.toBe('הכל תקין');
    expect(logic.sysLine(0, 1)).toBe('דבר אחד לא מדווח כרגע');
    expect(logic.sysLine(1, 3)).toBe('דבר אחד דורש תשומת לב');
  });
});

// ------------------------------------------------------------------------------------------------ MH4-05

test.describe('MH4-05: the guest window and the installation zone', () => {
  // 18:00 in Israel on 2026-11-29 (UTC+2)
  const at18 = Date.parse('2026-11-29T16:00:00Z');

  test('a window that already passed is refused, never turned into "now + 1 hour"', async () => {
    const guest = await guestMod();
    expect(guest.guestWindow({ day: 'today', from: 10, to: 12 }, at18, 'Asia/Jerusalem')).toBeNull();
  });

  test('a window that began starts now; tomorrow is the next calendar date in the zone', async () => {
    const guest = await guestMod();
    const w = guest.guestWindow({ day: 'today', from: 17, to: 20 }, at18, 'Asia/Jerusalem');
    expect(w).toEqual({ from: new Date(at18).toISOString().replace(/\.\d{3}Z$/, 'Z'), until: '2026-11-29T18:00:00Z' });
    const t = guest.guestWindow({ day: 'tom', from: 10, to: 12 }, at18, 'Asia/Jerusalem');
    expect(t).toEqual({ from: '2026-11-30T08:00:00Z', until: '2026-11-30T10:00:00Z' });
  });

  test('"tomorrow" on the eve of the spring change (23:30, the next day is 23 hours) is the next date, not now + 24 h', async () => {
    const guest = await guestMod();
    const eve = Date.parse('2026-03-26T21:30:00Z'); // 23:30 Israel time on Thursday 26.3; the clock goes forward on Friday 27.3
    const t = guest.guestWindow({ day: 'tom', from: 10, to: 12 }, eve, 'Asia/Jerusalem');
    expect(t?.from).toBe('2026-03-27T07:00:00Z'); // 10:00 IDT (UTC+3)
  });

  test('the default hours come from the installation clock, not the browser', async () => {
    const guest = await guestMod();
    // 23:30 UTC is 01:30 in Israel: the next hour there is 02:00
    expect(guest.guestDefaultHours(Date.parse('2026-11-29T23:30:00Z'), 'Asia/Jerusalem')).toEqual({ from: 2, to: 5 });
    expect(guest.guestDefaultHours(Date.parse('2026-11-29T23:30:00Z'), 'America/New_York')).toEqual({ from: 19, to: 22 });
  });

  test('the home zone follows the server answer and the wall night mode reads it', async () => {
    const zone = await zoneMod();
    const s = { night: true, nightStart: 22 * 60, nightEnd: 6 * 60 } as Parameters<typeof wall.isNight>[0];
    const noonUtc = Date.parse('2026-11-29T12:00:00Z'); // 14:00 Israel, 07:00 New York
    try {
      expect(zone.setHomeZone('America/New_York')).toBe(true);
      expect(zone.homeZone()).toBe('America/New_York');
      expect(wall.localMinutes(noonUtc)).toBe(7 * 60);
      expect(zone.setHomeZone('Not/AZone')).toBe(false);
      expect(zone.homeZone()).toBe('America/New_York');
      expect(wall.isNight(s, Date.parse('2026-11-29T09:00:00Z'))).toBe(true); // 04:00 in New York
    } finally {
      zone.setHomeZone('Asia/Jerusalem');
    }
    expect(wall.isNight(s, Date.parse('2026-11-29T09:00:00Z'))).toBe(false); // 11:00 in Israel
  });
});

// ------------------------------------------------------------------------------------------------ MH4-06

test.describe('MH4-06: the recordings day is a calendar date', () => {
  test('"N days back" is a whole date around the clock changes (never now - N x 24 h)', () => {
    // 00:30 on Saturday 28.3.2026 Israel time (IDT, UTC+3) - the day before had only 23 hours
    const after = Date.parse('2026-03-27T21:30:00Z');
    expect(clock.dayOfBack(0, after, 'Asia/Jerusalem')).toBe('2026-03-28');
    expect(clock.dayOfBack(1, after, 'Asia/Jerusalem')).toBe('2026-03-27');
    // 23:30 on Sunday 25.10.2026 (IST, UTC+2) - that day had 25 hours
    const late = Date.parse('2026-10-25T21:30:00Z');
    expect(clock.dayOfBack(1, late, 'Asia/Jerusalem')).toBe('2026-10-24');
  });

  test('after midnight the loaded day is "yesterday" - play keeps asking for that date', () => {
    expect(clock.backOfDay('2026-11-29', Date.parse('2026-11-29T21:59:00Z'), 'Asia/Jerusalem')).toBe(0);
    expect(clock.backOfDay('2026-11-29', Date.parse('2026-11-29T22:01:00Z'), 'Asia/Jerusalem')).toBe(1);
  });
});

// ------------------------------------------------------------------------------------------------ MH4-07 / MH4-09

test.describe('MH4-07 / MH4-09: a second press after a lost answer re-sends the same request id', () => {
  test('same thing within minutes: the same id; another thing, a known answer, or later: a new id', async () => {
    const memo = await memoMod();
    let n = 0;
    const m = new memo.RequestMemo(() => `id-${++n}`);
    const first = m.idFor('A', 0);
    m.unknown('A', first, 0);
    expect(m.idFor('A', 60_000)).toBe(first);
    expect(m.idFor('B', 60_000)).not.toBe(first);
    expect(m.idFor('A', 6 * 60_000)).not.toBe(first);
    m.answered();
    expect(m.idFor('A', 60_000)).not.toBe(first);
  });
});
