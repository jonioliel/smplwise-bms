/**
 * PAGE-ACCESS-2770: the page and recorder choice of a user or a role (`/access/page-access`, routers/page_access.py;
 * docs/changes/PAGE-ACCESS-2770-CONTRACT.md). The shapes copy the server's models (smplwise/wire/page_access.py) name by name.
 */
import { api, get, path, post, put } from './client';

export type SubjectKind = 'user' | 'role';
export type PageMode = 'perm' | 'only' | 'except';
export interface RecorderLine {
  live: boolean;
  rec: boolean;
  exp: boolean;
}
/** The mark on a card. `limited` false: a system administrator, whom no choice limits. */
export interface PageAccessMark {
  kind: SubjectKind;
  id: string;
  mode: PageMode;
  open: number;
  recordings: boolean;
  views: number;
  recorders: 'all' | 'list';
  limited: boolean;
}
export interface PageAccessChoice {
  mode: PageMode;
  open: string[];
  closed: string[];
  home: string;
  views: string[];
}
export interface RecorderChoice {
  mode: 'all' | 'list';
  all: RecorderLine;
  each: Record<string, RecorderLine>;
}
/** `other`: the cameras without a recorder (no name). `in_place`: what the person's location lets in, before the recorder limit. */
export interface RecorderSource {
  id: string;
  name: string | null;
  model: string | null;
  cameras: number;
  in_place: number;
}
export interface PageAccessDocument {
  subject: { kind: SubjectKind; id: string; name: string; admin: boolean; roles: { id: string; name: string; scope_name: string; choice: boolean }[] };
  /** There is a saved choice; false: the roles decide, or the permissions alone. */
  own: boolean;
  access: PageAccessChoice;
  recorders: RecorderChoice;
  /** Pages and recorders that came after the choice was saved, until somebody saves it again. */
  new_pages: string[];
  new_recorders: string[];
  permissions_any: string[];
  permissions_installation: string[];
  sources: RecorderSource[];
  views: { id: string; name: string; cameras: number; shared: boolean }[];
  /** 0 = no saved choice. */
  revision: number;
  updated_at: string | null;
  updated_by: string | null;
  can_edit: boolean;
  can_add_permission: boolean;
}
export interface PageAccessBody {
  access: PageAccessChoice;
  recorders: RecorderChoice;
  revision: number;
}

export const listPageAccess = () => get<{ subjects: PageAccessMark[]; revision: number }>('access/page-access');
export const getPageAccess = (kind: SubjectKind, id: string) => get<PageAccessDocument>(path`access/page-access/${kind}/${id}`);
export const putPageAccess = (kind: SubjectKind, id: string, body: PageAccessBody) => put<PageAccessDocument>(path`access/page-access/${kind}/${id}`, body);
/** Back to what the roles decide, or to the permissions alone. */
export const clearPageAccess = (kind: SubjectKind, id: string) => api<PageAccessDocument>(path`access/page-access/${kind}/${id}`, { method: 'DELETE' });
export const addPagePermissions = (kind: SubjectKind, id: string, pages: string[]) =>
  post<{ added: string[]; document: PageAccessDocument }>(path`access/page-access/${kind}/${id}/permissions`, { pages });
