/** RECORDING-PROOF-2640: the pure rules of the recording proof screen (no fetch, no DOM) - the words and tone of a camera's state, why a
 * night is unknown, the number formats and the list order. Node unit specs import this module directly (tests/unit-recording-proof-2640). */
import type { RecordingProofCamera } from './generated/wire-recording-proof';

export type ProofCamera = RecordingProofCamera;

/** The previous local month as YYYY-MM (the month a certificate is issued for by default, api/recording-certificate-logic). */
export function previousMonth(now: Date = new Date()): string {
  const d = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/** Hours with one decimal ("—" for unknown). */
export function hoursOf(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined) return '—';
  const r = Math.round((seconds / 3600) * 10) / 10;
  return Number.isInteger(r) ? String(r) : r.toFixed(1);
}

/** Days kept with one decimal, without a trailing ".0" ("—" for unknown). */
export function daysOf(days: number | null | undefined): string {
  if (days === null || days === undefined) return '—';
  const r = Math.round(days * 10) / 10;
  return Number.isInteger(r) ? String(r) : r.toFixed(1);
}

/** Whole minutes of a duration in seconds. */
export function minutesOf(seconds: number | null | undefined): number {
  return Math.max(0, Math.round((seconds ?? 0) / 60));
}

/** The words of a camera's state (a key of i18n/recording-proof): a gap, a day without any recording, below the target, both, a recorder
 * that is still filling (PROOF-FIX-2641: new, with room on its disk - no alert, and not "fine"), a night that was only partly checked
 * (gaps within the day were not looked for - never "fine" either), unknown. */
type StateWord = 'stateOk' | 'stateFilling' | 'stateWeaker' | 'stateGap' | 'stateNothing' | 'stateBelow' | 'stateGapBelow' | 'stateUnknown' | 'stateExcluded' | 'stateOff' | 'stateNotYet';
export function stateWord(c: ProofCamera): StateWord {
  if (c.state === 'off') return 'stateOff';
  if (c.state === 'excluded') return 'stateExcluded';
  if (!c.day) return 'stateNotYet';
  const gap = c.gap_state === 'gap';
  const below = c.retention_state === 'below';
  if (gap && below) return 'stateGapBelow';
  if (gap) return (c.recorded_s ?? 0) === 0 ? 'stateNothing' : 'stateGap';
  if (below) return 'stateBelow';
  if (c.state === 'filling') return 'stateFilling';
  if (c.state === 'weaker') return 'stateWeaker';
  return c.state === 'ok' ? 'stateOk' : 'stateUnknown';
}

/** Why a camera's night is unknown (a key of i18n/recording-proof), or null when it is not. Never a raw code on the screen. */
type ReasonWord = 'partial' | 'rBusy' | 'rNoAnswer' | 'rNotConnected' | 'rNotSupported' | 'rOther';
export function reasonWord(c: ProofCamera): ReasonWord | null {
  if (c.state === 'off' || c.state === 'excluded' || !c.day) return null;
  if (c.gap_state !== 'unknown' && c.retention_state !== 'unknown') return null;
  const e = c.error ?? '';
  if (e === 'nvr_busy') return 'rBusy';
  if (['source_timeout', 'deadline_exceeded', 'source_unavailable', 'source_error'].includes(e)) return 'rNoAnswer';
  if (e === 'recorder_unavailable') return 'rNotConnected';
  if (e === 'vendor_not_supported') return 'rNotSupported';
  return e ? 'rOther' : c.coverage === 'partial' ? 'partial' : null;
}

/** The badge tone of a state (components/sw-badge kinds): fine green, a problem orange (a warning, never red), unknown dashed, a recorder
 * still filling and a partly checked night neutral. */
export function stateTone(c: ProofCamera): 'recorded' | 'stale' | 'unknown' | 'neutral' {
  if (c.state === 'ok') return 'recorded';
  if (c.state === 'warn') return 'stale';
  if (c.state === 'unknown') return c.day ? 'unknown' : 'neutral';
  return 'neutral';
}

/** The order a camera list is shown in: a problem first, then unknown, still filling, partly checked, fine, excluded and off last; by name
 * within each. */
const ORDER: Record<string, number> = { warn: 0, unknown: 1, filling: 2, weaker: 3, ok: 4, excluded: 5, off: 6 };
export function sortCameras(cams: readonly ProofCamera[]): ProofCamera[] {
  return [...cams].sort((a, b) => (ORDER[a.state] ?? 9) - (ORDER[b.state] ?? 9) || a.name.localeCompare(b.name, 'he'));
}
