/**
 * CAMWALL-SCALE-2590 part 2 (owner 08.12, a site of 120+ cameras on three recorders): the wall's and the kiosk's camera filter - by
 * recorder, by area (the floor a camera is placed on in the maps) and by a name search. Pure logic: unit-tested without a page.
 */

export interface WallFilter {
  /** recorder id; '' = every recorder */
  recorder: string;
  /** floor id (CameraList.floors); '' = every area */
  area: string;
  /** free text: every word must appear in the camera's name, alias or recorder name */
  query: string;
}

export const NO_FILTER: WallFilter = { recorder: '', area: '', query: '' };

interface FilterCamera {
  name: string;
  alias?: string | null;
  recorder_id: string;
  recorder_name?: string | null;
  floor_ids?: string[];
}

/** Lower case, no Hebrew points / cantillation, single spaces - so "מצלמה" finds "מַצלֵמָה" and "Lobby" finds "lobby". */
export function normalizeText(s: string): string {
  return s.normalize('NFKD').replace(/[\u0300-\u036f\u0591-\u05c7]/g, '').toLocaleLowerCase().replace(/\s+/g, ' ').trim();
}

export function matchesQuery(c: FilterCamera, query: string): boolean {
  const words = normalizeText(query).split(' ').filter(Boolean);
  if (!words.length) return true;
  const hay = normalizeText(`${c.name} ${c.alias ?? ''} ${c.recorder_name ?? ''}`);
  return words.every((w) => hay.includes(w));
}

export function filterActive(f: WallFilter): boolean {
  return !!(f.recorder || f.area || f.query.trim());
}

/** The cameras that pass every part of the filter, in the wall's own order. */
export function filterWallCameras<T extends FilterCamera>(cams: readonly T[], f: WallFilter): T[] {
  return cams.filter((c) => (!f.recorder || c.recorder_id === f.recorder) && (!f.area || (c.floor_ids ?? []).includes(f.area)) && matchesQuery(c, f.query));
}

/** The search box is offered from this many cameras on (a small site needs no search). */
export const SEARCH_FROM = 13;

/** The kiosk address of a filter: references (recorder / area id, the words), never a list of camera ids. */
export function filterParams(f: WallFilter): URLSearchParams {
  const p = new URLSearchParams();
  if (f.recorder) p.set('recorder', f.recorder);
  if (f.area) p.set('area', f.area);
  if (f.query.trim()) p.set('q', f.query.trim());
  return p;
}

export function filterFromParams(p: URLSearchParams): WallFilter {
  return { recorder: (p.get('recorder') ?? '').trim(), area: (p.get('area') ?? '').trim(), query: (p.get('q') ?? '').slice(0, 80) };
}
