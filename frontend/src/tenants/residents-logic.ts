/**
 * TENANTS-RESIDENTS-2690: the pure rules of the residents screen (קשרי דיירים › דיירים; design docs/changes/CR-TENANTS-2690.md sections
 * 7.3, 8.1, 12, 13 "Cards"). No DOM and no fetch: the screen (tenants-residents.ts), the card panel and the editor read these, and
 * tests/unit-tenants-residents-2690.spec.ts pins them.
 *
 *  - the tree: building -> floors from the roof down -> the units of the open floor, each with its contact-channel dot; paged like any
 *    long list of a control screen (the building row stays on every page; the page that holds the selection is the one shown);
 *  - the list's filters as the query of GET /tenants/buildings/{id}/cards;
 *  - the card form: what a new card sends, what an edit changes (only the changed fields, with the row's revision), the field checks
 *    the server makes anyway (shown before the round trip), the per-apartment limit X as "2 of 4", the warning that a new number ends
 *    the card's paired phones;
 *  - a refusal of the card routes as a field and a text key;
 *  - the status of a card from its dates (the server's own rule for the list, services/tenants/residents.py status_of).
 * A list never holds a full number: the masked one (`••••••67`) or nothing; the number is shown only after the logged reveal.
 */
import type { PlaceRow } from '../screens/wiskey-stations-logic';
import type { TenantCardApp, TenantResidentRow, TenantsResidentsCounts, TenantsResidentsOverview, TenantsResidentsUnit } from '../api/generated/wire-tenants-residents';
import type { TenantCardDetail, TenantFloor, TenantsStructure, TenantUnit } from '../api/generated/wire-tenants';
import type { TenantJoinCode } from '../api/generated/wire-tenants-gate';

export type Reach = TenantsResidentsUnit['reach'];
export type Role = TenantResidentRow['role'];
/** A consent answer (the card field is null for a caller who does not manage the building). */
export type Consent = NonNullable<TenantResidentRow['wa_consent']>;
export type Status = TenantResidentRow['status'];
export type Channel = TenantResidentRow['channel'];

export const ROLES: readonly Role[] = ['owner', 'tenant', 'committee', 'committee_chair', 'committee_treasurer', 'business', 'other'];
export const COMMITTEE_ROLES: ReadonlySet<Role> = new Set(['committee', 'committee_chair', 'committee_treasurer']);
export const CONSENTS: readonly Consent[] = ['unknown', 'yes', 'no'];
export const NAME_MAX = 80;
export const NOTE_MAX = 1000;
const Q_MAX = 80;
/** How long a revealed number stays on the screen before it is masked again (a new "show" is a new log row). */
export const REVEAL_MS = 20_000;

/**
 * A paired phone of a card, as the gate row's operator route answers it (GET /tenants/cards/{id}/devices; CR section 8.1
 * `TenantDevice`): never a credential, a key or an address. RELEASE-2690-TRAIN: the gate's generated answer (wire-tenants-gate
 * `TenantDevice`) is read by residents-api.ts and fits this shape; `update_available` (CR 8.1) is not in the gate's model yet.
 */
export interface TenantDevice {
  id: string;
  kind: 'android' | 'browser';
  /** In words ("Android · Chrome"); anything unknown is "other". */
  label: string;
  paired_at: string;
  last_seen_at: string | null;
  app_version: string | null;
  update_available: boolean;
  state: 'active' | 'pending_approval' | 'revoked' | 'signed_out' | 'expired';
}

/**
 * TENANTS-CARD-DEVICE-BUTTONS-2730: the number's pairing state as GET /tenants/cards/{id}/devices answers it (`TenantPairingState`):
 * paused after three dead attempts within a day (`paused_until`, UTC ISO), with the attempts counted today.
 */
export interface TenantPairing {
  paused: boolean;
  paused_until: string | null;
  attempts_today: number;
  last_attempt_at: string | null;
  /** GATE-JOIN-CODE-EXHAUSTED-HINT-2750: why the number's live join code no longer lets an attempt in (the system administrator's) */
  join_code?: 'spent' | null;
}

export const NO_PAIRING: TenantPairing = { paused: false, paused_until: null, attempts_today: 0, last_attempt_at: null, join_code: null };

/** The phones of a card and its number's pairing state (the one read behind the card's device rows). */
export interface DeviceView {
  devices: TenantDevice[];
  pairing: TenantPairing;
}

// ------------------------------------------------------------------------------------------------ the building picture and the tree

/** The tree's dot of a unit's reach: app = live, WhatsApp only = ok, no channel = off, no current resident = none. */
const REACH_DOT: Record<Reach, PlaceRow['dot']> = { app: 'live', wa: 'ok', none: 'off', empty: null };

/** The floors from the roof down (the picture and the tree read like the building). */
export function floorsTopDown(s: Pick<TenantsStructure, 'floors'> | null): TenantFloor[] {
  return [...(s?.floors ?? [])].sort((a, b) => b.level - a.level);
}

/** The floor that holds a unit ('' when none does). */
export function floorOfUnit(s: Pick<TenantsStructure, 'floors'> | null, unitId: string): string {
  return s?.floors.find((f) => f.units.some((u) => u.id === unitId))?.id ?? '';
}

export function unitById(s: Pick<TenantsStructure, 'floors'> | null, unitId: string): TenantUnit | null {
  for (const f of s?.floors ?? []) for (const u of f.units) if (u.id === unitId) return u;
  return null;
}

export interface TreeInput {
  buildingId: string;
  buildingName: string;
  structure: Pick<TenantsStructure, 'floors'> | null;
  reach: ReadonlyMap<string, Pick<TenantsResidentsUnit, 'reach' | 'cards'>>;
  /** The people of each floor and of the building, each person once however many units he holds (the units' counts are not added up). */
  people: { floors: ReadonlyMap<string, number>; building: number };
  openFloor: string;
  selectedUnit: string;
  /** Rows per page under the building row (0 or less = everything on one page, the long lists' `scroll`). */
  perPage: number;
  page: number;
  unitName: (u: TenantUnit, residents: number) => string;
  floorName: (f: TenantFloor) => string;
}

interface TreePage {
  rows: PlaceRow[];
  page: number;
  pages: number;
}

/** The tree rows: the building, then every floor from the roof down, the open floor's units under it. Ids: `b:`, `f:`, `u:`. */
export function treeRows(t: TreeInput): TreePage {
  const body: PlaceRow[] = [];
  for (const f of floorsTopDown(t.structure)) {
    const open = f.id === t.openFloor;
    body.push({ id: `f:${f.id}`, kind: 'floor', name: t.floorName(f), depth: 0, count: t.people.floors.get(f.id) ?? 0, dot: null, open });
    if (!open) continue;
    for (const u of f.units) {
      const r = t.reach.get(u.id);
      body.push({ id: `u:${u.id}`, kind: 'area', name: t.unitName(u, r?.cards ?? 0), depth: 1, count: r?.cards ?? 0, dot: REACH_DOT[r?.reach ?? 'empty'] });
    }
  }
  const head: PlaceRow = { id: `b:${t.buildingId}`, kind: 'all', name: t.buildingName, depth: 0, count: t.people.building, dot: null };
  const per = t.perPage > 0 ? t.perPage : Math.max(1, body.length);
  const pages = Math.max(1, Math.ceil(body.length / per));
  const page = Math.min(Math.max(1, Math.floor(t.page) || 1), pages);
  return { rows: [head, ...body.slice((page - 1) * per, page * per)], page, pages };
}

/** The tree's room, measured on the screen: the height inside its panel, what stands above the first row and under the last (the
 * tree's own heading and padding), one row with the gap under it, that gap, and the pager's row with the gap above it. */
interface TreeRoom {
  room: number;
  chrome: number;
  step: number;
  gap: number;
  pager: number;
}

/** How many rows under the building's own row one page of the tree takes in its measured room (a control screen never scrolls, so a
 * page is what the panel holds): 0 when the building row and all `bodyRows` fit without a pager (one page), else at least 1. Nothing
 * measured (`step` 0) is 0 as well - the caller keeps its default until it can measure. */
export function treePerPage(m: TreeRoom, bodyRows: number): number {
  if (m.step <= 0) return 0;
  const fit = (h: number) => Math.floor((h - m.chrome + m.gap) / m.step);
  if (fit(m.room) >= bodyRows + 1) return 0;
  return Math.max(1, fit(m.room - m.pager) - 1);
}

/** The page of the tree that shows the selection: the selected unit's row, else its open floor's row (1 when neither is there). */
export function treePageOf(t: Omit<TreeInput, 'page'>): number {
  const all = treeRows({ ...t, perPage: 0, page: 1 }).rows.slice(1);
  const unitAt = all.findIndex((r) => r.id === `u:${t.selectedUnit}`);
  const at = unitAt >= 0 ? unitAt : all.findIndex((r) => r.id === `f:${t.openFloor}`);
  const per = t.perPage > 0 ? t.perPage : Math.max(1, all.length);
  return at < 0 ? 1 : Math.floor(at / per) + 1;
}

/** The units of the picture by id, with the reach of the overview (a unit the overview does not know yet is empty). */
export function reachMap(units: readonly TenantsResidentsUnit[] | undefined): Map<string, TenantsResidentsUnit> {
  return new Map((units ?? []).map((u) => [u.id, u]));
}

/** The people of the tree's floors and of the building, as the server counts them. */
export function peopleOf(o: Pick<TenantsResidentsOverview, 'floors' | 'counts'> | null | undefined): TreeInput['people'] {
  return { floors: new Map((o?.floors ?? []).map((f) => [f.id, f.cards])), building: o?.counts.cards ?? 0 };
}

// ------------------------------------------------------------------------------------------------ the counts

export interface Kpis {
  units: number;
  cards: number;
  /** Percent of the current residents (whole numbers; 0 without residents). */
  appPct: number;
  waPct: number;
  none: number;
  former: number;
}

export function kpisOf(c: TenantsResidentsCounts | null | undefined): Kpis {
  if (!c) return { units: 0, cards: 0, appPct: 0, waPct: 0, none: 0, former: 0 };
  const pct = (n: number) => (c.cards > 0 ? Math.round((n / c.cards) * 100) : 0);
  return { units: c.units, cards: c.cards, appPct: pct(c.app), waPct: pct(c.wa), none: c.none, former: c.former };
}

// ------------------------------------------------------------------------------------------------ the list's filters

export interface Filters {
  q: string;
  role: Role | 'committee_any' | '';
  channel: Channel | '';
  consent: Consent | '';
  status: 'current' | 'former' | 'all';
  floorId: string;
  unitId: string;
}

export const NO_FILTERS: Filters = { q: '', role: '', channel: '', consent: '', status: 'current', floorId: '', unitId: '' };

/** A search or a filter is on (the middle column shows the list instead of the picture). */
export function filtersActive(f: Filters): boolean {
  return !!(f.q.trim() || f.role || f.channel || f.consent || f.status !== 'current' || f.floorId || f.unitId);
}

/** How many filters are on besides the search text (the badge of the filters key). */
export function filterCount(f: Filters): number {
  return [f.role, f.channel, f.consent, f.status !== 'current' ? f.status : '', f.floorId, f.unitId].filter(Boolean).length;
}

/** The body of POST /tenants/buildings/{id}/cards/search. */
export interface CardSearchBody {
  q?: string;
  role?: string;
  channel?: string;
  consent?: string;
  status?: string;
  floor_id?: string;
  unit_id?: string;
  offset: number;
  limit: number;
}

/** The search body of one page (the default status is left out). A body, never a query string: the search text may be a phone number
 *  or a name, and an address is kept by access logs and proxies. */
export function filterBody(f: Filters, page: number, perPage: number): CardSearchBody {
  const per = Math.min(100, Math.max(1, Math.floor(perPage) || 1));
  const out: CardSearchBody = { offset: (Math.max(1, Math.floor(page) || 1) - 1) * per, limit: per };
  const q = f.q.trim().slice(0, Q_MAX);
  if (q) out.q = q;
  if (f.role) out.role = f.role;
  if (f.channel) out.channel = f.channel;
  if (f.consent) out.consent = f.consent;
  if (f.status !== 'current') out.status = f.status;
  if (f.floorId) out.floor_id = f.floorId;
  if (f.unitId) out.unit_id = f.unitId;
  return out;
}

export function pageCountOf(total: number, perPage: number): number {
  return Math.max(1, Math.ceil(Math.max(0, total) / Math.max(1, perPage)));
}

// ------------------------------------------------------------------------------------------------ a card: status, phone, app

/** Today as `YYYY-MM-DD` in the page's zone (the installation's zone in the app). */
export function isoToday(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** The server's rule (services/tenants/residents.py status_of) for a live card from its dates. */
export function statusOf(c: { lives_from: string | null; lives_until: string | null; removed?: boolean }, today: string): Status {
  if (c.removed) return 'former';
  if (c.lives_until && c.lives_until < today) return 'former';
  if (c.lives_from && c.lives_from > today) return 'incoming';
  if (c.lives_until) return 'leaving';
  return 'current';
}

/** What the phone cell shows: the masked number, nothing (no number), or "hidden" (the caller may not see numbers here). */
type PhoneCell = { kind: 'masked'; text: string } | { kind: 'none' } | { kind: 'hidden' };

export function phoneCell(card: { phone_masked: string | null }, seesPhones: boolean): PhoneCell {
  if (!seesPhones) return { kind: 'hidden' };
  if (!card.phone_masked) return { kind: 'none' };
  return { kind: 'masked', text: card.phone_masked };
}

/** The app row of a card: never sent / sent (when) / paired phones (how many). */
export function appState(app: TenantCardApp): { kind: 'none' } | { kind: 'link_sent'; at: string | null } | { kind: 'paired'; devices: number } {
  if (app.state === 'paired' || app.devices > 0) return { kind: 'paired', devices: Math.max(1, app.devices) };
  if (app.state === 'link_sent') return { kind: 'link_sent', at: app.link_sent_at };
  return { kind: 'none' };
}

/** The live devices of a card, newest first (a revoked or ended one is not listed). */
export function liveDevices(list: readonly TenantDevice[]): TenantDevice[] {
  return list.filter((d) => d.state === 'active' || d.state === 'pending_approval').sort((a, b) => (a.paired_at < b.paired_at ? 1 : a.paired_at > b.paired_at ? -1 : 0));
}

/**
 * TENANTS-CARD-DEVICE-BUTTONS-2730: which of the two management keys the card shows. Both belong to the management only (the server
 * asks `tenants.manage` on the building for each - the screen's `can_manage`): "approve phone" for each phone that waits for approval,
 * "lift the pause" when the number is paused. Nothing else ever shows a key.
 */
export function deviceKeys(devices: readonly TenantDevice[] | null, pairing: TenantPairing | null, canManage: boolean): { approve: string[]; resume: boolean } {
  if (!canManage) return { approve: [], resume: false };
  return {
    approve: (devices ?? []).filter((d) => d.state === 'pending_approval').map((d) => d.id),
    resume: !!pairing?.paused,
  };
}

/** The time of day (local) of an instant, `HH:MM` ('' for none or a bad value). */
export function instantTime(iso: string | null | undefined): string {
  const t = iso ? Date.parse(iso) : NaN;
  if (!Number.isFinite(t)) return '';
  const d = new Date(t);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

// ------------------------------------------------------------------------------------------------ the card form

export interface CardForm {
  name: string;
  role: Role;
  /** A NEW number ('' = keep the stored one; the stored number is never in the form). */
  phone: string;
  /** Remove the stored number. */
  clearPhone: boolean;
  lang: 'he' | 'en';
  wa_consent: Consent;
  lives_from: string;
  lives_until: string;
  note: string;
}

export function formOf(card?: Pick<TenantCardDetail, 'name' | 'role' | 'lang' | 'wa_consent' | 'lives_from' | 'lives_until' | 'note'> | null): CardForm {
  return {
    name: card?.name ?? '', role: card?.role ?? 'tenant', phone: '', clearPhone: false, lang: card?.lang ?? 'he', wa_consent: card?.wa_consent ?? 'unknown',
    lives_from: card?.lives_from ?? '', lives_until: card?.lives_until ?? '', note: card?.note ?? '',
  };
}

const PHONE_SEP = /[\s\-.()‎‏]/g;

/** The digits a person typed are a plausible number (8-15 digits, a leading + or 00 allowed) - the server normalises and decides. */
export function phoneLooksValid(raw: string): boolean {
  const s = raw.replace(PHONE_SEP, '');
  return /^(\+|00)?\d{8,15}$/.test(s);
}

export type FieldError = 'required' | 'too_long' | 'format' | 'before_from';

/** The checks the server makes as well, shown before the round trip. */
export function validateForm(f: CardForm): Partial<Record<'name' | 'phone' | 'lives_until' | 'note', FieldError>> {
  const out: Partial<Record<'name' | 'phone' | 'lives_until' | 'note', FieldError>> = {};
  const name = f.name.trim();
  if (!name) out.name = 'required';
  else if (name.length > NAME_MAX) out.name = 'too_long';
  if (!f.clearPhone && f.phone.trim() && !phoneLooksValid(f.phone)) out.phone = 'format';
  if (f.lives_from && f.lives_until && f.lives_until < f.lives_from) out.lives_until = 'before_from';
  if (f.note.length > NOTE_MAX) out.note = 'too_long';
  return out;
}

/** POST /tenants/cards. */
export function createBody(unitId: string, f: CardForm, withNote: boolean): Record<string, unknown> {
  const out: Record<string, unknown> = { unit_id: unitId, name: f.name.trim(), role: f.role, lang: f.lang, wa_consent: f.wa_consent };
  if (f.phone.trim()) out.phone = f.phone.trim();
  if (f.lives_from) out.lives_from = f.lives_from;
  if (f.lives_until) out.lives_until = f.lives_until;
  if (withNote && f.note.trim()) out.note = f.note;
  return out;
}

/** The new number of an edit: a typed one, '' to remove it, or null when the number stays. */
export function newPhone(f: CardForm): string | null {
  if (f.clearPhone) return '';
  return f.phone.trim() ? f.phone.trim() : null;
}

/** PATCH /tenants/cards/{id}: the changed fields with the card's revision; null when nothing changed. */
export function patchBody(card: Pick<TenantCardDetail, 'revision' | 'name' | 'role' | 'lang' | 'wa_consent' | 'lives_from' | 'lives_until' | 'note' | 'phone_masked'>, f: CardForm): Record<string, unknown> | null {
  const out: Record<string, unknown> = {};
  if (f.name.trim() !== card.name) out.name = f.name.trim();
  if (f.role !== card.role) out.role = f.role;
  if (f.lang !== card.lang) out.lang = f.lang;
  const phone = newPhone(f);
  if (phone !== null) out.phone = phone;
  // a new number resets the consent on the server; a consent picked in the same edit is sent with it (the server applies it last)
  if (f.wa_consent !== card.wa_consent || (phone !== null && f.wa_consent !== 'unknown')) out.wa_consent = f.wa_consent;
  if ((f.lives_from || null) !== card.lives_from) out.lives_from = f.lives_from || null;
  if ((f.lives_until || null) !== card.lives_until) out.lives_until = f.lives_until || null;
  // the note reaches only a caller who may manage the card (absent otherwise: never sent)
  if (typeof card.note === 'string' && f.note !== card.note) out.note = f.note;
  if (!Object.keys(out).length) return null;
  return { revision: card.revision, ...out };
}

/** "2 of 4": the distinct numbers of the apartment and the limit X; `full` when this save would pass it. */
export function phoneUsage(unitPhones: number, limit: number, addsNumber: boolean): { used: number; limit: number; full: boolean } {
  const used = Math.max(0, unitPhones);
  return { used, limit, full: addsNumber && used + 1 > limit };
}

/** The save adds a number to the apartment: a new card with a number, or a card without one that gets one. */
export function addsNumber(creating: boolean, hadPhone: boolean, f: CardForm): boolean {
  if (creating) return !!f.phone.trim();
  return !hadPhone && !!newPhone(f);
}

/** An edit that changes or removes the stored number: the server ends the card's paired phones and clears its consent. */
export function phoneChangeWarning(creating: boolean, f: CardForm): boolean {
  return !creating && newPhone(f) !== null;
}

/** TENANTS-PRIVACY-PHONE-SWAP-2730: an edit that writes a NEW number on an existing card opens its 7-day watch over privacy requests
 * (a removed number opens none) - the form says so beside the number. */
export function opensNumberWatch(creating: boolean, f: CardForm): boolean {
  return !creating && !!newPhone(f);
}

/** TENANTS-PRIVACY-PHONE-SWAP-2730: what the card shows of its watch week - none; confirmed as the same resident; the caller changed
 * the number (another manager confirms); it was taken back and only whoever keeps the bills confirms it again; the caller may confirm; or
 * only the date (no `tenants.manage`). */
export function numberWatchState(w: TenantCardDetail['number_watch'], canManage: boolean): 'none' | 'same' | 'mine' | 'closed' | 'confirm' | 'view' {
  if (!w) return 'none';
  if (w.same_person_at) return 'same';
  if (!canManage) return 'view';
  return w.changed_by_you ? 'mine' : w.closed ? 'closed' : 'confirm';
}

// ------------------------------------------------------------------------------------------------ extra units (TENANTS-MULTI-UNIT)

/** The units a card may take as an extra unit, top floor first: every live unit of its building except its home unit, the units it
 * already holds and a vacant unit (the server holds the same rules; this only keeps the list short). */
export function extraUnitChoices(s: Pick<TenantsStructure, 'floors'> | null, card: Pick<TenantCardDetail, 'unit_id' | 'extra_units'>): { floor: TenantFloor; unit: TenantUnit }[] {
  const held = new Set([card.unit_id, ...(card.extra_units ?? []).map((u) => u.unit_id)]);
  return floorsTopDown(s).flatMap((floor) => floor.units.filter((u) => !held.has(u.id) && u.kind !== 'vacant').map((unit) => ({ floor, unit })));
}

/** The text key of a refused add of an extra unit (the codes of services/tenants/card_units.py and the apartment's number rules). */
export type UnitLinkKey = 'phone_taken' | 'phone_limit' | 'is_home' | 'linked' | 'other_building' | 'vacant' | 'full' | 'card_moved' | 'has_units' | 'other';
export function unitLinkRefusal(code: string): UnitLinkKey {
  const map: Record<string, UnitLinkKey> = {
    tenants_phone_taken: 'phone_taken', tenants_phone_limit: 'phone_limit', tenants_unit_is_home: 'is_home', tenants_unit_linked: 'linked',
    tenants_unit_other_building: 'other_building', tenants_unit_vacant: 'vacant', tenants_units_full: 'full', tenants_card_moved: 'card_moved',
    tenants_card_has_units: 'has_units',
  };
  return map[code] ?? 'other';
}

// ------------------------------------------------------------------------------------------------ refusals

type RefusalKey = 'phone_taken' | 'phone_limit' | 'card_moved' | 'unit_moved' | 'gone' | 'forbidden' | 'invalid' | 'other';

export interface Refusal {
  key: RefusalKey;
  field?: 'name' | 'phone' | 'role' | 'lives_from' | 'lives_until' | 'note' | 'lang' | 'wa_consent' | 'unit_id';
  limit?: number;
}

const FORM_FIELDS = new Set(['name', 'phone', 'role', 'lives_from', 'lives_until', 'note', 'lang', 'wa_consent', 'unit_id']);

/** A refusal of the card routes (status, code, details) as the field it belongs to and the text key of the screen. */
export function refusalOf(status: number, code: string, details: Record<string, unknown> | null | undefined): Refusal {
  const d = details ?? {};
  if (code === 'tenants_phone_taken') return { key: 'phone_taken', field: 'phone' };
  if (code === 'tenants_phone_limit') return { key: 'phone_limit', field: 'phone', limit: typeof d.limit === 'number' ? d.limit : undefined };
  if (code === 'tenants_card_moved') return { key: 'card_moved' };
  if (code === 'tenants_unit_moved') return { key: 'unit_moved' };
  if (status === 404) return { key: 'gone' };
  if (status === 403) return { key: 'forbidden' };
  if (status === 422) {
    const fields = Array.isArray(d.fields) ? d.fields.filter((x): x is string => typeof x === 'string') : [];
    const problems = Array.isArray(d.problems) ? d.problems.map((p) => (p && typeof p === 'object' ? String((p as Record<string, unknown>).field ?? '') : '')) : [];
    const field = [...fields, ...problems].find((x) => FORM_FIELDS.has(x)) as Refusal['field'] | undefined;
    return field ? { key: 'invalid', field } : { key: 'invalid' };
  }
  return { key: 'other' };
}

// ------------------------------------------------------------------------------------------------ dates on the screen

/** A calendar date `YYYY-MM-DD` as `D.M.YYYY` ('' for none or a value that is not a date). */
export function dayText(ymd: string | null | undefined): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd ?? '');
  return m ? `${Number(m[3])}.${Number(m[2])}.${m[1]}` : '';
}

/** The local calendar day of an instant (UTC ISO text) as `D.M.YYYY` ('' for none or a bad value). */
export function instantDay(iso: string | null | undefined): string {
  const t = iso ? Date.parse(iso) : NaN;
  if (!Number.isFinite(t)) return '';
  const d = new Date(t);
  return `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`;
}

/** TENANTS-GATE-PAIR-RESUME-2730: the local day and time of an instant (UTC ISO text) as `D.M HH:MM` ('' for none or a bad value) -
 * the end of a pairing hold, which is never more than a day ahead. */
export function instantDayTime(iso: string | null | undefined): string {
  const t = iso ? Date.parse(iso) : NaN;
  if (!Number.isFinite(t)) return '';
  const d = new Date(t);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${d.getDate()}.${d.getMonth() + 1} ${two(d.getHours())}:${two(d.getMinutes())}`;
}

// ------------------------------------------------------------------------------------------------ the pairing hold (TENANTS-GATE-PAIR-RESUME-2730)

/**
 * Until when new pairings of the card's number are held (the residents' gate's pause after failed attempts, or a per-number cap that
 * lasts) - the card's "paused until" and its "resume pairing" key - or null: nothing held, already over, not a time, or a caller
 * without `tenants.manage` on the building (the server leaves the field out for one; the key's route needs that permission).
 */
export function pairingHeldUntil(card: Pick<TenantCardDetail, 'pairing_blocked_until'>, canManage: boolean, nowMs: number = Date.now()): string | null {
  const until = card.pairing_blocked_until;
  if (!canManage || !until) return null;
  const t = Date.parse(until);
  return Number.isFinite(t) && t > nowMs ? until : null;
}

/**
 * GATE-JOIN-CODE-EDGES: until when the number of a join code just made is held (the join-code answer's `held_until`, the same time as
 * the card's `pairing_blocked_until`) - when the card does not show that hold yet (it was read before the hold began), the screen reads
 * it again so its "paused until" row appears beside the code - or null: nothing held, already over, not a time, or a server that
 * leaves the field out.
 */
export function joinCodeHeldUntil(answer: Pick<TenantJoinCode, 'held_until'>, nowMs: number = Date.now()): string | null {
  const until = answer.held_until;
  if (!until) return null;
  const t = Date.parse(until);
  return Number.isFinite(t) && t > nowMs ? until : null;
}

/**
 * GATE-JOIN-CODE-EXHAUSTED-HINT-2750: whether the number's live join code has spent its tries through the hold (the devices view's
 * closed reason `join_code = "spent"`, the system administrator's only) - the card's join row then says "the tries are used up, make a
 * new code". Any other value, none, or an older server that leaves the field out: false.
 */
export function joinCodeSpent(pairing: Pick<TenantPairing, 'join_code'> | null | undefined): boolean {
  return pairing?.join_code === 'spent';
}
