/**
 * TENANTS-PRIVACY-ON-BEHALF: the pure logic of "a request on behalf of a resident" in the privacy tab (design
 * docs/changes/TENANTS-PRIVACY-ON-BEHALF.md). A manager records a resident's request for a copy or for erasure when the resident has no
 * access to the app or asked for help; the server keeps the rules (tenants.manage on the card's building, one open request per card and
 * kind, another manager carries it out). Node only: no element, no text - the screen (privacy-behalf.ts) words these answers.
 */
import type { CardSearchBody } from './residents-logic';

export type BehalfKind = 'copy' | 'erase';
/** How the request reached the management (review M2: the server's closed list, kept in the log with the manager's word). */
export type BehalfChannel = 'in_person' | 'phone' | 'written';
export const BEHALF_CHANNELS: readonly BehalfChannel[] = ['in_person', 'phone', 'written'];

/** The most residents one search shows: the dialog never scrolls, so a longer list asks for a narrower search. */
export const BEHALF_RESULTS = 5;
/** The search text's limit (the residents' search keeps the same one). */
const BEHALF_Q_MAX = 80;

interface BuildingLike { id: string; name: string; can_manage: boolean }

/** The buildings where this user may record a request (`tenants.manage` there), in the summary's order. */
export function behalfBuildings<B extends BuildingLike>(buildings: readonly B[] | null | undefined): B[] {
  return (buildings ?? []).filter((b) => b.can_manage);
}

/** The search body of the picker: the current residents of the building matching the text (a name, an apartment, or - for a viewer
 * who may see numbers - a phone number), one short page. A body, never an address: the text may be a name or a number. */
export function behalfSearchBody(q: string, scope: BehalfScope = 'current'): CardSearchBody {
  const text = q.trim().slice(0, BEHALF_Q_MAX);
  return { ...(text ? { q: text } : {}), ...(scope === 'former' ? { status: 'former' } : {}), offset: 0, limit: BEHALF_RESULTS };
}

/** TENANTS-FORMER-RESIDENT-UI-2730: whom the picker lists - the current residents, or those who left (the residents search's `former`
 * status: removed cards, purged ones included; only the management sees them, and the picker is only offered to managers). */
export type BehalfScope = 'current' | 'former';

interface RowLike { removed: boolean; name: string }
/** A resident who left: the card was removed. (A card whose "lives until" passed is still live: the usual rules - the wait and the notice - apply.) */
export const behalfIsFormer = (r: RowLike): boolean => r.removed;
/** The card was purged: its name is gone (the row's name is empty) and nothing is left to copy - only an erasure of what is left. */
export const behalfIsPurged = (r: RowLike): boolean => r.removed && r.name === '';

/** The search found more than the dialog shows: the screen asks for a narrower search instead of a scrolling list. */
export const behalfMore = (total: number, shown: number): boolean => total > shown;

export interface BehalfDraft {
  buildingId: string;
  cardId: string;
  kind: BehalfKind | '';
  /** How it came - chosen by the manager, never assumed. */
  channel: BehalfChannel | '';
  /** The manager confirms the resident asked for this themself. */
  confirmed: boolean;
  busy: boolean;
  /** The picked card was purged (TENANTS-FORMER-RESIDENT-UI-2730): a copy has nothing to copy. */
  purged?: boolean;
}

/** What is still missing before the request can be recorded, in the order the dialog asks for it ('' = ready). */
export function behalfMissing(d: BehalfDraft): '' | 'building' | 'resident' | 'kind' | 'channel' | 'confirm' | 'busy' {
  if (d.busy) return 'busy';
  if (!d.buildingId) return 'building';
  if (!d.cardId) return 'resident';
  if (!d.kind || (d.purged && d.kind === 'copy')) return 'kind';
  if (!d.channel) return 'channel';
  if (!d.confirmed) return 'confirm';
  return '';
}

export interface BehalfBody { card_id: string; kind: BehalfKind; attested: true; channel: BehalfChannel }

/** The record's body - only once nothing is missing: `attested` is the manager's ticked word, never sent without it (review M2). */
export function behalfBody(d: BehalfDraft): BehalfBody | null {
  if (behalfMissing(d) !== '' || !d.kind || !d.channel) return null;
  return { card_id: d.cardId, kind: d.kind, attested: true, channel: d.channel };
}

/** The record's answer in the screen's words: a new request, or the open one of that kind (asked in the app, or recorded earlier). */
export function behalfOutcome(answer: { existing: boolean; request: { via: 'app' | 'management' } }): 'recorded' | 'open_app' | 'open_management' {
  if (!answer.existing) return 'recorded';
  return answer.request.via === 'app' ? 'open_app' : 'open_management';
}

/** Who a request came from, for its row: the app, or a manager on the resident's behalf (by name; '' when the user is gone). */
export function behalfSource(r: { via: 'app' | 'management'; asked_by_name: string }): { by: 'app' } | { by: 'management'; name: string } {
  return r.via === 'app' ? { by: 'app' } : { by: 'management', name: r.asked_by_name.trim() };
}
