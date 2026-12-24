/**
 * DOCUMENTS-OFFICE-2820: the management's routes of documents for residents (contract: docs/changes/TENANT-DOCUMENTS-2820.md). Every change
 * carries the document's `revision` and answers with the document as it is now; a publication and a new version carry the preview's
 * one-time `token`, so the same request sent again (an answer that was lost) gives the document it already made.
 */
import { api, apiBlob, get, patch, path, post, query } from './client';
import { dispositionName, saveBlob } from './download';
import type { UnitWords } from '../i18n/unit-name';

export type DocumentKind = 'rules' | 'minutes' | 'guide';
export type DocumentState = 'published' | 'hidden' | 'deleted';
export type DocumentReceipts = 'names' | 'counts' | 'small' | 'none';

export interface DocumentAudience { rule: string; floors: string[]; units: string[]; roles?: string[] }

export interface DocumentComposeUnit { id: string; label: string; kind: string; cards: number; type?: string | null; unit_name?: UnitWords | null }
export interface DocumentComposeFloor { id: string; name: string; level: number; units: DocumentComposeUnit[] }
export interface DocumentCompose {
  buildings: { id: string; name: string; site_name: string }[];
  building_id: string | null;
  rules: string[];
  kinds: DocumentKind[];
  floors: DocumentComposeFloor[] | null;
  limits: { title: number; what_changed: number; max_bytes: number; max_pages: number; types: string[] };
  defaults: { ask_read: boolean; notify: boolean };
  author: 'management' | 'committee' | null;
  /** false: this caller reads the documents of the building and publishes none */
  may_publish: boolean;
}

/** An uploaded file that no document uses yet: its uploader's only, until `expires_at`. */
export interface DocumentFile { id: string; name: string; kind: 'pdf' | 'image'; bytes: number; pages: number; expires_at: string }

export interface DocumentWaEstimate { count: number; mapped: boolean; minutes: number | null; share_pct: number; urgent: boolean; late: boolean }
export interface DocumentNotReached { reason: string; n: number }
export interface DocumentPreview {
  building_id: string;
  people: number;
  units: number;
  in_app: number;
  message: { title: string; body: string; in_app: number; by_whatsapp: number; not_reached: DocumentNotReached[]; whatsapp: DocumentWaEstimate } | null;
  token: string;
}

export interface TenantDocument {
  id: string;
  building_id: string;
  title: string;
  kind: DocumentKind;
  audience: DocumentAudience;
  floor_names: string[];
  unit_labels: string[];
  state: DocumentState;
  version: number;
  pages: number;
  published_at: string;
  ask_read: boolean;
  author: 'management' | 'committee';
  receipts: DocumentReceipts;
  people: number;
  opened: number | null;
  read: number | null;
  counted: 'read' | 'opened';
  done: number | null;
  reminders: number;
  reminded_at: string | null;
  deleted_at: string | null;
  purge_at: string | null;
  may_change: boolean;
  revision: number;
}
export interface TenantDocumentVersion { n: number; published_at: string; what_changed: string; ask_again: boolean; pages: number; file_name: string; bytes: number; state: 'ready' | 'waiting' | 'failed' }
export interface TenantDocumentDetail { document: TenantDocument; versions: TenantDocumentVersion[]; may_remind: boolean; reminders_left: number }
export interface TenantDocumentList { documents: TenantDocument[]; total: number; offset: number; limit: number; kinds: Partial<Record<DocumentKind, number>> }

export interface DocumentMissingPerson { card_id: string; name: string; unit: string; unit_name: UnitWords | null; state: 'not_opened' | 'opened' | 'no_app' }
export interface TenantDocumentMissing { people: DocumentMissingPerson[]; total: number | null; offset: number; limit: number; receipts: DocumentReceipts }
export interface DocumentRemindPreview { missing: number; in_app: number; by_whatsapp: number; not_reached: DocumentNotReached[]; whatsapp: DocumentWaEstimate; reminders_left: number; token: string }

export type DocumentPreviewInput = { building_id: string; title: string; audience: DocumentAudience; notify: boolean } | { document_id: string; notify: boolean };
export interface DocumentPublishInput { building_id: string; file_id: string; title: string; kind: DocumentKind; audience: DocumentAudience; ask_read: boolean; notify: boolean; token: string }
export interface DocumentVersionInput { revision: number; file_id: string; what_changed: string; ask_again: boolean; notify: boolean; token: string }
export interface DocumentPatch { revision: number; title?: string; kind?: DocumentKind; audience?: DocumentAudience; ask_read?: boolean }

export const documentsCompose = (buildingId?: string) => get<DocumentCompose>(`tenants/documents/compose${query({ building_id: buildingId })}`);
export const documentsList = (q: { building_id: string; kind?: DocumentKind; state?: DocumentState; offset: number; limit: number }) => get<TenantDocumentList>(`tenants/documents${query(q)}`);
export const documentDetail = (id: string) => get<TenantDocumentDetail>(path`tenants/documents/${id}`);
export const documentMissing = (id: string, offset: number, limit: number) => get<TenantDocumentMissing>(path`tenants/documents/${id}/missing` + query({ offset, limit }));

/** The server answers after it has turned the pages into pictures, so a long file takes a while; `signal` gives the upload up. */
export function uploadDocumentFile(buildingId: string, file: File, signal?: AbortSignal): Promise<{ file: DocumentFile }> {
  const form = new FormData();
  form.append('file', file, file.name);
  return api<{ file: DocumentFile }>(`tenants/documents/files${query({ building_id: buildingId })}`, { method: 'POST', body: form, signal });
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

export const documentPage = async (id: string, version: number, page: number): Promise<Blob> => (await apiBlob(path`tenants/documents/${id}/versions/${version}/pages/${page}`)).blob;
/** The original file, through the browser's own download. */
export async function downloadDocument(id: string, version: number, name: string): Promise<void> {
  const r = await apiBlob(path`tenants/documents/${id}/versions/${version}/file`);
  saveBlob(r.blob, dispositionName(r.headers.get('Content-Disposition'), name || 'document.pdf'));
}
