/**
 * TENANTS-FILE-2690: the calls of the resident file and the apartment file (routers/tenants_file.py; design docs/changes/CR-TENANTS-2690.md
 * sections 2.1, 6, 7.3, 13 "Resident file"). Every route answers the uniform 404 while the module is off, for a card or unit of a building
 * this caller may not read, and for a part this caller does not see. A reveal and an export are logged by the server before they answer.
 */
import { apiBlob, get, path, post, query } from '../api/client';
import { dispositionName, saveBlob } from '../api/download';
import type { TenantFile, TenantFilePage, TenantFileReveal, TenantUnitFile } from '../api/generated/wire-tenants-file';
import type { FileScope, PartId, Who } from './file-logic';

export const cardFile = (cardId: string) => get<TenantFile>(path`tenants/cards/${cardId}/file`);
export const unitFile = (unitId: string) => get<TenantUnitFile>(path`tenants/units/${unitId}/file`);

export interface PartQuery {
  offset: number;
  limit: number;
  who?: Who;
}

/** One page of a part of the resident file (`scope` card) or of the apartment file (`scope` unit). */
export const filePart = (scope: FileScope, id: string, part: PartId, q: PartQuery) =>
  get<TenantFilePage>((scope === 'card' ? path`tenants/cards/${id}/file/${part}` : path`tenants/units/${id}/file/${part}`)
    + query({ offset: q.offset, limit: q.limit, ...(q.who && q.who !== 'all' ? { who: q.who } : {}) }));

/** Show a hidden value of the access part (the server writes its activity and audit rows first; nothing is stored before the door phase). */
export const revealHidden = (cardId: string, value: 'code') => post<TenantFileReveal>(path`tenants/cards/${cardId}/file/reveal`, { value });

/** The file as CSV through the browser's own download (the server writes `file.exported` before the file leaves). */
export async function exportFile(scope: FileScope, id: string, lang: 'he' | 'en'): Promise<void> {
  const base = scope === 'card' ? path`tenants/cards/${id}/file/export` : path`tenants/units/${id}/file/export`;
  const r = await apiBlob(base + query({ lang }));
  saveBlob(r.blob, dispositionName(r.headers.get('Content-Disposition'), scope === 'card' ? 'resident-file.csv' : 'apartment-file.csv'));
}
