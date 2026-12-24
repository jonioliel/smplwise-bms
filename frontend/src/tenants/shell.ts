/**
 * TENANTS-CORE-2690: the category shell of Tenant Relations (design docs/changes/CR-TENANTS-2690.md sections 5.10, 12, 15.4) - the
 * module switch and site kind the session reports (`/me` modules.tenants / tenants_kind), the category's tabs and the registry of the
 * screens that fill them. Pure logic with no element: shell/nav.ts (the entry chunk) reads it; tests/unit-tenants-core-2690.spec.ts
 * pins it.
 *
 * Module OFF (every installation until an administrator turns it on, and the static demo): nothing here changes the rail - the notice
 * board keeps its own entry exactly as today. Module ON: the category replaces that entry and holds the notice board as its last tab
 * (TENANTS-BOARD-2690: the tab's address is `#/tenants/board`, the board's own `#/devices/notices` redirects to it and back again while
 * the module is off - `tenantsBoardRedirect`; the permissions and the screen stay as they are: every signed-in user reads the notices
 * of his audience, the tab follows the notice board's own switch). A tab is offered only when its screen is registered and the user holds
 * one of its permissions anywhere; the category is shown while one of its tabs is visible (a `notices.*`-only user sees the board alone).
 *
 * TENANTS-BOARD-2690: the site kind has ONE reader on this side, `tenantsKindFor(buildingKind?)` - a screen about one building passes the
 * `kind` the server sent for that building (its override, else the installation's: services/tenants/vocabulary.site_kind); everything
 * else (the rail, the tabs) reads the session's `/me` kind. `tenantsWordFor(word, buildingKind?, vars?)` is the same with the word.
 *
 * One line per later row (no two rows edit the same lines): a row that brings a screen adds its entry to `TENANTS_SCREENS`
 * (messages: MSG, inquiries: INBOX, payments: PAY; residents: RESIDENTS replaces CORE's interim building picture). The notice board
 * tab is BOARD's (its address, redirects and the vocabulary of its screen).
 */
import type { TabItem } from '../components/sw-tabs';
import { tenantsKindOf, tenantsWord, type TenantsKind, type TenantsWord } from '../i18n/tenants';

export type TenantsSectionId = 'messages' | 'residents' | 'structure' | 'inquiries' | 'payments' | 'privacy' | 'committee' | 'board' | 'documents'; // TENANTS-STRUCT-2690: + structure; TENANTS-PRIVACY-2690: + privacy; TENANTS-COMMITTEE-SCREEN-2740: + committee

/** TENANTS-BOARD-2690: the notice board tab's address inside the category (the board's own address, shell/nav.ts NOTICES_HREF
 * `#/devices/notices`, redirects here while the module is on; this one redirects there while it is off - tenantsBoardRedirect). */
export const TENANTS_BOARD_HREF = '#/tenants/board';
export const TENANTS_SETTINGS_HREF = '#/system/tenants';
/** UNIT-TYPES-2780: the settings page opened on the unit types. */
export const TYPES_SETTINGS_HREF = `${TENANTS_SETTINGS_HREF}?group=types`;
export const tenantsHref = (id: TenantsSectionId): string => `#/tenants/${id}`;

interface SectionDef {
  id: TenantsSectionId;
  /** any one of these, anywhere (the screens judge each building again; the server decides) - empty: every signed-in user */
  need: readonly string[];
}

/** The tabs in the change request's order (section 12; TENANTS-COMMITTEE-SCREEN-2740 adds phase 1B's committee tab, CR-TENANTS-1B-2740 section 9). */
export const TENANTS_SECTIONS: readonly SectionDef[] = [
  { id: 'messages', need: ['tenants.messages.send', 'tenants.receipts'] },
  { id: 'documents', need: ['tenants.messages.send', 'tenants.receipts'] }, // DOCUMENTS-OFFICE-2820: documents for residents, judged like a message to the same building
  { id: 'residents', need: ['tenants.view'] },
  // TENANTS-STRUCT-2690: the building structure editor - management and the system administrator only (owner answer Q23 of 16.12,
  // TENANTS-ANSWERS-B-2690: the setting that added the chairperson is gone); the chairperson (committee with the payments right) still
  // has the tab, read-only
  { id: 'structure', need: ['tenants.structure', 'tenants.payments.manage'] },
  { id: 'inquiries', need: ['tenants.inbox', 'tenants.inbox.committee'] },
  // the committee may be granted the payments by the building's setting (`committee.payments` = committee), so it is offered the tab
  { id: 'payments', need: ['tenants.payments.view', 'tenants.payments.manage', 'tenants.committee'] },
  { id: 'privacy', need: ['tenants.manage'] }, // TENANTS-PRIVACY-2690: residents' privacy requests, erasure, the retention values
  // TENANTS-COMMITTEE-SCREEN-2740: committee membership, phones for committee mode, what the committee may do - the management and the
  // system administrator (a committee member signed in at a computer never sees it: no committee role holds one of these)
  { id: 'committee', need: ['tenants.committee.manage', 'tenants.committee.expose', 'tenants.committee.approve'] },
  { id: 'board', need: [] },
];

interface TenantsScreen {
  /** the custom element of the section (defined by the module `load` imports) */
  tag: string;
  load: () => Promise<unknown>;
}

/** The screens of the sections that have one. The notice board is drawn by the shell (its own route, not listed here). */
export const TENANTS_SCREENS: Partial<Record<Exclude<TenantsSectionId, 'board'>, TenantsScreen>> = {
  residents: { tag: 'tenants-residents', load: () => import('./tenants-residents') }, // TENANTS-RESIDENTS-2690: the residents' screen (replaces CORE's interim picture)
  structure: { tag: 'tenants-structure', load: () => import('./tenants-structure') }, // TENANTS-STRUCT-2690
  messages: { tag: 'tenants-messages', load: () => import('./tenants-messages') }, // TENANTS-MSG-2690
  documents: { tag: 'tenants-documents', load: () => import('./tenants-documents') }, // DOCUMENTS-OFFICE-2820
  inquiries: { tag: 'tenants-inbox', load: () => import('./tenants-inbox') }, // INBOX: residents' inquiries to the committee and the management
  payments: { tag: 'tenants-payments', load: () => import('./tenants-payments') }, // TENANTS-PAY-2690: payment demands, the building picture by payment state, the treasurer's marks
  privacy: { tag: 'tenants-privacy', load: () => import('./tenants-privacy') }, // TENANTS-PRIVACY-2690: privacy requests, erasure, retention
  committee: { tag: 'tenants-committee', load: () => import('./tenants-committee') }, // TENANTS-COMMITTEE-SCREEN-2740: ועד והרשאות
};

let ON = false;
let KIND: TenantsKind = 'residential';
/** COUNT-BY-TYPE-2810: one word for everybody in a count of people (the setting `count.words`) */
let ONE_WORD = false;
const listeners = new Set<() => void>();

/** The session's switch and site kind (the static demo: off). Returns true when something changed (the shell redraws). */
export function applyTenants(on: boolean, kind?: unknown, count?: unknown): boolean {
  const k = tenantsKindOf(kind);
  const one = count === 'one_word';
  const changed = on !== ON || k !== KIND || one !== ONE_WORD;
  ON = on;
  KIND = k;
  ONE_WORD = one;
  if (changed) for (const l of [...listeners]) l();
  return changed;
}
export const tenantsModuleOn = (): boolean => ON;
export const tenantsCountOneWord = (): boolean => ONE_WORD;
export const tenantsKind = (): TenantsKind => KIND;
export function onTenants(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

const WORD: Record<TenantsSectionId, TenantsWord> = { messages: 'messages', residents: 'residents', structure: 'structure', inquiries: 'inquiries', payments: 'payments', privacy: 'privacy', committee: 'committeeTab', board: 'board', documents: 'documents' };

/** The category's label in the site kind's words ("קשרי דיירים" / "פרסום"). */
export const tenantsAreaLabel = (kind: TenantsKind = KIND): string => tenantsWord('area', kind);

/** The tabs that have a screen, in order, labelled in the site kind's words (the getter follows a later change of the kind). The board's
 * screen is the notice board's own (shell/sw-app.ts draws <devices-notices> for #/tenants/board exactly as at its own address). */
export const TENANTS_TABS: TabItem[] = TENANTS_SECTIONS.filter((s) => s.id === 'board' || TENANTS_SCREENS[s.id as Exclude<TenantsSectionId, 'board'>])
  .map((s) => ({ id: s.id, get label() { return tenantsWord(WORD[s.id], KIND); }, href: tenantsHref(s.id) }));

/** UNIT-TYPES-2780: the pages of the structure editor (`tenants.structure` in the tabs editor). They have no address of their own. */
export const TENANTS_STRUCTURE_PAGES: TabItem[] = [
  { id: 'edit', get label() { return tenantsWord('structureEdit', KIND); } },
  { id: 'types', get label() { return tenantsWord('structureTypes', KIND); } },
  { id: 'import', get label() { return tenantsWord('structureImport', KIND); } },
];

/** The structure tab's name, for the card of its pages in the tabs editor. */
export const structureLabel = (): string => tenantsWord('structure', KIND);

/** The permissions of each tab's address (shell/nav.ts TAB_PERMISSIONS); the board needs none (as today). */
export const TENANTS_TAB_PERMISSIONS: Readonly<Record<string, readonly string[]>> = Object.fromEntries(
  TENANTS_SECTIONS.filter((s) => s.need.length).map((s) => [tenantsHref(s.id), s.need]),
);
/** The settings page answers `tenants.configure` (the management) or `system.configure` (the system administrator). */
export const TENANTS_SETTINGS_NEED: readonly string[] = ['tenants.configure', 'system.configure'];

/** The section a `#/tenants/<id>` route names (the board's own address names the board too), or null. */
export function tenantsSectionOf(segments: readonly string[]): TenantsSectionId | null {
  if (segments[0] !== 'tenants') return segments[0] === 'devices' && segments[1] === 'notices' ? 'board' : null;
  const id = segments[1] as TenantsSectionId;
  return TENANTS_SECTIONS.some((s) => s.id === id) ? id : null;
}

/** TENANTS-BOARD-2690 (CR-TENANTS-2690 section 5.10): the notice board's two addresses follow the module switch, so every saved link,
 * notification and push opens the board - module on: `#/devices/notices[/...]` lands on the tab `#/tenants/board`; module off:
 * `#/tenants/board` lands on `#/devices/notices`, but only once the session is known (`ready`: while it loads the switch reads off for
 * everyone). The query travels. Returns the new path (shell/nav.ts legacyRedirect) or null when the address stays. */
export function tenantsBoardRedirect(r: { mode: string | null; segments: readonly string[]; params: URLSearchParams } | null, ready: boolean): string | null {
  if (!r?.mode) return null;
  const q = r.params.toString() ? `?${r.params.toString()}` : '';
  const rest = r.segments.slice(2).map((x) => `/${encodeURIComponent(x)}`).join('');
  if (ON && r.mode === 'devices' && r.segments[1] === 'notices') return `/tenants/board${rest}${q}`;
  if (!ON && ready && r.mode === 'tenants' && r.segments[1] === 'board') return `/devices/notices${rest}${q}`;
  return null;
}

/** TENANTS-BOARD-2690: the site kind a screen speaks in - the building's (`kind` as the server sent it for that building: its override,
 * else the installation's) when the screen is about one building, else the session's (`/me` modules.tenants_kind). */
export function tenantsKindFor(buildingKind?: unknown): TenantsKind {
  return buildingKind === 'residential' || buildingKind === 'commercial' || buildingKind === 'mixed' ? buildingKind : KIND;
}
/** A word of the vocabulary in that kind (i18n/tenants.ts), with its `{n}`-style values. */
export const tenantsWordFor = (word: TenantsWord, buildingKind?: unknown, vars?: Record<string, string | number>): string =>
  tenantsWord(word, tenantsKindFor(buildingKind), undefined, vars);
