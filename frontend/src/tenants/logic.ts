/**
 * TENANTS-CORE-2690: the pure logic of the core's screens (no element, so tests/unit-tenants-core-2690.spec.ts runs it in Node) - the
 * building picture's floor paging and the settings page's grouping and number check. The server checks every value again.
 */
import type { TenantFloor, TenantsSettingSpec } from '../api/tenants';

/** How many floors one page of the picture shows (a control screen never scrolls: a tall building pages its floors). */
export const FLOORS_PER_PAGE = 10;

/** The page of floors to show, highest first: `page` 0 is the top of the building. */
export function floorsPage(floors: readonly TenantFloor[], page: number, size = FLOORS_PER_PAGE): { rows: TenantFloor[]; page: number; pages: number } {
  const top = [...floors].reverse(); // the tree lists floors by level, lowest first; a building is drawn from the roof down
  const pages = Math.max(1, Math.ceil(top.length / size));
  const p = Math.min(Math.max(0, page), pages - 1);
  return { rows: top.slice(p * size, p * size + size), page: p, pages };
}

export type SettingGroup = 'general' | 'pairing' | 'messages' | 'payments' | 'committee' | 'privacy' | 'app' | 'page' | 'gate';
/** The settings page's groups, in the change request's table order (section 6); TENANTS-ANSWERS-A-2690 added the resident page and
 * invitation group and the gate's limits and timeouts. */
export const SETTING_GROUPS: readonly SettingGroup[] = ['general', 'pairing', 'messages', 'payments', 'committee', 'privacy', 'app', 'page', 'gate'];

/** The group of a setting key. */
export function groupOf(key: string): SettingGroup {
  const head = key.split('.')[0];
  if (head === 'site' || head === 'structure') return 'general';
  if (head === 'pairing') return 'pairing';
  if (head === 'messages' || head === 'inquiries') return 'messages';
  if (head === 'payments') return 'payments';
  if (head === 'committee') return 'committee';
  if (head === 'privacy' || head === 'retention') return 'privacy';
  if (head === 'page' || head === 'invite') return 'page';
  if (head === 'gate') return 'gate';
  return 'app';
}

/** An integer field's raw text against the setting's range (0 also when the setting takes 0 as off / never / none). */
export function intValid(spec: Pick<TenantsSettingSpec, 'min' | 'max' | 'zero_ok'>, raw: string): boolean {
  if (!/^\d+$/.test(raw.trim())) return false;
  const n = Number(raw);
  if (spec.zero_ok && n === 0) return true;
  return (spec.min == null || n >= spec.min) && (spec.max == null || n <= spec.max);
}
