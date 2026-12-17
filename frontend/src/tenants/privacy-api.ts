/**
 * TENANTS-PRIVACY-2690: the calls of the privacy tab (routers/tenants_privacy.py; design docs/changes/CR-TENANTS-2690.md 5.7-5.9).
 * Every route answers the uniform 404 while the module is off; a request of a building this user does not manage is "not found".
 */
import { apiBlob, get, path, post, query } from '../api/client';
import { dispositionName, saveBlob } from '../api/download';
import type { TenantPrivacyRecorded, TenantPrivacyRequestOne, TenantPrivacyRequests, TenantRetention } from '../api/generated/wire-tenants-privacy';
import type { BehalfKind } from './privacy-behalf-logic';

export type { TenantPrivacyRequest, TenantRetention } from '../api/generated/wire-tenants-privacy';

export type PrivacyFilter = 'open' | 'all';
export type DeclineReason = 'not_verified' | 'records_kept' | 'duplicate' | 'other';

export const privacyRequests = (filter: PrivacyFilter) => get<TenantPrivacyRequests>('tenants/privacy/requests' + (filter === 'open' ? query({ state: 'open' }) : ''));
export const fulfilRequest = (requestId: string, revision: number, confirm?: string) =>
  post<TenantPrivacyRequestOne>(path`tenants/privacy/requests/${requestId}/fulfil`, { revision, ...(confirm ? { confirm } : {}) });
export const declineRequest = (requestId: string, revision: number, reason: DeclineReason) =>
  post<TenantPrivacyRequestOne>(path`tenants/privacy/requests/${requestId}/decline`, { revision, reason });
export const retentionView = () => get<TenantRetention>('tenants/privacy/retention');
/** TENANTS-PRIVACY-ON-BEHALF: record a resident's request on their behalf (logged under this user; another manager carries it out).
 * `existing`: the open request of that kind was the answer - nothing new was recorded. */
export const recordRequest = (cardId: string, kind: BehalfKind) => post<TenantPrivacyRecorded>('tenants/privacy/requests', { card_id: cardId, kind });

/** The ready copy as a file, saved through the browser's own download (the server logs and audits it before it leaves). */
export async function saveCopy(requestId: string): Promise<void> {
  const r = await apiBlob(path`tenants/privacy/requests/${requestId}/copy`, { method: 'POST' });
  saveBlob(r.blob, dispositionName(r.headers.get('Content-Disposition'), 'resident-data.json'));
}
