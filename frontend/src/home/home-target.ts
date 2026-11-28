// FIX-HOME-MAPS-2570 (MH-02): the order of an A/C's commands when +/- is tapped on a unit that is off. The first tap turns the unit on
// (a mode command, which settles after seconds) and only then sends its setpoint; a second tap inside that window used to send ITS
// setpoint at once and the first tap's older setpoint then went out last and won, while the tile showed the second. Here the zone keeps
// the newest target asked for and the turn-on in flight: a setpoint that waited is sent only by the NEWEST tap, with the newest value.
// Nothing is retried; a failed turn-on is the answer of every tap that waited for it.
//
// FIX-MH3-2571 (deep review 2.57 MH3-01): every way the turn-on can end releases the unit - its own answer (success or failure), a mode
// key or "off" pressed while it is in flight (`modeChanged`: that newer command supersedes the turn-on, whose own answer is then dropped
// and never arrives), a send that reports itself superseded, and a turn-on that gives no answer at all within `capMs` (unknown: said so,
// never "failed" and never "done"). The unit's later +/- then send at once again. After a mode key the waiting tap sends the newest target
// (the newer command gave the unit its mode); after "off" it sends nothing (a setpoint must not wake a unit the person just turned off).
export interface TargetOutcome { ok: boolean; note: string | null; /** the outcome is not known (amber, check before sending again) */ unknown?: boolean; /** a newer command for the same key replaced this one */ superseded?: boolean }
type TargetSend = (key: string, id: string, action: string, args: Record<string, unknown>) => Promise<TargetOutcome>;
interface TargetZone { id: string; min: number; max: number }

/** How a turn-on in flight ended for the taps that wait for it. */
type TurnOnEnd = { kind: 'answer'; o: TargetOutcome } | { kind: 'mode'; mode: string | null };

interface TurnOn { done: Promise<TurnOnEnd>; end: (e: TurnOnEnd) => void }

export interface TargetSenderOptions {
  /** the longest a turn-on may stay without an answer before the waiting taps are told it is unknown (default 30 s: the A/C window is 15 s) */
  capMs?: number;
  /** the words of that unknown answer */
  unknownNote?: string | null;
  /** the timer (tests pass their own); returns its cancel */
  timer?: (fn: () => void, ms: number) => () => void;
}

const realTimer = (fn: () => void, ms: number): (() => void) => {
  const h = setTimeout(fn, ms);
  return () => clearTimeout(h);
};

export function makeTargetSender(send: TargetSend, onModeFor: (z: TargetZone & { modes: string[] }) => string | null, opts: TargetSenderOptions = {}) {
  const want = new Map<string, { target: number }>();
  const turningOn = new Map<string, TurnOn>();
  const capMs = opts.capMs ?? 30_000;
  const timer = opts.timer ?? realTimer;
  const unknown = (): TurnOnEnd => ({ kind: 'answer', o: { ok: false, note: opts.unknownNote ?? null, unknown: true } });

  function startTurnOn(id: string, mode: string): TurnOn {
    let resolve: (e: TurnOnEnd) => void = () => undefined;
    let ended = false;
    let cancelCap: () => void = () => undefined;
    const t: TurnOn = {
      done: new Promise<TurnOnEnd>((r) => (resolve = r)),
      end: (e) => {
        if (ended) return;
        ended = true;
        cancelCap();
        if (turningOn.get(id) === t) turningOn.delete(id);
        resolve(e);
      },
    };
    turningOn.set(id, t);
    cancelCap = timer(() => t.end(unknown()), capMs);
    send(`home:${id}:mode`, id, 'climate.set_hvac_mode', { hvac_mode: mode }).then(
      (o) => t.end(o.superseded ? { kind: 'mode', mode: null } : { kind: 'answer', o }),
      () => t.end(unknown()),
    );
    return t;
  }

  const setTarget = async (z: TargetZone & { modes: string[] }, target: number, wasOff: boolean): Promise<TargetOutcome> => {
    const mine = { target: Math.max(z.min, Math.min(z.max, target)) };
    want.set(z.id, mine);
    const forget = () => { if (want.get(z.id) === mine) want.delete(z.id); };
    let t = turningOn.get(z.id);
    if (wasOff && !t) {
      const mode = onModeFor(z);
      if (!mode) { forget(); return { ok: false, note: null }; }
      t = startTurnOn(z.id, mode);
    }
    if (t) {
      const e = await t.done;
      if (e.kind === 'answer' && !e.o.ok) { forget(); return e.o; }
      // superseded by "off" (or by a command this sender does not know): no setpoint - the newer command decides the unit's state
      if (e.kind === 'mode' && (e.mode === null || e.mode === 'off')) { forget(); return { ok: true, note: null }; }
      if (want.get(z.id) !== mine) return { ok: true, note: null }; // a newer tap sends the setpoint itself
    }
    forget();
    return send(`home:${z.id}`, z.id, 'climate.set_temperature', { temperature: mine.target });
  };

  /** A mode key or "off" was pressed for this unit (it supersedes the turn-on in flight, if any): release the taps that wait for it. */
  const modeChanged = (id: string, mode: string): void => turningOn.get(id)?.end({ kind: 'mode', mode });

  return Object.assign(setTarget, { modeChanged });
}
