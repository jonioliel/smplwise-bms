/**
 * TENANTS-PAGE-2690: the section registry of the residents' page. Later rows add their screens here without editing the frame:
 *  - a SECTION is a tab of the bottom bar (row INBOX: inquiries, row PAY: payments). Its `feature` names the gate router module it needs
 *    (the gate lists the routers it carries in `/api/me` `features`, gate_app.build_inner): a feature the installation does not carry has
 *    no tab. `available(me)` may switch it off further (a building that turned payments off). At most five tabs; settings is always last.
 *  - a HOME PART is a block of the home screen (row MSG: the messages feed; the page's own update, new-phone and consent cards).
 *  - an ENTRY PAGE answers another address of the page (row LINK: the download page at `/<prefix>/d`); `null` continues to the page.
 *  - a SETTINGS PART is a block of the settings tab, after the phones and before sign-out (row PRIVACY: "my data").
 * A row registers in its own module (`registerSection(...)` at import) and adds ONE import line to sections.ts. A section draws with the
 * context it is given and reaches the network only through `ctx.api` (gate routes relative to `/<prefix>/api/`, no query string - the
 * gate refuses any).
 */
import type { BuildingFace, Me, Result } from './api';
import type { UpdateOffer } from './bridge';
import type { Lang, Words } from './text';

export const MAX_TABS = 5;
const PINNED_LAST = 'settings';

export interface SectionApi {
  /** `building`: committee mode's picked building, named on a committee route only (TENANTS-COMMITTEE-BUILDING-PICKER-2750) */
  get<T>(path: string, building?: string): Promise<Result<T>>;
  send<T>(method: 'POST' | 'PUT' | 'DELETE', path: string, body?: Record<string, unknown>, building?: string): Promise<Result<T>>;
  /** TENANTS-COMMITTEE-PHOTOS-PHONE-2750: a picture of the section's own gate route as bytes (api.ts `image`) */
  image(path: string, building?: string): Promise<Result<Blob>>;
}

export interface SectionCtx {
  lang: Lang;
  me: Me;
  /** false while offline or while the site is updating: show what was saved, keep writes for later */
  online: boolean;
  api: SectionApi;
  /** the section's own saved data (offline), under its own key */
  saved: { read<T>(key: string): T | null; write(key: string, value: unknown): void };
  t(words: Words): string;
  go(tab: string): void;
  rerender(): void;
  refreshMe(): Promise<void>;
  /** the page's generation: every sign-out (and a device the gate has ended) starts a new one - a section that keeps state of its own
   * starts it again when this changes, so the next person on the same page load sees nothing of the previous one */
  generation: number;
  /** true once the page speaks it; false when its pack could not load (offline) - the language stays as it was */
  setLang(lang: Lang): Promise<boolean>;
  signout(): Promise<boolean>;
  update: UpdateOffer | null;
  installUpdate(): void;
  appVersion: string | null;
}

export interface Section {
  id: string;
  order: number;
  feature: string | null;
  label: Words;
  /** path data of a 24 x 24 outline icon */
  icon: string;
  available?(me: Me): boolean;
  render(ctx: SectionCtx): Node;
  /** TENANTS-COMMITTEE-PHOTOS-PHONE-2750 (security review F1): the frame no longer draws this section - another tab, the tab went away,
   * a screen that is not the app - or the person is gone (`ended`: a sign-out, a device the gate ended). A section that holds something
   * of its screen in memory lets it go (committee mode: its photos' object URLs; when ended, everything). */
  leave?(ended: boolean): void;
  /** TENANTS-COMMITTEE-BUILDING-PICKER-2750 (security review P1): the building this section's screen acts in, named in the page's header
   * while it is drawn (committee mode: the picked building); null - or absent - keeps the header's own. Asked after `render`. */
  heading?(): string | null;
}

export interface HomePart {
  id: string;
  order: number;
  feature: string | null;
  available?(me: Me): boolean;
  render(ctx: SectionCtx): Node | null;
}

interface SettingsPart {
  id: string;
  order: number;
  feature: string | null;
  available?(me: Me): boolean;
  render(ctx: SectionCtx): Node | null;
}

export interface EntryCtx {
  lang: Lang;
  link: string | null;
  face: BuildingFace | null;
  continueToApp(): void;
}

export interface EntryPage {
  route: 'd';
  render(ctx: EntryCtx): Node | null;
}

const SECTIONS: Section[] = [];
const PARTS: HomePart[] = [];
const ENTRIES: EntryPage[] = [];
const SETTINGS_PARTS: SettingsPart[] = [];

function put<T extends { id: string }>(list: T[], item: T): void {
  const i = list.findIndex((x) => x.id === item.id);
  if (i >= 0) list[i] = item;
  else list.push(item);
}

export function registerSection(section: Section): void {
  put(SECTIONS, section);
}

export function registerHomePart(part: HomePart): void {
  put(PARTS, part);
}

export function registerSettingsPart(part: SettingsPart): void {
  put(SETTINGS_PARTS, part);
}

export function registerEntryPage(page: EntryPage): void {
  const i = ENTRIES.findIndex((x) => x.route === page.route);
  if (i >= 0) ENTRIES[i] = page;
  else ENTRIES.push(page);
}

export function sections(): Section[] {
  return [...SECTIONS];
}

export function homeParts(): HomePart[] {
  return [...PARTS];
}

export function entryPage(route: 'd'): EntryPage | null {
  return ENTRIES.find((p) => p.route === route) ?? null;
}

function shown(item: { feature: string | null; available?(me: Me): boolean }, me: Me | null): boolean {
  if (item.feature !== null && !(me?.features ?? []).includes(item.feature)) return false;
  if (!me || !item.available) return true;
  try {
    return item.available(me) === true;
  } catch {
    return false; // a broken switch never breaks the bar: the section is simply absent
  }
}

/** The tabs of the bottom bar, in order: what the installation carries and the building switched on, at most five, settings last. */
export function tabsFor(me: Me | null, list: readonly Section[] = SECTIONS): Section[] {
  const on = list.filter((s) => shown(s, me)).sort((a, b) => a.order - b.order);
  if (on.length <= MAX_TABS) return on;
  const last = on.find((s) => s.id === PINNED_LAST);
  return last ? [...on.filter((s) => s !== last).slice(0, MAX_TABS - 1), last] : on.slice(0, MAX_TABS);
}

/** The blocks of the home screen, in order (none before the resident is known). */
export function partsFor(me: Me | null, list: readonly HomePart[] = PARTS): HomePart[] {
  if (!me) return [];
  return list.filter((p) => shown(p, me)).sort((a, b) => a.order - b.order);
}

/** The blocks a later row adds to the settings tab, in order (none before the resident is known). */
export function settingsPartsFor(me: Me | null, list: readonly SettingsPart[] = SETTINGS_PARTS): SettingsPart[] {
  if (!me) return [];
  return list.filter((p) => shown(p, me)).sort((a, b) => a.order - b.order);
}
