// HOME-SIMPLE-2420: every control of the home interface, through the existing control paths only:
// a device -> POST /ha/entities/{id}/actions (api/device-commands runCommand: the same permission, confirmation and audit as the
// devices screens); a room / the house off -> the bulk lights_off route where the person may run bulk actions, else one command per
// light (never a non-light switch); a scene -> the scene apply route; a door -> lock.unlock with the explicit confirmation the server
// asks for (routed to the door authority). Nothing here retries a physical command.
import { debouncedCommand, runCommand, type CommandState } from '../api/device-commands';
import { followBulk, previewBulk, runBulk, type BulkScope } from '../api/device-bulk';
import { httpAutomations } from '../api/automations';
import { describeError } from '../api/client';
import { physicalOutcome } from '../api/physical-outcome';
import type { DoorResult } from '../api/door-result';
import { tr } from '../i18n/msg/home';
import { makeTargetSender } from './home-target';
import { runHomeScene, type SceneOutcome } from './home-scene-run';
import type { RunAsk } from '../api/run-confirm';
import type { HLight, HLoad, HRoom, HShade, HZone, HDoor, HScene } from './home-api';
import type { ShadeCmd } from './home-shades-logic';

/** `unknown`: the command may have left and its result is not known (amber, "check before sending again" - never "failed", never
 * "done"). `superseded`: a newer command for the same control replaced it (only `run(..., settleSuperseded)` reports it). `door`
 * (DOOR-RESULT-2630): a door opening's result - the stations screen's words (api/door-result.ts); a door shows it instead of its own words. */
export type Outcome = { ok: boolean; note: string | null; unknown?: boolean; superseded?: boolean; door?: DoorResult };
/** FIX-MH3-2571 (MH3-04): a turn-off of several devices - how many were asked and how many did not confirm (or were not sent). */
export type OffOutcome = Outcome & { total: number; missing: number };
const domainOf = (id: string) => id.split('.')[0];

// MEDIUM-REST-2540 (SCR-30): the devices this person's commands are acting on, so an overview read does not put back the state from
// before the tap. A hold ends when the command settles; one that never settles (a newer command for the same device superseded it)
// counts for HOLD_MAX_MS at most.
const HOLD_MAX_MS = 20_000;
const holds = new Map<string, Map<number, number>>(); // entity -> hold -> started at
const touched = new Map<string, number>(); // entity -> the last command sent from this screen
let holdSeq = 0;

function hold(id: string): () => void {
  const n = ++holdSeq;
  const at = Date.now();
  let m = holds.get(id);
  if (!m) holds.set(id, (m = new Map()));
  m.set(n, at);
  touched.set(id, at);
  return () => {
    const mm = holds.get(id);
    if (!mm) return;
    mm.delete(n);
    if (!mm.size) holds.delete(id);
  };
}

/** The devices whose state the screen shows from this person's own command: one still in flight, or one sent at or after `since` (a read
 * that started before the tap answers the old state). */
export function localIds(since: number, now = Date.now()): Set<string> {
  const out = new Set<string>();
  for (const [id, m] of holds) {
    for (const [n, at] of m) if (now - at >= HOLD_MAX_MS) m.delete(n);
    if (m.size) out.add(id);
    else holds.delete(id);
  }
  for (const [id, at] of touched) {
    if (at >= since) out.add(id);
    else if (now - at >= HOLD_MAX_MS) touched.delete(id);
  }
  return out;
}

/** One command. A command superseded by a newer one with the same key never hears its own outcome (runCommand drops it: the newer one
 * tells the screen what to show), so its promise stays pending - except with `settleSuperseded` (FIX-MH3-2571, MH3-01: the A/C turn-on
 * that later taps wait for), which then settles as `{ ok: false, superseded: true }` once runCommand is done with it. */
function run(key: string, id: string, action: string, args: Record<string, unknown> = {}, confirmed = false, settleSuperseded = false, stationDoor = false): Promise<Outcome> {
  const release = hold(id);
  return new Promise((resolve) => {
    let settled = false;
    void runCommand(key, domainOf(id), id, action, args, true, (s: CommandState<boolean>) => {
      if (s.phase === 'pending') return;
      settled = true;
      // FIX-MH3-2571: a rollback without an answer is unknown (amber), not a failure (the review of the row: a lost turn-on answer read red)
      resolve({ ok: s.phase !== 'rolled_back', note: s.note, ...(s.phase === 'rolled_back' && s.unknown ? { unknown: true } : {}), ...(s.door ? { door: s.door } : {}) });
    }, { confirmed, stationDoor }).finally(() => {
      release();
      if (settleSuperseded && !settled) resolve({ ok: false, note: null, superseded: true });
    });
  });
}

export const setPower = (x: HLight | HLoad, on: boolean) => run(`home:${x.id}`, x.id, `${domainOf(x.id)}.turn_${on ? 'on' : 'off'}`);

const dimmer = debouncedCommand<number>(280);
const dimHolds = new Map<string, () => void>(); // a drag's newer value supersedes the older one at once: its hold ends with it
export function setLevel(l: HLight, v: number, done: (o: Outcome) => void): void {
  dimHolds.get(l.id)?.();
  const release = hold(l.id);
  dimHolds.set(l.id, release);
  dimmer(`home:${l.id}`, 'light', l.id, v <= 0 ? 'light.turn_off' : 'light.turn_on', v <= 0 ? {} : { brightness_pct: Math.max(1, Math.min(100, Math.round(v))) }, v, (s) => {
    if (s.phase === 'pending') return;
    release();
    if (dimHolds.get(l.id) === release) dimHolds.delete(l.id);
    done({ ok: s.phase !== 'rolled_back', note: s.note });
  });
}

/** Lights off in a set of rooms: lights and light-typed switches only (a boiler, a fridge, a socket never). `lit` = the lights that
 * were on BEFORE the screen showed them off (MEDIUM-REST-2540: the screen turns them off at once, so reading `on` here found none). */
export async function lightsOff(rooms: HRoom[], scope: { kind: BulkScope; id: string; building?: string } | null, lit: HLight[] = rooms.flatMap((r) => r.lights.filter((l) => l.on && l.can))): Promise<OffOutcome> {
  if (scope) {
    const release = lit.map((l) => hold(l.id));
    let step: 'preview' | 'run' | 'follow' = 'preview';
    try {
      // MULTI-BUILDING-HOME-2500 (owner Q66): "כבה הכל" of one building names it - the server cuts the scope to that building's areas
      const p = await previewBulk(scope.kind, scope.id, 'lights_off', undefined, undefined, undefined, scope.building);
      step = 'run';
      const first = await runBulk(scope.kind, scope.id, 'lights_off', p.digest, undefined, undefined, undefined, scope.building);
      step = 'follow';
      const r = await followBulk(first, () => undefined);
      // FIX-MH3-2571 (MH3-04): the counts decide - one confirmed light of thirty is not "done"; a run still going after the follow's
      // window is not known yet
      const c = r.counts;
      const missing = Math.max(0, c.total - c.confirmed - (c.sent ?? 0));
      return { ok: missing === 0 && r.done, note: null, total: c.total, missing, unknown: !r.done };
    } catch (err) {
      // nothing was sent when the preview failed or the run was refused; a lost answer of the run (or of its follow) is unknown
      const unknown = step === 'follow' || (step === 'run' && physicalOutcome(err) === 'unknown');
      return { ok: false, note: describeError(err), total: lit.length, missing: lit.length, unknown };
    } finally {
      for (const f of release) f();
    }
  }
  // MH4-04: each command settles even when a newer tap on the same light replaces it (`settleSuperseded`), so the batch always ends
  return several(await Promise.all(lit.filter((l) => l.can).map((l) => run(`home:${l.id}`, l.id, `${domainOf(l.id)}.turn_off`, {}, false, true))));
}

/** A batch of single commands: a command replaced by a newer one for the same device (the person's own later tap) is that tap's business
 * - neither missing nor confirmed here. */
function several(res: Outcome[]): OffOutcome {
  const bad = res.filter((o) => !o.ok && !o.superseded);
  return { ok: !bad.length, note: bad[0]?.note ?? null, total: res.length, missing: bad.length, unknown: bad.some((o) => o.unknown) };
}

/** The zones to turn off, as the caller read them BEFORE the screen showed them off (MEDIUM-REST-2540: reading `mode` here found every
 * zone already "off" - the A/C of "room off" was never sent). */
export async function climateOff(zones: HZone[]): Promise<OffOutcome> {
  // FIX-MH3-2571 (fourth review MH4-04): "room off" / "house off" is an "off" of the unit too - a "+" waiting for its turn-on is released
  // and sends no setpoint after the turn-off (it would wake the unit and replace the turn-off's command)
  const on = zones.filter((z) => z.can);
  for (const z of on) sendTarget.modeChanged(z.id, 'off');
  return several(await Promise.all(on.map((z) => run(`home:${z.id}`, z.id, 'climate.turn_off', {}, false, true))));
}

/** MEDIUM-REST-2540 (SCR-31): the mode a zone that is off is turned on with when its target is changed - cool when the unit offers it,
 * else its first mode other than off; null when it offers no other mode (it cannot be turned on from here). */
export function onModeFor(z: Pick<HZone, 'modes'>): string | null {
  return z.modes.includes('cool') ? 'cool' : z.modes.find((m) => m !== 'off') ?? null;
}

/** A new target. A zone that WAS off (`wasOff`, read before the screen showed it on - SCR-31: the screen's own optimistic mode hid it, so
 * only the setpoint was sent and the unit stayed off) is turned on first with `onModeFor`, then gets the setpoint. */
const sendTarget = makeTargetSender((key, id, action, args) => run(key, id, action, args, false, action === 'climate.set_hvac_mode'), onModeFor, {
  unknownNote: tr('לא ידוע אם המזגן נדלק. בדקו אותו לפני ששולחים שוב.'),
});
export const setTarget = (z: HZone, target: number, wasOff = z.mode === 'off'): Promise<Outcome> => sendTarget(z, target, wasOff);

/** A mode key or "off". FIX-MH3-2571 (MH3-01): it supersedes a turn-on that +/- started (the same key), so the taps waiting for that
 * turn-on are released first - after a mode they send the newest target, after "off" nothing. */
export const setMode = (z: HZone, mode: string) => {
  sendTarget.modeChanged(z.id, mode);
  return mode === 'off' ? run(`home:${z.id}:mode`, z.id, 'climate.turn_off') : run(`home:${z.id}:mode`, z.id, 'climate.set_hvac_mode', { hvac_mode: mode });
};

/** A shutter: open / close are movements the server asks to confirm (the screen asks for a second tap first); stop never waits. */
export const moveShade = (s: HShade, v: 'open' | 'close' | 'stop') =>
  run(`home:${s.id}`, s.id, v === 'open' ? 'cover.open_cover' : v === 'close' ? 'cover.close_cover' : 'cover.stop_cover', {}, v !== 'stop');

/** SHADES-HOME-2590: one command of the shade card (home-shades-logic.ts `step`): a position, an end, a tilt or stop - the same route,
 * permission and audit as the devices screen's cover controls. Every movement was confirmed on screen first (`confirmed`); stop never
 * waits. Position / open / close / stop share one key (a stop supersedes the movement it ends), the tilt has its own. */
export const shadeCommand = (s: HShade, cmd: ShadeCmd) =>
  run(`home:${s.id}${cmd.action === 'cover.set_cover_tilt_position' ? ':tilt' : ''}`, s.id, cmd.action, cmd.args, cmd.action !== 'cover.stop_cover');

/** Open a door: the person already confirmed on screen; the server checks the door permission itself and audits the attempt. */
export const openDoor = (d: HDoor) => run(`home:${d.id}`, d.id, 'lock.unlock', {}, true, true, d.wiskey);
/** HOME-ONCE-2850: an answer that does not say whether the door was locked is told as that, never as the bare connection sentence. */
export const lockDoor = async (d: HDoor): Promise<Outcome> => {
  const o = await run(`home:${d.id}`, d.id, 'lock.lock', {}, true, true);
  return o.unknown ? { ...o, note: lockUnknownText() } : o;
};
export const lockUnknownText = (): string => tr('לא ידוע אם הפקודה בוצעה · בדקו במקום לפני שליחה חוזרת');

/** A scene (RELEASE-2570-TRAIN): the shared run-with-confirmation rule and the unknown-outcome reading (home-scene-run.ts); `ask` is the
 * home screen's own question (already answered yes for a scene it asked about before the press); `once` carries each request (home-once.ts). */
export const applyScene = (s: HScene, ask: RunAsk, once: (send: () => Promise<unknown>) => Promise<unknown>): Promise<SceneOutcome> =>
  runHomeScene({ id: s.id, name: s.name, sensitive: s.sensitive, unknown_effects: !!s.unknownEffects, targets: [] },
    (o) => once(() => httpAutomations.applyScene(s.id, o)), ask, describeError);
