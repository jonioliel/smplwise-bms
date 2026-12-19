/**
 * TENANTS-COMMITTEE-SCREEN-2740: the pure logic of the "committee and permissions" tab (no element, so
 * tests/unit-tenants-committee-2740.spec.ts runs it in Node): the permission rows of the middle column and who may change each, a
 * member's phone state, the paging that keeps the control screen from scrolling, and the words of "recently done". The server decides
 * every permission and checks every value again; this only draws.
 */
import type { TenantCommitteeMember, TenantCommitteeSetting } from '../api/generated/wire-tenants-committee';

/** The narrow screen's three steps (CR section 9): the committee, what it may do, the items it may change. */
export type CommitteeStep = 'committee' | 'powers' | 'items';
export const COMMITTEE_STEPS: readonly CommitteeStep[] = ['committee', 'powers', 'items'];

/** The middle column shows one group at a time (a control screen never scrolls; the settings screen groups the same way). The door
 * rows are a group of their own, so the schedules group stays short enough for a 1024x768 tablet and a phone. */
export type PowerGroup = 'app' | 'residents' | 'schedules' | 'access';
export const POWER_GROUPS: readonly PowerGroup[] = ['app', 'residents', 'schedules', 'access'];

/** A row of the middle column: a committee setting of the building; a role permission (read-only: it is changed in the roles screen,
 * CR section 9); a door row (always locked - opening a door is never a committee power). */
export type PowerRow =
  | { kind: 'setting'; key: string; heading: string }
  | { kind: 'role'; id: 'cards' | 'charges'; heading: string }
  | { kind: 'door'; id: 'door_app' | 'door_remote'; heading: string };

/** The rows of each group under their headings, in the screen's order. */
export const POWER_ROWS: Readonly<Record<PowerGroup, readonly PowerRow[]>> = {
  app: [
    { kind: 'setting', key: 'committee.app', heading: 'mode' },
    { kind: 'setting', key: 'committee.app_devices', heading: 'mode' },
    { kind: 'setting', key: 'committee.messages', heading: 'messages' },
    { kind: 'setting', key: 'committee.app_messages_per_day', heading: 'messages' },
    { kind: 'setting', key: 'committee.app_links', heading: 'messages' }, // TENANTS-COMMITTEE-MODE-2740: owner answer to question 8
  ],
  residents: [
    { kind: 'setting', key: 'committee.phones', heading: 'residents' },
    { kind: 'setting', key: 'committee.file', heading: 'residents' },
    { kind: 'role', id: 'cards', heading: 'residents' },
    { kind: 'setting', key: 'committee.payments', heading: 'payments' },
    { kind: 'role', id: 'charges', heading: 'payments' },
  ],
  schedules: [
    { kind: 'setting', key: 'committee.schedules', heading: 'schedules' },
    { kind: 'setting', key: 'committee.schedules_by', heading: 'schedules' },
    { kind: 'setting', key: 'committee.schedules_devices', heading: 'schedules' },
    { kind: 'setting', key: 'committee.schedules_per_day', heading: 'schedules' },
    { kind: 'setting', key: 'committee.undo_hours', heading: 'schedules' },
  ],
  access: [
    { kind: 'door', id: 'door_app', heading: 'access' },
    { kind: 'door', id: 'door_remote', heading: 'access' },
  ],
};

/** Why a setting row is locked for this caller, or '' when the caller may change it: `door` (never from here), `sys` (the system
 * administrator changes it), `mgmt` (the management company changes it). */
export function lockOf(s: Pick<TenantCommitteeSetting, 'may_change' | 'locked' | 'who'> | undefined): '' | 'door' | 'sys' | 'mgmt' {
  if (!s) return 'mgmt';
  if (s.locked) return 'door';
  if (s.may_change) return '';
  return s.who;
}

/** A setting counts as "on" for the header's "n of m on": a true switch, a number, a choice that is not off / nobody. */
export function settingOn(s: Pick<TenantCommitteeSetting, 'type' | 'value'>): boolean {
  if (s.type === 'bool') return s.value === true;
  if (s.type === 'choice') return s.value !== 'off' && s.value !== 'nobody';
  return true;
}

/** The "n of m on" of the committee's switches and choices on this building (numbers are bounds, not powers: not counted). */
export function powersOn(settings: readonly TenantCommitteeSetting[]): { on: number; of: number } {
  const counted = settings.filter((s) => !s.locked && s.type !== 'int' && s.key.startsWith('committee.'));
  return { on: counted.filter(settingOn).length, of: counted.length };
}

/** A member's phones in one word: an approved phone; one waits; paired phones none of them approved; no paired phone at all. */
export type PhoneState = 'approved' | 'pending' | 'unapproved' | 'none';
export function phoneState(m: Pick<TenantCommitteeMember, 'devices'>): PhoneState {
  if (m.devices.some((d) => d.committee === 'approved')) return 'approved';
  if (m.devices.some((d) => d.committee === 'pending')) return 'pending';
  return m.devices.length ? 'unapproved' : 'none';
}

/** A phone may be approved when it is active (a phone still waiting for its pairing approval is not) and not approved yet. */
export const mayApprove = (d: { state: string; committee: string }): boolean => d.state === 'active' && d.committee !== 'approved';

/** The members on one page (1-based), with the page clamped to the list. */
export function pageOf<T>(list: readonly T[], page: number, size: number): { rows: T[]; page: number; pages: number } {
  const pages = Math.max(1, Math.ceil(list.length / Math.max(1, size)));
  const p = Math.min(Math.max(1, page), pages);
  return { rows: list.slice((p - 1) * size, p * size), page: p, pages };
}

/** How many members and "recently done" rows one page shows for the window's height: the screen never scrolls, so a shorter window
 * pages sooner. Measured in the evidence spec: 1440x900 holds four members and the five rows of CR section 9; 1024x768 and a 390x844
 * phone hold two members beside five rows, so they show three members beside three rows (the members matter more); a shorter phone
 * fewer still. */
export function rowsFor(height: number, narrow: boolean): { members: number; activity: number } {
  if (narrow) return height >= 800 ? { members: 3, activity: 3 } : height >= 700 ? { members: 2, activity: 3 } : { members: 2, activity: 2 };
  return height >= 860 ? { members: 4, activity: 5 } : { members: 3, activity: 3 };
}

/** Order of capacities on the screen (the server sends the members already in this order). */
export const CAPACITIES = ['chair', 'treasurer', 'member'] as const;
