/**
 * TENANTS-CORE-2690: the pure logic of the core's screens (no element, so tests/unit-tenants-core-2690.spec.ts runs it in Node) - the
 * building picture's floor paging and the settings page's grouping and number check. The server checks every value again.
 */
import type { TenantFloor, TenantsSettingSpec } from '../api/tenants';
import type { UnitWords } from '../i18n/unit-name';

/** How many floors one page of the picture shows (a control screen never scrolls: a tall building pages its floors). */
export const FLOORS_PER_PAGE = 10;

/** The page of floors to show, highest first: `page` 0 is the top of the building. */
export function floorsPage(floors: readonly TenantFloor[], page: number, size = FLOORS_PER_PAGE): { rows: TenantFloor[]; page: number; pages: number } {
  const top = [...floors].reverse(); // the tree lists floors by level, lowest first; a building is drawn from the roof down
  const pages = Math.max(1, Math.ceil(top.length / size));
  const p = Math.min(Math.max(0, page), pages - 1);
  return { rows: top.slice(p * size, p * size + size), page: p, pages };
}

export type SettingGroup = 'general' | 'pairing' | 'messages' | 'payments' | 'committee' | 'privacy' | 'app' | 'page' | 'gate' | 'types';
/** The settings page's groups, in the change request's table order (section 6); TENANTS-ANSWERS-A-2690 added the resident page and
 * invitation group and the gate's limits and timeouts, UNIT-TYPES-2780 the unit types (their own list, tenants/unit-types.ts). */
export const SETTING_GROUPS: readonly SettingGroup[] = ['general', 'types', 'pairing', 'messages', 'payments', 'committee', 'privacy', 'app', 'page', 'gate'];

/** The group of a setting key. */
export function groupOf(key: string): SettingGroup {
  const head = key.split('.')[0];
  if (head === 'site' || head === 'structure') return 'general';
  if (head === 'pairing') return 'pairing';
  if (head === 'messages' || head === 'inquiries' || head === 'documents') return 'messages';
  if (head === 'payments' || head === 'bills') return 'payments';
  if (head === 'committee') return 'committee';
  if (head === 'privacy' || head === 'retention') return 'privacy';
  if (head === 'page' || head === 'invite') return 'page';
  if (head === 'gate') return 'gate';
  if (head === 'count') return 'types'; // COUNT-BY-TYPE-2810: beside the list of the unit types
  return 'app';
}

/** TENANTS-PRIVACY-ON-BEHALF (the owner's M1 decision): a resident's protection that is switched off warns beside its setting - no
 * wait before an erasure recorded on their behalf, or no notice to them. The text key ('' = no warning). */
export function settingWarning(key: string, value: unknown): string {
  if (key === 'privacy.behalf_erase_wait_days' && value === 0) return 'w.privacy.behalf_erase_wait_days';
  if (key === 'privacy.behalf_notice' && value === false) return 'w.privacy.behalf_notice';
  return '';
}

/** An integer field's raw text against the setting's range (0 also when the setting takes 0 as off / never / none). */
export function intValid(spec: Pick<TenantsSettingSpec, 'min' | 'max' | 'zero_ok'>, raw: string): boolean {
  if (!/^\d+$/.test(raw.trim())) return false;
  const n = Number(raw);
  if (spec.zero_ok && n === 0) return true;
  return (spec.min == null || n >= spec.min) && (spec.max == null || n <= spec.max);
}

/** A person of such a group, and the unit by its name (UNIT-TYPES-2780). */
type MissedPerson = { name: string; unit: string; unit_name?: UnitWords | null };
/** TENANTS-ANSWERS-B-2690 Q47: a "will not get it" group of the pre-send screen (`people` only while names are shown). */
export type NotReachedGroup = { reason: string; n: number; people?: readonly MissedPerson[] };
/** Q47: at most this many names per reason in the pre-send screen - one line each, the panel never scrolls (the rest is "and N more"). */
export const NAMES_PER_REASON = 3;

/** Q47: each reason with its first names and how many more (a purged card's empty name is skipped and counted in "more"). */
export function namesOf(groups: readonly NotReachedGroup[], per = NAMES_PER_REASON): { reason: string; n: number; names: MissedPerson[]; more: number }[] {
  return groups.filter((g) => g.n > 0).map((g) => {
    const names = (g.people ?? []).filter((p) => p.name).slice(0, per).map((p) => ({ name: p.name, unit: p.unit, unit_name: p.unit_name }));
    return { reason: g.reason, n: g.n, names, more: Math.max(0, g.n - names.length) };
  });
}

