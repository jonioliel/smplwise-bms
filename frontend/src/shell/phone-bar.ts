/**
 * SHIFT-NAV-2820 (owner 2026-12-24): the phone's bottom menu shows the first areas of the user's own order and "עוד", which opens the rest;
 * the installation may ask for every area in one row instead (הגדרות › כללי › אפשרויות נייד, `ui.mobile` menu_one_row). Pure.
 */
export const BAR_AREAS = 5;

/** The areas of the bar and the ones behind "עוד". One area too many stays in the bar: "עוד" would take the very place it needs. */
export function splitBar<T>(areas: readonly T[], oneRow: boolean): { bar: T[]; more: T[] } {
  if (oneRow || areas.length <= BAR_AREAS + 1) return { bar: [...areas], more: [] };
  return { bar: areas.slice(0, BAR_AREAS), more: areas.slice(BAR_AREAS) };
}
