// UNIT-TYPES-2780: the unit types as the server sends them (services/tenants/gate_unit_names.py BUILTIN), for the mocked specs of the
// tenants screens, and `named()` - it gives every unit of a mocked answer what the server adds to it: its type and its name.

interface Words { he: string; en: string; ar: string; ru: string }
export interface MockType { key: string; base: string; builtin: boolean; icon: string; one: Words; many: Words; own: Record<string, { one: string; many: string }>; units: number; revision: number }

const w = (he: string, en: string, ar: string, ru: string): Words => ({ he, en, ar, ru });
const builtin = (key: string, base: string, icon: string, one: Words, many: Words): MockType => ({ key, base, builtin: true, icon, one, many, own: {}, units: 0, revision: 0 });

export const NEUTRAL = { one: w('יחידה', 'Unit', 'وحدة', 'Помещение'), many: w('יחידות', 'Units', 'وحدات', 'Помещения') };
export const BUILTIN: readonly MockType[] = [
  builtin('apartment', 'apartment', 'home', w('דירה', 'Apartment', 'شقة', 'Квартира'), w('דירות', 'Apartments', 'شقق', 'Квартиры')),
  builtin('unit', 'apartment', 'door', NEUTRAL.one, NEUTRAL.many),
  builtin('shop', 'shop', 'shop', w('חנות', 'Shop', 'متجر', 'Магазин'), w('חנויות', 'Shops', 'متاجر', 'Магазины')),
  builtin('office', 'office', 'building', w('משרד', 'Office', 'مكتب', 'Офис'), w('משרדים', 'Offices', 'مكاتب', 'Офисы')),
  builtin('floor', 'office', 'floor', w('קומה', 'Floor', 'طابق', 'Этаж'), w('קומות', 'Floors', 'طوابق', 'Этажи')),
  builtin('room', 'apartment', 'bed', w('חדר', 'Room', 'غرفة', 'Номер'), w('חדרים', 'Rooms', 'غرف', 'Номера')),
  builtin('storage', 'storage', 'box', w('מחסן', 'Storeroom', 'مخزن', 'Кладовая'), w('מחסנים', 'Storerooms', 'مخازن', 'Кладовые')),
  builtin('parking', 'parking', 'car', w('חניה', 'Parking', 'موقف', 'Парковка'), w('חניות', 'Parking spaces', 'مواقف', 'Парковки')),
];
export const ICONS = ['home', 'building', 'shop', 'floor', 'bed', 'box', 'car', 'door', 'cup', 'medical', 'book', 'star'];

/** A type the administrator added: without a translation every language holds the Hebrew. */
export function ownType(key: string, one: string, many: string, base = 'apartment', icon = 'door', en?: [string, string]): MockType {
  return {
    key, base, builtin: false, icon, one: { he: one, en: en?.[0] ?? one, ar: one, ru: one }, many: { he: many, en: en?.[1] ?? many, ar: many, ru: many },
    own: { he: { one, many }, ...(en ? { en: { one: en[0], many: en[1] } } : {}) }, units: 0, revision: 1,
  };
}

/** GET /tenants/unit-types. */
export const unitTypes = (types: readonly MockType[] = BUILTIN, over: Record<string, unknown> = {}) => ({ types, icons: ICONS, can_manage: true, limits: { types: 60, name: 24 }, ...over });

/** A unit's name as the server writes it: its type's word and its label (`null`: the neutral word). */
export function nameOf(type: string | null, label: string, types: readonly MockType[] = BUILTIN): Words {
  const one = types.find((t) => t.key === type)?.one ?? NEUTRAL.one;
  return { he: `${one.he} ${label}`, en: `${one.en} ${label}`, ar: `${one.ar} ${label}`, ru: `${one.ru} ${label}` };
}

const KINDS = ['apartment', 'shop', 'office', 'storage', 'parking', 'vacant'];

/**
 * A copy of a mocked answer in which every unit carries what the server sends since UNIT-TYPES-2780: a row with a unit's `kind` and
 * `label` gets its `type` and `unit_name`; a row that names a unit by `unit_label` (or by `unit`, a label) gets `unit_name`. Rows that
 * have them already stay as they are. `fallback`: the type of a row that has only a label.
 */
export function named<T>(value: T, fallback: string | null = 'apartment', types: readonly MockType[] = BUILTIN): T {
  const walk = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(walk);
    if (!v || typeof v !== 'object') return v;
    const o = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)])) as Record<string, unknown>;
    if (o.unit_name) return o;
    const kind = typeof o.kind === 'string' && KINDS.includes(o.kind) ? o.kind : '';
    const type = 'type' in o && (typeof o.type === 'string' || o.type === null) ? (o.type as string | null) : kind && kind !== 'vacant' ? kind : fallback;
    if (kind && typeof o.label === 'string') return { ...o, type, unit_name: nameOf(type, o.label, types) };
    const label = [o.unit_label, o.unit].find((x) => typeof x === 'string' && x) as string | undefined;
    return label ? { ...o, unit_name: nameOf(type, label, types) } : o;
  };
  return walk(value) as T;
}
