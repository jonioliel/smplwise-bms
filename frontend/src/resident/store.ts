/**
 * TENANTS-PAGE-2690: what the page keeps in the browser, so a resident without a connection still reads what was saved ("offline -
 * showing what was saved", CR-TENANTS-2690 10.1). One record under one key, checked field by field when read (a broken or foreign record
 * reads as empty), capped in size (the sections' parts go first), and every storage error is swallowed (private mode, a full disk).
 * Never stored here: anything that opens the gate - the device lives in the gate's HttpOnly cookie or inside the app, and a session lives
 * in memory only. Sign-out keeps the building, its link and the language, and forgets the person.
 * Security review L2: the key has the page's own prefix (the public ticket pages on the same origin keep `arx.t.` / `sw-` keys); what
 * was saved for offline reading (the person and the sections' parts) is dropped after MAX_AGE_DAYS; one part is kept only below
 * PART_MAX_CHARS; `me` is rebuilt field by field. Never put into a part: photos, payment references, whole inquiry threads, anything
 * that opens the gate.
 * RESIDENT-SAME-PERSON-2780: the record is one for every tab of the browser, so it names the device whose person and parts it holds
 * (`who`); another person starts with no parts, and a page never reads or changes the parts of another one's (app.ts).
 * This module is the only place the page touches localStorage (tests/unit-resident-2690.spec.ts).
 */
import { timeoutsOf, type BuildingFace, type Me } from './api';
import { LINK_RE, LOGO_NAME_RE, noticeAddress } from './base';
import { isLang, unitNameOf, type Lang } from './text';

/** Every key of the residents' page starts so; nothing else on the origin uses it. */
export const STORE_PREFIX = 'arx-resident:';
export const STORE_KEY = `${STORE_PREFIX}state.v1`;
const MAX_CHARS = 200_000;
/** What was saved for offline reading is dropped once it is older (owner's suggestion 30 days; the review suggested 7). */
export const MAX_AGE_DAYS = 30;
/** One section part above this is not kept (and an older copy of it goes too). */
export const PART_MAX_CHARS = 50_000;

export interface Saved {
  link: string | null;
  face: BuildingFace | null;
  lang: Lang | null;
  paired: boolean;
  me: Me | null;
  savedAt: string | null;
  parts: Record<string, unknown>;
  tab: string | null;
  /** the resident signed out while the gate could not be told: never open home again until it has heard it */
  signoutPending: boolean;
  /** the device that sign-out ends, and the device the person and the parts are of (RESIDENT-SAME-PERSON-2780) */
  signoutOf: string | null;
  who: string | null;
}

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export function emptySaved(): Saved {
  return { link: null, face: null, lang: null, paired: false, me: null, savedAt: null, parts: {}, tab: null, signoutPending: false, signoutOf: null, who: null };
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const str = (v: unknown, max = 200): string | null => (typeof v === 'string' && v.length <= max ? v : null);

function faceOf(v: unknown): BuildingFace | null {
  if (!isObj(v)) return null;
  const building = str(v.building);
  const organization = str(v.organization) ?? '';
  if (!building) return null;
  const face: BuildingFace = { building, organization, kind: str(v.kind, 20) ?? 'residential', lang: str(v.lang, 5) ?? 'he' };
  // TENANTS-ANSWERS-A-2690: the page's name, the logos and the gate's waits, each kept only when it is what the gate sends
  const pageName = str(v.page_name, 40);
  if (pageName !== null) face.page_name = pageName;
  if (typeof v.show_site_name === 'boolean') face.show_site_name = v.show_site_name;
  if (isObj(v.logos) && typeof v.logos.ours === 'boolean') {
    const dev = v.logos.developer;
    face.logos = { ours: v.logos.ours, developer: typeof dev === 'string' && LOGO_NAME_RE.test(dev) ? dev : null };
  }
  const notice = noticeAddress(v.privacy_notice_url);
  if (notice) face.privacy_notice_url = notice;
  const waits = timeoutsOf(v.timeouts);
  if (waits) face.timeouts = waits;
  return face;
}

type Card = Me['cards'][number];
type Role = Card['role'];
const ROLES: readonly Role[] = ['tenant', 'owner', 'business', 'committee', 'committee_chair', 'committee_treasurer', 'other'];
/** RELEASE-2690-TRAIN: the saved values narrowed to the gate's own (Me follows the gate's generated answer): a role the page does not know
 * reads as "other", a card's language as Hebrew unless it is English. */
const roleOf = (v: unknown): Role => (ROLES as readonly unknown[]).includes(v) ? (v as Role) : 'other';
const langOf = (v: unknown): Card['lang'] => (v === 'en' ? 'en' : 'he');

/** TENANTS-MULTI-UNIT: the saved units of a card, rebuilt field by field (an older record without them: none, the home unit is read). */
function unitsOf(v: unknown): NonNullable<Card['units']> | null {
  if (!Array.isArray(v)) return null;
  const out = v.slice(0, 21).flatMap((u) => {
    const id = isObj(u) ? str(u.id, 64) : null;
    return id && isObj(u) ? [{ id, label: str(u.label, 80) ?? '', extra: u.extra === true, name: unitNameOf(u.name) ?? null }] : [];
  });
  return out.length ? out : null;
}

function cardOf(v: unknown): Card | null {
  if (!isObj(v)) return null;
  const id = str(v.id, 64);
  if (!id) return null;
  const units = unitsOf(v.units);
  return { id, name: str(v.name) ?? '', role: roleOf(v.role), building: str(v.building) ?? '', unit: str(v.unit, 80) ?? '', lang: langOf(v.lang), unit_name: unitNameOf(v.unit_name) ?? null, ...(units ? { units } : {}) };
}

/** The person as saved, rebuilt field by field: a damaged or foreign record reads as nothing (never a page that throws). */
function meOf(v: unknown): Me | null {
  if (!isObj(v) || !isObj(v.device) || !isObj(v.consent) || !Array.isArray(v.cards) || v.cards.length === 0 || v.cards.length > 50) return null;
  const cards = v.cards.map(cardOf);
  if (cards.some((c) => c === null)) return null;
  const d = v.device;
  const id = str(d.id, 64);
  const kind = d.kind === 'android' || d.kind === 'browser' ? d.kind : null;  // a device of another kind: a foreign record
  if (!id || !kind) return null;
  const answer = v.consent.answer === 'yes' || v.consent.answer === 'no' ? v.consent.answer : null;
  const count = typeof v.new_devices === 'number' && Number.isFinite(v.new_devices) && v.new_devices > 0 ? Math.floor(v.new_devices) : 0;
  const features = Array.isArray(v.features) ? v.features.filter((x): x is string => typeof x === 'string' && x.length <= 64).slice(0, 50) : [];
  return {
    device: { id, kind, label: str(d.label, 80) ?? '', paired_at: str(d.paired_at, 40) ?? '' },
    cards: cards as Card[],
    consent: { asked: v.consent.asked === true, answer },
    ...(typeof v.consent_editable === 'boolean' ? { consent_editable: v.consent_editable } : {}),
    new_devices: count,
    ...(typeof v.privacy_behalf === 'number' && v.privacy_behalf > 0 ? { privacy_behalf: Math.min(9, Math.floor(v.privacy_behalf)) } : {}),
    features,
  };
}

/** The saved record, checked; `expired` when it still holds the person or what was shown to them past the age limit. */
function clean(raw: unknown, now: Date): { saved: Saved; expired: boolean } {
  const s = emptySaved();
  if (!isObj(raw)) return { saved: s, expired: false };
  const link = str(raw.link, 64);
  s.link = link && LINK_RE.test(link) ? link : null;
  s.face = faceOf(raw.face);
  s.lang = isLang(raw.lang) ? raw.lang : null; // TENANTS-RESIDENT-LANG-AR-RU-2750: any of the page's four languages, the device's choice
  s.paired = raw.paired === true;
  s.me = meOf(raw.me);
  s.savedAt = str(raw.savedAt, 40);
  s.parts = isObj(raw.parts) ? raw.parts : {};
  s.tab = str(raw.tab, 40);
  s.signoutPending = raw.signoutPending === true;
  s.signoutOf = str(raw.signoutOf, 64);
  s.who = str(raw.who, 64) ?? s.me?.device.id ?? null; // a record from before the field: the saved person's
  const at = s.savedAt ? Date.parse(s.savedAt) : Number.NaN;
  let expired = false;
  if (!Number.isFinite(at) || now.getTime() - at > MAX_AGE_DAYS * 86_400_000) {
    expired = raw.me != null || Object.keys(s.parts).length > 0 || raw.savedAt != null;
    s.me = null; // too old (or never stamped): the person and what was shown to them go; the building, its link and the language stay
    s.parts = {};
    s.savedAt = s.who = null;
  }
  return { saved: s, expired };
}

export class SavedState {
  private readonly store: Store | null;
  private readonly now: () => Date;

  constructor(store: Store | null, now: () => Date = () => new Date()) {
    this.store = store;
    this.now = now;
  }

  /** The saved record; what has expired is removed from the storage by the read that finds it (follow-up review P-L3). */
  read(): Saved {
    let found: { saved: Saved; expired: boolean };
    try {
      const raw = this.store?.getItem(STORE_KEY);
      if (!raw) return emptySaved();
      found = clean(JSON.parse(raw), this.now());
    } catch {
      return emptySaved();
    }
    if (found.expired) this.write(found.saved);
    return found.saved;
  }

  /** Merge and keep; writing the person's data or a part stamps the time it was saved. Another person starts with no parts. */
  patch(p: Partial<Saved>): void {
    const was = this.read();
    const who = p.me?.device.id ?? was.who;
    const next = { ...was, ...(who === was.who ? {} : { parts: {} }), ...p, who };
    if ('me' in p || 'parts' in p) next.savedAt = this.now().toISOString();
    this.write(next);
  }

  readPart<T>(key: string): T | null {
    const v = this.read().parts[key];
    return v === undefined ? null : (v as T);
  }

  writePart(key: string, value: unknown): void {
    const s = this.read();
    const parts = { ...s.parts };
    let size = Number.POSITIVE_INFINITY;
    try {
      size = JSON.stringify(value)?.length ?? 0;
    } catch {
      // a value that cannot be saved is not saved
    }
    if (size <= PART_MAX_CHARS) parts[key] = value;
    else delete parts[key]; // too big to keep offline: never a stale older copy either
    this.write({ ...s, parts, savedAt: this.now().toISOString() });
  }

  /** Sign-out or an ended device: the building, its link and the language stay; the person and everything shown to them go (a sign-out
   * the gate has not heard yet stays marked). */
  forgetPersonal(): void {
    const s = this.read();
    this.write({ ...emptySaved(), link: s.link, face: s.face, lang: s.lang, signoutPending: s.signoutPending, signoutOf: s.signoutOf });
  }

  private write(saved: Saved): void {
    if (!this.store) return;
    // TENANTS-COMMITTEE-MODE-2740: nothing of committee mode is ever kept on the phone - no `committee` key at any depth, and a page
    // that reopens offline opens at home, never on the committee tab
    const s = JSON.parse(JSON.stringify({ ...saved, tab: saved.tab === 'committee' ? 'home' : saved.tab }, (k, v: unknown) => (k === 'committee' ? undefined : v))) as Saved;
    let value = JSON.stringify(s);
    if (value.length > MAX_CHARS) {
      const parts = { ...s.parts };
      for (const k of Object.keys(parts).sort((a, b) => JSON.stringify(parts[b]).length - JSON.stringify(parts[a]).length)) {
        delete parts[k];
        value = JSON.stringify({ ...s, parts });
        if (value.length <= MAX_CHARS) break;
      }
      if (value.length > MAX_CHARS) value = JSON.stringify({ ...s, parts: {}, me: null });
    }
    try {
      this.store.setItem(STORE_KEY, value);
    } catch {
      // a full or refused storage: the page works on, only without what it could not keep
    }
  }
}
