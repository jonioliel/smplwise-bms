import { test, expect } from '@playwright/test';
import { ApiError } from '../src/api/client';
import type { BulkPreview, BulkRecord } from '../src/api/device-bulk';
import type { CreatedRoom } from '../src/plan-wizard/wizard-backend';
import * as rooms from '../src/plan-wizard/wizard-rooms';
import * as pins from '../src/screens/pin-save';
import * as site from '../src/screens/site-off-run';
import * as roomBulk from '../src/screens/map-room-bulk';
import { physicalOutcome } from '../src/api/physical-outcome';
import { makeTargetSender, type TargetOutcome } from '../src/home/home-target';
import { sceneSuggestions } from '../src/home/home-favgrid';

// FIX-MH3-2571 (third deep review of 2.57, maps / home: docs/review/DEEP-REVIEW-2571-MAPS-HOME.md MH3-01, 02, 05, 06, 07), the pure
// rules in Node, through the code the screens run. Each test fails on the train head before the change (6ea807b2e..831da0898) and passes
// after it. The browser half (the built home interface against mocks) is tests/evidence-fix-mh3-2571.spec.ts.
//   npx playwright test -c playwright.unit.config.ts tests/unit-fix-mh3-2571.spec.ts
// The modules are imported as namespaces so that a helper missing on the base build fails its test, not the whole file.

const apiErr = (status: number, code: string) => new ApiError(status, { code, user_message: code, retryable: false, correlation_id: 'c', details: {} });
const HUNG = Symbol('hung');
/** The promise's value, or HUNG when it is still pending after `ms` (the regression: a tap that never settles). */
const within = <T>(p: Promise<T>, ms = 300): Promise<T | typeof HUNG> => Promise.race([p, new Promise<typeof HUNG>((r) => setTimeout(() => r(HUNG), ms))]);
const tick = () => new Promise<void>((r) => setTimeout(r, 2));

// ------------------------------------------------------------------------------------------------ MH3-01

test.describe('MH3-01: an A/C turn-on superseded by a mode key or "off" never blocks the unit', () => {
  const Z = { id: 'climate.office', min: 16, max: 30, modes: ['off', 'cool', 'heat'] };

  /** `run()` of home-actions: a command whose key is used again never hears its own outcome (runCommand drops it), so its promise stays
   *  pending - the reviewer's probe. Every other command answers at once with `ok`, the turn-on only when the test releases it. */
  function rig() {
    const sent: { key: string; action: string; args: Record<string, unknown> }[] = [];
    const current = new Map<string, number>();
    let seq = 0;
    let releaseTurnOn: (o: TargetOutcome) => void = () => undefined;
    const send = (key: string, _id: string, action: string, args: Record<string, unknown>): Promise<TargetOutcome> => {
      const n = ++seq;
      current.set(key, n);
      sent.push({ key, action, args });
      const answer = action === 'climate.set_hvac_mode' && sent.filter((s) => s.action === 'climate.set_hvac_mode').length === 1
        ? new Promise<TargetOutcome>((r) => (releaseTurnOn = r))
        : Promise.resolve({ ok: true, note: null });
      // a superseded command's outcome is dropped: it never settles
      return answer.then((o) => (current.get(key) === n ? o : new Promise<TargetOutcome>(() => undefined)));
    };
    return { sent, send, release: (o: TargetOutcome = { ok: true, note: null }) => releaseTurnOn(o) };
  }
  type Sender = ReturnType<typeof makeTargetSender> & { modeChanged?: (id: string, mode: string) => void };
  /** What home-actions `setMode` does: tells the sender, then sends the mode with the turn-on's key. */
  const pressMode = (r: ReturnType<typeof rig>, set: Sender, mode: string) => {
    set.modeChanged?.(Z.id, mode);
    return mode === 'off' ? r.send(`home:${Z.id}:mode`, Z.id, 'climate.turn_off', {}) : r.send(`home:${Z.id}:mode`, Z.id, 'climate.set_hvac_mode', { hvac_mode: mode });
  };
  const temps = (r: ReturnType<typeof rig>) => r.sent.filter((s) => s.action === 'climate.set_temperature').map((s) => s.args.temperature);

  test('"+" on the unit that is off, then "Heating" before the turn-on answered: the waiting tap and every later tap send their target', async () => {
    const r = rig();
    const set = makeTargetSender(r.send, () => 'cool') as Sender;
    const first = set(Z, 25, true);
    await pressMode(r, set, 'heat');
    r.release(); // the turn-on answers late: its outcome is dropped (superseded)
    expect(await within(first)).not.toBe(HUNG);
    expect(await within(set(Z, 26, false))).not.toBe(HUNG);
    expect(await within(set(Z, 27, false))).not.toBe(HUNG);
    expect(r.sent.filter((s) => s.action === 'climate.set_hvac_mode').map((s) => s.args.hvac_mode)).toEqual(['cool', 'heat']);
    expect(temps(r)).toEqual([25, 26, 27]);
    expect(temps(r).at(-1)).toBe(27); // the value the screen shows is the value sent last
  });

  test('"+" then "Off" before the turn-on answered: the waiting tap sends nothing; "+" again turns the unit on and sends its target', async () => {
    const r = rig();
    const set = makeTargetSender(r.send, () => 'cool') as Sender;
    const first = set(Z, 25, true);
    await pressMode(r, set, 'off');
    expect(await within(first)).toEqual({ ok: true, note: null });
    expect(temps(r)).toEqual([]); // no setpoint wakes a unit the person just turned off
    const again = set(Z, 26, true); // the second turn-on answers at once in the rig
    await tick();
    expect(await within(again)).not.toBe(HUNG);
    expect(r.sent.map((s) => s.action)).toEqual(['climate.set_hvac_mode', 'climate.turn_off', 'climate.set_hvac_mode', 'climate.set_temperature']);
    expect(temps(r)).toEqual([26]);
  });

  test('a turn-on that never answers is "unknown" after the cap, never a silent wait; the next tap sends at once', async () => {
    const sent: string[] = [];
    let fire: () => void = () => undefined;
    const send = (_k: string, _id: string, action: string): Promise<TargetOutcome> => {
      sent.push(action);
      return action === 'climate.set_hvac_mode' ? new Promise<TargetOutcome>(() => undefined) : Promise.resolve({ ok: true, note: null });
    };
    const set = makeTargetSender(send, () => 'cool', { capMs: 30_000, unknownNote: 'unknown', timer: (fn: () => void) => { fire = fn; return () => undefined; } } as never);
    const first = set(Z, 25, true);
    fire(); // the cap's time is up
    const o = await within(first);
    expect(o).toMatchObject({ ok: false, unknown: true, note: 'unknown' });
    expect(await within(set(Z, 26, false))).toEqual({ ok: true, note: null });
    expect(sent).toEqual(['climate.set_hvac_mode', 'climate.set_temperature']);
  });

  test('a send that reports itself superseded also releases the unit (the A/C turn-on of home-actions settles that way)', async () => {
    const sent: string[] = [];
    const send = (_k: string, _id: string, action: string): Promise<TargetOutcome> => {
      sent.push(action);
      return Promise.resolve(action === 'climate.set_hvac_mode' ? { ok: false, note: null, superseded: true } : { ok: true, note: null });
    };
    const set = makeTargetSender(send, () => 'cool');
    expect(await within(set(Z, 25, true))).toEqual({ ok: true, note: null }); // no setpoint: the newer command decides the unit's state
    expect(await within(set(Z, 26, false))).toEqual({ ok: true, note: null });
    expect(sent).toEqual(['climate.set_hvac_mode', 'climate.set_temperature']);
  });
});

// ------------------------------------------------------------------------------------------------ MH3-02

const preview = (id: string): BulkPreview => ({ scope: 'area', id, name: id, floor_name: null, kind: 'all_off', kind_label: '', count: 2, targets: [], by_domain: {}, domain_labels: {}, skipped: { already: 0, unavailable: 0 }, excluded: [], never_included: {}, digest: 'd-' + id, note: '', server_time_ms: 0 } as unknown as BulkPreview);
const record = (id: string): BulkRecord => ({ id, scope: 'area', scope_id: id, scope_name: null, kind: 'all_off', kind_label: '', status: 'waiting', done: false, all_confirmed: false, counts: { queued: 0, accepted: 2, confirmed: 0, sent: 0, not_confirmed: 0, refused: 0, unknown: 0, total: 2 }, items: [], note: '' } as unknown as BulkRecord);
const three: site.SitePreview[] = [{ b: 'A', p: preview('a') }, { b: 'B', p: preview('b') }, { b: 'C', p: preview('c') }];
const names = (ids: readonly string[]) => ids.map((x) => `בניין ${x}`).join(', ');

async function failAtB(reason: unknown): Promise<site.SiteRunError> {
  let n = 0;
  const err = await site.startSiteRuns(three, async (p) => { n += 1; if (n === 2) throw reason; return record(p.id); }, () => undefined).then(() => null, (e: unknown) => e);
  expect(err).toBeInstanceOf(site.SiteRunError);
  return err as site.SiteRunError;
}

test.describe('MH3-02: a building request with no answer is unknown, not "failed and nothing sent from it on"', () => {
  for (const [what, reason] of [['a dropped connection', new TypeError('Failed to fetch')], ['a proxy 502', apiErr(502, 'bad_gateway')], ['a 504 time-out', apiErr(504, 'gateway_timeout')]] as const) {
    test(`${what}: amber "not known whether B's request arrived"; only C "nothing was sent"`, async () => {
      const err = await failAtB(reason);
      expect(err.unknown).toBe(true);
      const note = site.siteFailNote(err, three, names, 'x');
      expect(note.unknown).toBe(true);
      expect(note.text).toContain('נשלח אל: בניין A.');
      expect(note.text).toContain('לא ידוע אם הבקשה של בניין B התקבלה');
      expect(note.text).not.toContain('נכשלה');
      expect(note.text).toContain('לא נשלח דבר אל: בניין C.');
    });
  }
  test('a refusal (409 target_changed) keeps the "failed, nothing was sent from it on" sentence', async () => {
    const err = await failAtB(apiErr(409, 'target_changed'));
    expect(err.unknown).toBe(false);
    const note = site.siteFailNote(err, three, names, 'x');
    expect(note.unknown).toBe(false);
    expect(note.text).toContain('הבקשה של בניין B נכשלה, וממנה והלאה לא נשלח דבר: x');
  });
  test('the first building with no answer: unknown too (no "sent to" line)', async () => {
    const err = await site.startSiteRuns(three, async () => { throw new TypeError('Failed to fetch'); }, () => undefined).then(() => null, (e: unknown) => e) as site.SiteRunError;
    const note = site.siteFailNote(err, three, names, 'x');
    expect(note.unknown).toBe(true);
    expect(note.text).not.toContain('נשלח אל:');
    expect(note.text).toContain('לא ידוע אם הבקשה של בניין A התקבלה');
  });
});

// ------------------------------------------------------------------------------------------------ MH3-05

/** The floor's rooms on the server; a delete may fail. The wizard backend's accept: the earlier rooms are dropped first, by the shared rule. */
class ZoneServer implements rooms.RoomsSaveBackend {
  live = new Map<string, string>();
  private seq = 0;
  constructor(private failDelete: (id: string) => unknown = () => null) {}
  async acceptRooms(rs: { polygon: { x: number; y: number }[]; name: string }[], _r: boolean, dropFirst: string[]): Promise<CreatedRoom[]> {
    await rooms.dropEarlierRooms(dropFirst, async (id) => {
      const e = this.failDelete(id);
      if (e) throw e;
      if (!this.live.delete(id)) throw apiErr(404, 'not_found');
    });
    return rs.map((r) => {
      const id = `z${++this.seq}`;
      this.live.set(id, r.name);
      return { id, revision: 1, polygon: r.polygon, level_id: null };
    });
  }
  async tagRoom(): Promise<void> {}
}
const rows = (...n: string[]): rooms.RoomToSave[] => n.map((name, i) => ({ polygon: [{ x: i, y: 0 }], name, kind: 'room', tags: [], areaId: null }));

test.describe('MH3-05: the wizard reports a failed delete of the earlier rooms and keeps knowing them', () => {
  test('a refused / lost delete stops before anything new is created; the wizard still owns the first set; the next save replaces it', async () => {
    let refuse = true;
    const server = new ZoneServer((id) => (refuse && id === 'z2' ? new TypeError('Failed to fetch') : null));
    let created: CreatedRoom[] = [];
    const keep = (m: CreatedRoom[]) => (created = m);
    await rooms.saveWizardRooms(server, rows('סלון', 'מטבח'), false, created, keep); // the first set: z1, z2
    const first = created.map((c) => c.id);
    const err = await rooms.saveWizardRooms(server, rows('סלון', 'מטבח'), false, created, keep).then(() => null, (e: unknown) => e as Error);
    expect(err?.message ?? '').toContain('החדרים מהשמירה הקודמת לא הוסרו');
    expect(created.map((c) => c.id)).toEqual(first); // the wizard keeps knowing them
    expect([...server.live.keys()]).toEqual(['z2']); // nothing new was created beside them (z1 was removed, z2 was not)
    refuse = false;
    await rooms.saveWizardRooms(server, rows('סלון', 'מטבח'), false, created, keep); // z1 answers 404 now (already gone) - passed over
    expect(server.live.size).toBe(2);
    expect(created.map((c) => c.id).sort()).toEqual([...server.live.keys()].sort());
  });
  test('only a 404 is passed over; a 403 / 409 stops', async () => {
    for (const status of [403, 409]) {
      const e = await rooms.dropEarlierRooms(['a'], async () => { throw apiErr(status, 'x'); }).then(() => null, (x: unknown) => x);
      expect(e, String(status)).toBeInstanceOf(Error);
    }
    expect(await rooms.dropEarlierRooms(['a', 'b'], async () => { throw apiErr(404, 'not_found'); })).toBeUndefined();
  });
});

// ------------------------------------------------------------------------------------------------ MH3-06 / MH3-07 (the editor's rule)

test.describe('MH3-06 / MH3-07: an action that reloads or leaves the floor saves the pin moves first, and runs only when none is left', () => {
  test('nothing unsaved: runs without a save; a save that fails: does not run', async () => {
    let saves = 0;
    expect(await pins.savedBefore(() => 0, async () => { saves += 1; return true; })).toBe(true);
    expect(saves).toBe(0);
    expect(await pins.savedBefore(() => 3, async () => false)).toBe(false);
  });
  test('a pin moved during the save gets one more save; still unsaved after it -> the action does not run', async () => {
    let left = 2;
    let saves = 0;
    expect(await pins.savedBefore(() => left, async () => { saves += 1; left = saves === 1 ? 1 : 0; return true; })).toBe(true);
    expect(saves).toBe(2);
    left = 2;
    expect(await pins.savedBefore(() => left, async () => { left = 1; return true; })).toBe(false); // the move keeps coming: stop, say so
  });
});

test('MH3-07: after a leaving / night scene a jammed, locking or unlocking lock is not offered as an unlocked door', () => {
  const door = (id: string, phase: string | null) => ({ id, ok: true, can: true, locked: false, wiskey: false, kind: 'door' as const, known: true, phase });
  for (const icon of ['leave', 'night']) {
    const s = sceneSuggestions(icon, [], [door('lock.a', 'jammed'), door('lock.b', 'locking'), door('lock.c', 'unlocking'), door('lock.d', null)]);
    expect(s).toEqual([{ kind: 'lock', doors: [door('lock.d', null)] }]);
    expect(sceneSuggestions(icon, [], [door('lock.a', 'jammed')])).toEqual([]);
  }
});

test('FE3-09: the floor-map room "all off" counts a command with no answer as unknown (its own line), never as "did not go off"', () => {
  const thrown = (err: unknown) => roomBulk.bulkThrownOutcome(physicalOutcome(err));
  expect(thrown(new TypeError('Failed to fetch'))).toBe('unknown');
  expect(thrown(apiErr(504, 'action_outcome_unknown'))).toBe('unknown');
  expect(thrown(apiErr(403, 'forbidden'))).toBe('failed');
  // two of three unknown, none refused: the card still says something (amber), and "not turned off" is zero
  expect(roomBulk.bulkResultOf(0, 3, 2)).toEqual({ failed: 0, total: 3, unknown: 2 });
  expect(roomBulk.bulkResultOf(1, 3, 0)).toEqual({ failed: 1, total: 3, unknown: 0 });
  expect(roomBulk.bulkResultOf(0, 3, 0)).toBeNull();
});
