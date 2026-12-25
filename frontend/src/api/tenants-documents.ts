/**
 * DOCUMENTS-OFFICE-2820: the management's routes of documents for residents (contract: docs/changes/TENANT-DOCUMENTS-2820.md). Every change
 * carries the document's `revision` and answers with the document as it is now; a publication and a new version carry the preview's
 * one-time `token`, so the same request sent again (an answer that was lost) gives the document it already made.
 */
import { api, apiBlob, get, patch, path, post, query } from './client';
import { dispositionName, saveBlob } from './download';
import type {
  TenantDocument as WireDocument, TenantDocumentCompose as DocumentCompose, TenantDocumentDetail, TenantDocumentFile as DocumentFile, TenantDocumentFileAdded, TenantDocumentList,
  TenantDocumentMissing, TenantDocumentMissingPerson as DocumentMissingPerson, TenantDocumentPreview as DocumentPreview, TenantDocumentRemindPreview as DocumentRemindPreview,
  TenantDocumentVersion, TenantMessageComposeFloor as DocumentComposeFloor,
} from './generated/wire-tenants-documents';

export type { DocumentCompose, DocumentComposeFloor, DocumentFile, DocumentMissingPerson, DocumentPreview, DocumentRemindPreview, TenantDocumentDetail, TenantDocumentMissing, TenantDocumentVersion };
/** `counted_from`: the version from which `done` counts; `audience_gone`: how many places of the audience the building no longer has. */
export type TenantDocument = WireDocument & { counted_from?: number; audience_gone?: number };
export type DocumentKind = TenantDocument['kind'];
/** Who sees a document. `roles` narrows further; the screen offers none and keeps those a document has. */
export type DocumentAudience = Omit<TenantDocument['audience'], 'roles'> & { roles?: string[] };

export type DocumentPreviewInput = { building_id: string; title: string; audience: DocumentAudience; notify: boolean } | { document_id: string; notify: boolean };
interface DocumentPublishInput { building_id: string; file_id: string; title: string; kind: DocumentKind; audience: DocumentAudience; ask_read: boolean; notify: boolean; token: string }
interface DocumentVersionInput { revision: number; file_id: string; what_changed: string; ask_again: boolean; notify: boolean; token: string }
interface DocumentPatch { revision: number; title?: string; kind?: DocumentKind; audience?: DocumentAudience; ask_read?: boolean; whole_building?: true }

export const documentsCompose = (buildingId?: string) => get<DocumentCompose>(`tenants/documents/compose${query({ building_id: buildingId })}`);
export const documentsList = (q: { building_id: string; kind?: DocumentKind; state?: TenantDocument['state']; offset: number; limit: number }) => get<TenantDocumentList>(`tenants/documents${query(q)}`);
export const documentDetail = (id: string) => get<TenantDocumentDetail>(path`tenants/documents/${id}`);
export const documentMissing = (id: string, offset: number, limit: number) => get<TenantDocumentMissing>(path`tenants/documents/${id}/missing` + query({ offset, limit }));

/** The server answers after it has turned the pages into pictures, so a long file takes a while; `signal` gives the upload up. */
export function uploadDocumentFile(buildingId: string, file: File, signal?: AbortSignal): Promise<TenantDocumentFileAdded> {
  const form = new FormData();
  form.append('file', file, file.name);
  return api<TenantDocumentFileAdded>(`tenants/documents/files${query({ building_id: buildingId })}`, { method: 'POST', body: form, signal });
}
export const documentPreview = (input: DocumentPreviewInput) => post<DocumentPreview>('tenants/documents/preview', input);
export const publishDocument = (input: DocumentPublishInput) => post<TenantDocumentDetail>('tenants/documents', input);
export const changeDocument = (id: string, change: DocumentPatch) => patch<TenantDocumentDetail>(path`tenants/documents/${id}`, change);
export const publishVersion = (id: string, input: DocumentVersionInput) => post<TenantDocumentDetail>(path`tenants/documents/${id}/versions`, input);
export const documentRemindPreview = (id: string) => post<DocumentRemindPreview>(path`tenants/documents/${id}/remind/preview`);
export const remindDocument = (id: string, revision: number, token: string) => post<TenantDocumentDetail>(path`tenants/documents/${id}/remind`, { revision, token });
export const hideDocument = (id: string, revision: number) => post<TenantDocumentDetail>(path`tenants/documents/${id}/hide`, { revision });
export const showDocument = (id: string, revision: number) => post<TenantDocumentDetail>(path`tenants/documents/${id}/show`, { revision });
export const deleteDocument = (id: string, revision: number) => api<TenantDocumentDetail>(path`tenants/documents/${id}` + query({ revision }), { method: 'DELETE' });
export const restoreDocument = (id: string, revision: number) => post<TenantDocumentDetail>(path`tenants/documents/${id}/restore`, { revision });

/** An earlier version alone; `confirm` repeats its number, after the screen has asked twice. */
export const deleteVersion = (id: string, n: number, revision: number) => api<TenantDocumentDetail>(path`tenants/documents/${id}/versions/${n}` + query({ revision, confirm: n }), { method: 'DELETE' });
export const restoreVersion = (id: string, n: number, revision: number) => post<TenantDocumentDetail>(path`tenants/documents/${id}/versions/${n}/restore`, { revision });

export const documentPage = async (id: string, version: number, page: number): Promise<Blob> => (await apiBlob(path`tenants/documents/${id}/versions/${version}/pages/${page}`)).blob;
/** The original file, through the browser's own download. */
export async function downloadDocument(id: string, version: number, name: string): Promise<void> {
  const r = await apiBlob(path`tenants/documents/${id}/versions/${version}/file`);
  saveBlob(r.blob, dispositionName(r.headers.get('Content-Disposition'), name || 'document.pdf'));
}
