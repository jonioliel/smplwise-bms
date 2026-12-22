/** Saved views (live review F3): a named set of cameras with a cols × rows layout that opens the live wall or the
 * kiosk. Personal views belong to their owner; shared views need rbac.assign and are visible to everyone. */
import { del, get, path, post, put } from './client';
import type * as Wire from './generated/wire-views';
import { viewLimit } from '../shell/page-gate';

/* The wire shapes are the backend's response models (smplwise_vms/backend/smplwise/wire/views.py), generated into
 * ./generated/wire-views.ts: a field the server renames or drops is a compile error here (code review 07:F8 step 2). */
export type SavedView = Wire.SavedViewRow;

export interface ViewBody {
  name: string;
  cameras: string[];
  cols: number;
  rows: number;
  shared: boolean;
  kiosk: boolean;
}

/** PAGE-ACCESS-2770: a person who was given certain saved views gets those only - in the list, on the wall and in the kiosk alike. */
export const listViews = async (): Promise<Wire.SavedViewList> => {
  const all = await get<Wire.SavedViewList>('views');
  const only = viewLimit();
  return only ? { ...all, views: all.views.filter((v) => only.includes(v.id)) } : all;
};
export const createView = (body: ViewBody) => post<SavedView>('views', body);
export const updateView = (id: string, body: ViewBody) => put<SavedView>(path`views/${id}`, body);
export const deleteView = (id: string) => del(path`views/${id}`);

/** CAMWALL-SCALE-2590 (owner 08.12): a view holds up to this many cameras; the kiosk page up to 8 x 6. */
export const MAX_VIEW_CAMERAS = 200;
export const VIEW_COLS = [1, 2, 3, 4, 5, 6, 7, 8] as const;
export const VIEW_ROWS = [1, 2, 3, 4, 5, 6] as const;

/** Where a view opens: the wall keeps its automatic layout; the kiosk takes cols × rows per page. CAMWALL-SCALE-2590: by the view's id - the
 * screen reads the cameras from the server (a view of 120 cameras is not 120 ids in the address, and an edit reaches an open kiosk). */
export const wallHref = (v: Pick<SavedView, 'id'>) => `#/live/wall?view=${encodeURIComponent(v.id)}`;
export const kioskHref = (v: Pick<SavedView, 'id'>) => `#/kiosk/all?view=${encodeURIComponent(v.id)}`;
