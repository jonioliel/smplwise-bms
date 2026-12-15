/**
 * TENANTS-CORE-2690: the category shell of Tenant Relations (design docs/changes/CR-TENANTS-2690.md sections 5.10, 12, 15.4) - the
 * module switch and site kind the session reports (`/me` modules.tenants / tenants_kind), the category's tabs and the registry of the
 * screens that fill them. Pure logic with no element: shell/nav.ts (the entry chunk) reads it; tests/unit-tenants-core-2690.spec.ts
 * pins it.
 *
 * Module OFF (every installation until an administrator turns it on, and the static demo): nothing here changes the rail - the notice
 * board keeps its own entry exactly as today. Module ON: the category replaces that entry and holds the notice board as its last tab
 * (the board's address, permissions and screen stay as they are: `#/devices/notices`, every signed-in user reads the notices of his
 * audience, the tab follows the notice board's own switch). A tab is offered only when its screen is registered and the user holds one
 * of its permissions anywhere; the category is shown while one of its tabs is visible (a `notices.*`-only user sees the board alone).
 *
 * One line per later row (no two rows edit the same lines): a row that brings a screen adds its entry to `TENANTS_SCREENS`
 * (messages: MSG, inquiries: INBOX, payments: PAY; residents: RESIDENTS replaces CORE's interim building picture). The notice board
 * tab is BOARD's (its address, redirects and the vocabulary of its screen).
 */
import type { TabItem } from '../components/sw-tabs';
import { tenantsKindOf, tenantsWord, type TenantsKind, type TenantsWord } from '../i18n/tenants';

export type TenantsSectionId = 'messages' | 'residents' | 'structure' | 'inquiries' | 'payments' | 'board'; // TENANTS-STRUCT-2690: + structure

/** The notice board's address (shell/nav.ts NOTICES_HREF; repeated here so this module imports nothing of the shell). */
export const TENANTS_BOARD_HREF = '#/devices/notices';
export const TENANTS_SETTINGS_HREF = '#/system/tenants';
export const tenantsHref = (id: TenantsSectionId): string => (id === 'board' ? TENANTS_BOARD_HREF : `#/tenants/${id}`);

interface SectionDef {
  id: TenantsSectionId;
  /** any one of these, anywhere (the screens judge each building again; the server decides) - empty: every signed-in user */
  need: readonly string[];
}

/** The tabs in the change request's order (section 12; the committee tab is phase 1B and absent in 1A). */
export const TENANTS_SECTIONS: readonly SectionDef[] = [
  { id: 'messages', need: ['tenants.messages.send', 'tenants.receipts'] },
  { id: 'residents', need: ['tenants.view'] },
  // TENANTS-STRUCT-2690: the building structure editor - management and the system administrator; the chairperson (committee with the
  // payments right) when the building's setting `structure.editors` adds them (the screen shows read-only without that setting)
  { id: 'structure', need: ['tenants.structure', 'tenants.payments.manage'] },
  { id: 'inquiries', need: ['tenants.inbox', 'tenants.inbox.committee'] },
  // the committee may be granted the payments by the building's setting (`committee.payments` = committee), so it is offered the tab
  { id: 'payments', need: ['tenants.payments.view', 'tenants.payments.manage', 'tenants.committee'] },
  { id: 'board', need: [] },
];

interface TenantsScreen {
  /** the custom element of the section (defined by the module `load` imports) */
  tag: string;
  load: () => Promise<unknown>;
}

/** The screens of the sections that have one. The notice board is drawn by the shell (its own route, not listed here). */
export const TENANTS_SCREENS: Partial<Record<Exclude<TenantsSectionId, 'board'>, TenantsScreen>> = {
  // CORE: the interim, read-only building picture until RESIDENTS brings the residents' screen (that row replaces this line)
  residents: { tag: 'tenants-overview', load: () => import('./tenants-overview') },
  structure: { tag: 'tenants-structure', load: () => import('./tenants-structure') }, // TENANTS-STRUCT-2690
};

let ON = false;
let KIND: TenantsKind = 'residential';
const listeners = new Set<() => void>();

/** The session's switch and site kind (the static demo: off). Returns true when something changed (the shell redraws). */
export function applyTenants(on: boolean, kind?: unknown): boolean {
  const k = tenantsKindOf(kind);
  const changed = on !== ON || k !== KIND;
  ON = on;
  KIND = k;
  if (changed) for (const l of [...listeners]) l();
  return changed;
}
export const tenantsModuleOn = (): boolean => ON;
export const tenantsKind = (): TenantsKind => KIND;
export function onTenants(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

const WORD: Record<TenantsSectionId, TenantsWord> = { messages: 'messages', residents: 'residents', structure: 'structure', inquiries: 'inquiries', payments: 'payments', board: 'board' };

/** The category's label in the site kind's words ("קשרי דיירים" / "פרסום"). */
export const tenantsAreaLabel = (kind: TenantsKind = KIND): string => tenantsWord('area', kind);

/** The tabs that have a screen, in order, labelled in the site kind's words (the getter follows a later change of the kind). */
export const TENANTS_TABS: TabItem[] = TENANTS_SECTIONS.filter((s) => s.id === 'board' || TENANTS_SCREENS[s.id as Exclude<TenantsSectionId, 'board'>])
  .map((s) => ({ id: s.id, get label() { return tenantsWord(WORD[s.id], KIND); }, href: tenantsHref(s.id) }));

/** The permissions of each tab's address (shell/nav.ts TAB_PERMISSIONS); the board needs none (as today). */
export const TENANTS_TAB_PERMISSIONS: Readonly<Record<string, readonly string[]>> = Object.fromEntries(
  TENANTS_SECTIONS.filter((s) => s.need.length).map((s) => [tenantsHref(s.id), s.need]),
);
/** The settings page answers `tenants.configure` (the management) or `system.configure` (the system administrator). */
export const TENANTS_SETTINGS_NEED: readonly string[] = ['tenants.configure', 'system.configure'];

/** The section a `#/tenants/<id>` route names, or null. */
export function tenantsSectionOf(segments: readonly string[]): TenantsSectionId | null {
  if (segments[0] !== 'tenants') return segments[0] === 'devices' && segments[1] === 'notices' ? 'board' : null;
  const id = segments[1] as TenantsSectionId;
  return TENANTS_SECTIONS.some((s) => s.id === id) && id !== 'board' ? id : null;
}
