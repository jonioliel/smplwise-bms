/**
 * EVIDENCE-LINK-2680: the pure rules of the sender's card (no DOM, no network) - unit-tested in tests/unit-evidence-links-2680.spec.ts.
 * What may go into a package, what is ticked at the start, the order and the words of the links, the access code's grouping.
 */
import type { StateKind } from '../components/sw-badge';
import type { CaseItem } from '../api/cases';
import type { EvidenceLink, EvidenceLinkEvent, EvidenceMissing } from '../api/evidence-links';
import { el, type ElKey } from '../i18n/evidence-links';

/** An item can go into a package when it is a note or has a preserved copy (the server refuses anything else, never leaves it out). */
export function pickable(it: Pick<CaseItem, 'kind' | 'preservation'>): boolean {
  return it.kind === 'note' || it.preservation === 'preserved';
}

/** Ticked at the start: preserved clips, pictures and events. Notes never (they are often internal). */
export function preselected(it: Pick<CaseItem, 'kind' | 'preservation'>): boolean {
  return it.kind !== 'note' && it.preservation === 'preserved';
}

/** A clip or an event whose recording can still be copied (the "preserve a copy" offer). */
export function canPreserve(it: Pick<CaseItem, 'kind' | 'preservation' | 'imported'>): boolean {
  return it.kind !== 'note' && !it.imported && (it.preservation === 'nvr_only' || it.preservation === 'unknown');
}

export type LinkState = EvidenceLink['state'];
const LIVE: ReadonlySet<LinkState> = new Set(['waiting', 'opened', 'blocked']);

/** A link that can still be opened (a new code and a withdrawal make sense). */
export const isLive = (l: Pick<EvidenceLink, 'state'>): boolean => LIVE.has(l.state);

export const STATE_KIND: Record<LinkState, StateKind> = { waiting: 'partial', opened: 'recorded', blocked: 'error', ended: 'neutral', expired: 'neutral' };
const STATE_KEY: Record<LinkState, ElKey> = { waiting: 'stWaiting', opened: 'stOpened', blocked: 'stBlocked', ended: 'stEnded', expired: 'stExpired' };
export const stateText = (s: LinkState): string => el(STATE_KEY[s]);

/** Live links first, then the ended ones; newest first inside each (the server sends newest first). */
export function ordered<T extends Pick<EvidenceLink, 'state' | 'created_at'>>(links: readonly T[]): T[] {
  return links
    .map((l, i) => ({ l, i }))
    .sort((a, b) => Number(isLive(b.l)) - Number(isLive(a.l)) || b.l.created_at.localeCompare(a.l.created_at) || a.i - b.i)
    .map((x) => x.l);
}

const WHY: Record<NonNullable<EvidenceLink['ended_reason']>, ElKey> = {
  manual: 'whyManual', expired: 'whyExpired', case_deleted: 'whyCase', user_inactive: 'whyUser', rights_changed: 'whyRights', module_key: 'whyKey', switched_off: 'whyOff',
};
export const endedText = (r: EvidenceLink['ended_reason']): string => (r ? el(WHY[r]) : '');

const MISSING: Record<EvidenceMissing, ElKey> = { module: 'mModule', option: 'mOption', listener: 'mListener', address: 'mAddress', key: 'mKey' };
/** The first thing an installer fixes, in words; '' when nothing is missing. */
export const missingText = (m: readonly EvidenceMissing[]): string => (m.length ? el(MISSING[m[0]] ?? 'mListener') : '');
export const missingWords = (m: readonly EvidenceMissing[]): string[] => m.map((x) => el(MISSING[x] ?? 'mListener'));

const EVENT: Record<EvidenceLinkEvent['kind'], ElKey> = {
  created: 'eCreated', code_issued: 'eCodeIssued', opened: 'eOpened', code_wrong: 'eCodeWrong', code_blocked: 'eCodeBlocked', unlocked: 'eUnlocked',
  refused: 'eRefused', download: 'eDownload', sent: 'eSent', match_reported: 'eMatchReported', mismatch_reported: 'eMismatchReported', left: 'eLeft', ended: 'eEnded',
};
/** One line of a link's log in words: what happened (+ the count of a wrong code, the reason it closed). */
export function eventText(e: Pick<EvidenceLinkEvent, 'kind' | 'detail'>): string {
  const base = el(EVENT[e.kind] ?? 'eOpened', { n: e.kind === 'code_wrong' ? String(e.detail ?? '') : '' });
  if (e.kind === 'ended' && e.detail) {
    const why = endedText(e.detail as EvidenceLink['ended_reason']);
    return why ? `${base} · ${why}` : base;
  }
  return base;
}

/** The device of a log row or of the open device: the server sends a browser and system in words, or `other` for anything else. */
export const deviceText = (d: string | null | undefined): string => (d === 'other' ? el('deviceOther') : d ?? '');

/** "12345678" -> "1234 5678" (read aloud in two halves); anything else is returned as it is. */
export function groupCode(code: string): string {
  return /^\d{8}$/.test(code) ? `${code.slice(0, 4)} ${code.slice(4)}` : code;
}

/** The first 12 characters of a SHA-256 for a line of text (the full value is in the title / copied). */
export const shortSha = (h: string | null | undefined): string => (h ? `${h.slice(0, 12)}…` : '—');

/** One page of a list: `size` items of page `page` (1-based, clamped), and how many pages there are. */
export function pageOf<T>(all: readonly T[], page: number, size: number): { rows: T[]; page: number; pages: number } {
  const pages = Math.max(1, Math.ceil(all.length / size));
  const p = Math.min(Math.max(1, Math.floor(page) || 1), pages);
  return { rows: all.slice((p - 1) * size, p * size), page: p, pages };
}

/** The new-link form is complete: a label, a title, at least one item, downloads in range. */
export function formReady(f: { recipient: string; title: string; items: readonly string[]; downloads: number }, range: { min: number; max: number }): boolean {
  return f.recipient.trim().length > 0 && f.title.trim().length > 0 && f.items.length > 0
    && Number.isInteger(f.downloads) && f.downloads >= range.min && f.downloads <= range.max;
}
