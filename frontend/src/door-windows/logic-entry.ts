/**
 * ENTRY-SLIM-2860: the part of door-windows/logic.ts that the first screen needs, in the entry chunk. The rest of that module stays out of it
 * (scripts/lazy-tags-check.mjs, NOT_IN_ENTRY): a module of the entry chunk imports from here, every other one from ./logic.
 */
import type { DoorResult, Incident } from '../api/door-windows';
import type { Tone, SheetStep } from './logic';

// ---------------------------------------------------------------- time (always the door's own IANA zone; never a fixed offset)

const formatters = new Map<string, Intl.DateTimeFormat>();

export function parts(iso: string, zone: string): Record<string, string> {
  const key = zone || 'Asia/Jerusalem';
  let f = formatters.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat('en-GB', { timeZone: key, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short' });
    formatters.set(key, f);
  }
  const out: Record<string, string> = {};
  for (const p of f.formatToParts(new Date(iso))) out[p.type] = p.value;
  return out;
}

/** "HH:MM" of an instant in a zone. */
export function hm(iso: string, zone: string): string {
  const p = parts(iso, zone);
  return `${p.hour}:${p.minute}`;
}

export const RESULT_TONE: Record<DoorResult, Tone> = { pending: 'off', sent: 'acc', acknowledged: 'ok', refused: 'err', unknown: 'warn', skipped: 'off' };

// ---------------------------------------------------------------- emergency

export const AUTO_CLOSE_MS = 20_000;

/** 0..1 of a press-and-hold (the ring). */
export function holdProgress(startedMs: number | null, nowMs: number, holdMs: number): number {
  if (startedMs === null) return 0;
  return Math.max(0, Math.min(1, (nowMs - startedMs) / Math.max(1, holdMs)));
}

/** The sheet's next step. Only these moves exist: a hold completes -> confirm (after the server's prepare); confirm -> sending ->
 * result | error; anything -> choose on cancel / auto-close. There is no path from `choose` straight to `sending`.
 * SCREENS-FIX-A-2520 (SCR-01): `error` draws the choose view with its hold buttons live, so a completed hold from `error` (after the
 * server's fresh prepare) is `confirm` again - one failed prepare / start never leaves the sheet dead. There is still no path from
 * `error` (or `choose`) straight to `sending`: every door action passes the confirm step. */
export function nextStep(step: SheetStep, event: 'held' | 'confirm' | 'sent' | 'failed' | 'cancel' | 'timeout'): SheetStep {
  if (event === 'cancel' || event === 'timeout') return step === 'sending' ? 'sending' : 'choose';
  if ((step === 'choose' || step === 'error') && event === 'held') return 'confirm';
  if (step === 'confirm' && event === 'confirm') return 'sending';
  if (step === 'sending' && event === 'sent') return 'result';
  if ((step === 'sending' || step === 'confirm' || step === 'choose') && event === 'failed') return 'error';
  return step;
}

/** The incident's per-door lines of one phase, the failures first (the headline is "N of M confirmed", never "success"). */
export function incidentLines(inc: Incident, phase: 'apply' | 'release' = 'apply'): NonNullable<Incident['doors']> {
  const rank: Record<DoorResult, number> = { refused: 0, unknown: 1, pending: 2, sent: 3, skipped: 4, acknowledged: 5 };
  return (inc.doors ?? []).filter((d) => d.phase === phase).sort((a, b) => rank[a.state] - rank[b.state] || a.label.localeCompare(b.label, 'he'));
}

/** FIX-WA3-2572 (WA3-02): the partly released incident whose held doors may be released again (the state answers it only while
 * no incident is active). */
export function releaseAgain(inc: Incident | null | undefined): boolean {
  return !!inc && !inc.drill && inc.state === 'released_partial' && (inc.held_doors ?? 0) > 0;
}

/** WKOPENUNK-295: the doors of a live OPEN incident whose OPEN apply ended unknown, with the door name the person must type (the part of the label after the station). */
export function retryableOpenDoors(inc: Incident | null | undefined): { door: string; stationId: string; relay: number; label: string; name: string }[] {
  if (!inc || inc.kind !== 'open' || inc.drill || inc.can_retry_open !== true || !['applying', 'in_effect', 'in_effect_partial'].includes(inc.state)) return [];
  return (inc.doors ?? []).filter((d) => d.phase === 'apply' && d.state === 'unknown').flatMap((d) => {
    const at = d.door.lastIndexOf(':');
    const relay = Number(d.door.slice(at + 1));
    if (at < 1 || !Number.isInteger(relay)) return [];
    const parts = d.label.split(' · ');
    return [{ door: d.door, stationId: d.door.slice(0, at), relay, label: d.label, name: parts[parts.length - 1] }];
  });
}

/** LOWS-FRONTEND-2550 (review SCR-41): the scope one emergency kind acts on for the scope chosen in the sheet - only that exact scope.
 * The picker lists the scopes of both kinds together; a scope that only one kind has used to fall back to the OTHER kind's first scope
 * (possibly the whole installation) for the other button. `undefined`: this kind cannot act on the chosen scope (its button is shown
 * disabled, saying so). */
export function scopeForKind<T extends { scope_type: string; scope_id: string }>(scopes: readonly T[], key: string): T | undefined {
  return scopes.find((s) => `${s.scope_type}:${s.scope_id}` === key);
}
