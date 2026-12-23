import { tr } from '../i18n/msg/electricity';

const KIND: Record<string, string> = { apartment: tr('דירה'), shop: tr('חנות'), office: tr('משרד'), storage: tr('מחסן'), parking: tr('חניה'), vacant: tr('יחידה') };

/** METERS-EASY-CONNECT-2780: a unit as people say it - its kind and its number ("משרד 7"); a label that is words already stands alone. */
export function unitName(kind: string | null, label: string): string {
  return /\p{L}{2,}/u.test(label) ? label : `${kindName(kind)} ${label}`;
}

/** METER-CONTROL-2780: the word for a kind of units, to group by; a kind the building named itself is its own word. */
export const kindName = (kind: string | null): string => KIND[kind ?? ''] ?? (kind && !/^[a-z_]+$/.test(kind) ? kind : tr('יחידה'));
