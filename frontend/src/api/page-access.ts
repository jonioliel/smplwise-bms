/**
 * PAGE-ACCESS-2770: the page and recorder choice of a user or a role (`/access/page-access`, routers/page_access.py;
 * docs/changes/PAGE-ACCESS-2770-CONTRACT.md). The shapes are the server's own models (generated from smplwise/wire/page_access.py): a key the
 * server renames or drops is a compile error here.
 */
import { api, get, path, post, put } from './client';
import type { PageAccessAdded, PageAccessChoice, PageAccessDocument, PageAccessList, PageAccessMark, PageAccessSettings, RecorderChoice } from './generated/wire-page-access';

export type { PageAccessDocument, PageAccessMark, RecorderSource } from './generated/wire-page-access';
export type SubjectKind = PageAccessMark['kind'];
/** What is saved; `revision` 0 = there was no saved choice. */
export interface PageAccessBody {
  access: PageAccessChoice;
  recorders: RecorderChoice;
  revision: number;
}

export const listPageAccess = () => get<PageAccessList>('access/page-access');
export const getPageAccess = (kind: SubjectKind, id: string) => get<PageAccessDocument>(path`access/page-access/${kind}/${id}`);
export const putPageAccess = (kind: SubjectKind, id: string, body: PageAccessBody) => put<PageAccessDocument>(path`access/page-access/${kind}/${id}`, body);
/** ALARM-PAGES-2830: what closing the two alarm pages takes away, for everybody whose pages are chosen. */
export const putPageAccessSettings = (body: PageAccessSettings) => put<PageAccessSettings>('access/page-access/settings', body);
/** Back to what the roles decide, or to the permissions alone. */
export const clearPageAccess = (kind: SubjectKind, id: string) => api<PageAccessDocument>(path`access/page-access/${kind}/${id}`, { method: 'DELETE' });
export const addPagePermissions = (kind: SubjectKind, id: string, pages: string[]) =>
  post<PageAccessAdded>(path`access/page-access/${kind}/${id}/permissions`, { pages });
