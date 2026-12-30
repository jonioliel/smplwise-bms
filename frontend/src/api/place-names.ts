/**
 * RENAME-PLACES-2860: a name of our own for a floor or a room of the home system, kept here only. Nothing is written to the home system, and one step
 * gives its name back. A sub-area is ours already (api/sub-areas.ts), so it has one name.
 */
import { get, path, put } from './client';
import type * as Wire from './generated/wire-place-names';

export type PlaceName = Wire.PlaceName;
/** What the window can name. */
export type PlaceKind = PlaceName['kind'] | 'sub_area';
/** `name` null: the home system's again. `map_name`: what the map had, when a change is taken back; without it the map takes `name`. */
interface PlaceNameChange {
  name: string | null;
  with_map: boolean;
  map_name?: string;
}

export const getPlaceName = (kind: PlaceName['kind'], id: string) => get<PlaceName>(path`place-names/${kind}/${id}`);
export const givePlaceName = (kind: PlaceName['kind'], id: string, change: PlaceNameChange) => put<PlaceName>(path`place-names/${kind}/${id}`, change);
