import { sameValue } from '../components/shared-edit';

/** LOST-EDITS-REST-2830: what one press changes on a person's card of the home interface's administration (null = all the rooms / categories). */
export interface PolicyEdit {
  default_interface?: string;
  may_switch?: boolean;
  home_only?: boolean;
  kiosk?: boolean;
  kiosk_area_id?: string | null;
  rooms?: string[] | null;
  modules?: string[] | null;
  guests?: boolean;
  building_id?: string | null;
}

/** The body of the save: only what really changes, each with the value it was pressed on. null = there is nothing to save. */
export function policyChange(row: PolicyEdit, press: PolicyEdit): { changes: PolicyEdit; was: PolicyEdit } | null {
  const keys = (Object.keys(press) as (keyof PolicyEdit)[]).filter((k) => !sameValue(press[k], row[k]));
  const of = (v: PolicyEdit): PolicyEdit => Object.fromEntries(keys.map((k) => [k, v[k] ?? null])) as PolicyEdit;
  return keys.length ? { changes: of(press), was: of(row) } : null;
}
