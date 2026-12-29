import type { MeterPlace } from '../api/generated/wire-consumption';
import type { SubAreaRef } from '../api/sub-areas';
import { tr } from '../i18n/msg/electricity';

const KIND: Record<string, string> = { apartment: tr('דירה'), shop: tr('חנות'), office: tr('משרד'), storage: tr('מחסן'), parking: tr('חניה'), vacant: tr('יחידה') };

/** METERS-EASY-CONNECT-2780: a unit as people say it - its kind and its number ("משרד 7"); a label that is words already stands alone. */
export function unitName(kind: string | null, label: string): string {
  return /\p{L}{2,}/u.test(label) ? label : `${kindName(kind)} ${label}`;
}

/** METER-CONTROL-2780: the word for a kind of units, to group by; a kind the building named itself is its own word. */
export const kindName = (kind: string | null): string => KIND[kind ?? ''] ?? (kind && !/^[a-z_]+$/.test(kind) ? kind : tr('יחידה'));

interface Placed {
  place?: MeterPlace | null;
  area_id?: string | null;
  area_name: string | null;
  sub_area?: SubAreaRef | null;
}
/** METERS-EASY-CONNECT-2780: where a meter is shown - its unit, the shared meters of its floor, or without a place the area of its device.
 * METERS-RATIO-2790: the water pages say it with the same words. */
export function spotOf(m: Placed): { id: string | null; name: string | null } {
  const p = m.place;
  if (!p) return { id: m.area_id ?? null, name: m.area_name };
  return p.unit_id && p.unit_label ? { id: `unit:${p.unit_id}`, name: unitName(p.unit_kind, p.unit_label) } : { id: `shared:${p.floor_id}`, name: tr('משותף') };
}
/** FLOOR-SUBAREAS-2850: the sub-area a meter is listed under - of the room it is shown in, so a meter that has a place of its own is in none. */
export const subAreaOf = (m: Placed): SubAreaRef | null => (m.place ? null : (m.sub_area ?? null));
/** What the search knows about where a meter is: its place, and the area of its device also when it has a place. */
export const spotText = (m: Placed): string => [...new Set([spotOf(m).name, m.area_name])].filter(Boolean).join(' ').toLowerCase();
