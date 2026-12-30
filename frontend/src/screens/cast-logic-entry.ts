/**
 * ENTRY-SLIM-2860: the part of screens/cast-logic.ts that the first screen needs, in the entry chunk. The rest of that module stays out of it
 * (scripts/lazy-tags-check.mjs, NOT_IN_ENTRY): a module of the entry chunk imports from here, every other one from ./cast-logic.
 */
import { t } from '../i18n/he';
import type { CastSession } from '../api/cast';

// ---------------------------------------------------------------------------------------------- time

function msLeft(s: Pick<CastSession, 'expires_at'>, nowMs: number): number | null {
  if (!s.expires_at) return null;
  const e = Date.parse(s.expires_at);
  return Number.isNaN(e) ? null : Math.max(0, e - nowMs);
}

/** `4:32` under an hour, `1:05:00` above; `קבוע` for a permanent cast. */
export function leftText(s: Pick<CastSession, 'expires_at' | 'permanent'>, nowMs: number): string {
  if (s.permanent || !s.expires_at) return t('cast.pillPermanent');
  const ms = msLeft(s, nowMs);
  if (ms === null) return '';
  const sec = Math.ceil(ms / 1000);
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const ss = sec % 60;
  const two = (n: number) => String(n).padStart(2, '0');
  return h ? `${h}:${two(m)}:${two(ss)}` : `${m}:${two(ss)}`;
}

/** Under five minutes the countdown is drawn as a warning. */
export function isLow(s: Pick<CastSession, 'expires_at' | 'permanent'>, nowMs: number): boolean {
  const ms = s.permanent ? null : msLeft(s, nowMs);
  return ms !== null && ms <= 5 * 60_000;
}

// ---------------------------------------------------------------------------------------------- sessions / pill

export const isOpen = (s: CastSession) => s.state !== 'stopped';

/** The open sessions, mine first, then the soonest to end (a permanent one last). */
export function openSessions(list: CastSession[]): CastSession[] {
  return list.filter(isOpen).sort((a, b) => {
    if (a.mine !== b.mine) return a.mine ? -1 : 1;
    const ea = a.expires_at ? Date.parse(a.expires_at) : Infinity;
    const eb = b.expires_at ? Date.parse(b.expires_at) : Infinity;
    return ea - eb;
  });
}

export function canExtend(s: CastSession): boolean {
  return isOpen(s) && !s.permanent && s.kind !== 'test' && s.can.extend && s.extensions_left > 0;
}

/** The "extend" control stays visible (but disabled) while the right exists and the limit is reached - the user learns why. */
export function extendLimitReached(s: CastSession): boolean {
  return isOpen(s) && !s.permanent && s.kind !== 'test' && s.can.extend && s.extensions_left <= 0;
}

/** "Also switch the screen off" is offered only when the screen was off before the cast and the installation rule is on. */
export const powerOffOffered = (s: CastSession) => !!s.power_off_after;

/** The pill's summary: one session says the screen and the time; several say how many. */
export function pillLabel(open: CastSession[], nowMs: number): string {
  if (!open.length) return '';
  if (open.length === 1) return `${t('cast.pillLabel')} · ${open[0].screen_name} · ${leftText(open[0], nowMs)}`;
  return `${t('cast.pillLabel')} ${open.length}`;
}
