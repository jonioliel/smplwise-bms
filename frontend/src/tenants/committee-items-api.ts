/**
 * TENANTS-COMMITTEE-SCHEDULES-UI-2750: the calls of the schedule-values panel (routers/tenants_committee_items.py, row
 * TENANTS-COMMITTEE-SCHEDULES-2740). Reading needs `tenants.committee.expose` or `tenants.committee.approve` on the building (or the
 * schedules view); exposing, changing a bound, pausing and withdrawing need `expose`, deciding and a manager's undo need `approve` - each
 * write behind the server's step-up guard, which the API client turns into the shell's step-up dialog and one retry (api/client.ts). A
 * building this user may not open is "not found"; the whole family answers the uniform 404 while the module is off.
 */
import { api, get, patch, path, post, query } from '../api/client';
import type {
  TenantCommitteeCandidates, TenantCommitteeChangeAnswer, TenantCommitteeItemAnswer, TenantCommitteeItems,
  TenantCommitteePreview,
} from '../api/generated/wire-tenants-committee-items';
import type { DeclineReason, ValueField } from './committee-items-logic';

export type {
  TenantCommitteeCandidate, TenantCommitteeChange, TenantCommitteeItem, TenantCommitteePreview,
} from '../api/generated/wire-tenants-committee-items';

interface BoundBody { building_id: string; schedule_id: string; slot_index: number; field: ValueField; min: number; max: number; step: number }
interface ExposeBody extends BoundBody { name_he: string; name_en: string; base_revision: string; relay_ack?: boolean }
interface ItemChange {
  revision: number; min?: number; max?: number; step?: number; name_he?: string; name_en?: string; paused?: boolean;
  /** Row TENANTS-COMMITTEE-SCHEDULES-WIDEN-RELAY-ACK-2750: the relay confirmation of a wider bound, sent only once the server asked. */
  relay_ack?: boolean;
}

export const listItems = (buildingId: string) => get<TenantCommitteeItems>('tenants/committee/items' + query({ building_id: buildingId }));
export const listCandidates = (buildingId: string) =>
  get<TenantCommitteeCandidates>('tenants/committee/items/candidates' + query({ building_id: buildingId }));
export const previewItem = (body: BoundBody) => post<TenantCommitteePreview>('tenants/committee/items/preview', body);
export const exposeItem = (body: ExposeBody) => post<TenantCommitteeItemAnswer>('tenants/committee/items', body);
export const changeItem = (itemId: string, body: ItemChange) => patch<TenantCommitteeItemAnswer>(path`tenants/committee/items/${itemId}`, body);
export const withdrawItem = (itemId: string, revision: number) =>
  api<TenantCommitteeItemAnswer>(path`tenants/committee/items/${itemId}` + query({ revision }), { method: 'DELETE' });
export const approveChange = (changeId: string, confirmLowering: boolean) =>
  post<TenantCommitteeChangeAnswer>(path`tenants/committee/changes/${changeId}/approve`, { confirm_lowering: confirmLowering });
export const declineChange = (changeId: string, reason: DeclineReason) =>
  post<TenantCommitteeChangeAnswer>(path`tenants/committee/changes/${changeId}/decline`, { reason });
export const undoChange = (changeId: string, confirmLowering: boolean) =>
  post<TenantCommitteeChangeAnswer>(path`tenants/committee/changes/${changeId}/undo`, { confirm_lowering: confirmLowering });
