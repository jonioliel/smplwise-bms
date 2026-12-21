/**
 * TENANTS-COMMITTEE-SCREEN-2740: the calls of the "committee and permissions" tab (routers/tenants_committee.py; design
 * docs/changes/CR-TENANTS-1B-2740.md section 5.4). Every route answers the uniform 404 while the module is off; a building this user may
 * not open is "not found". The committee settings are saved through the module's own settings route (PUT /tenants/settings, each key's
 * owner decides); the add-member picker reads the building's cards through the residents' search (a POST: a name is never in an address).
 */
import { api, get, patch, path, post, query } from '../api/client';
import type {
  TenantCommitteeActivity, TenantCommitteeMemberAnswer, TenantCommitteeView,
} from '../api/generated/wire-tenants-committee';
import type { TenantsResidentsPage } from '../api/generated/wire-tenants-residents';
import { saveTenantsSettings } from '../api/tenants';

export type {
  TenantCommitteeActivityRow, TenantCommitteeMember, TenantCommitteePhone, TenantCommitteeSetting, TenantCommitteeView,
} from '../api/generated/wire-tenants-committee';

export type Capacity = 'chair' | 'treasurer' | 'member';

export const committeeView = (buildingId?: string) =>
  get<TenantCommitteeView>('tenants/committee' + (buildingId ? query({ building_id: buildingId }) : ''));
export const committeeActivity = (buildingId: string, offset: number, limit: number) =>
  get<TenantCommitteeActivity>('tenants/committee/activity' + query({ building_id: buildingId, offset, limit }));
export const addMember = (buildingId: string, cardId: string, capacity: Capacity) =>
  post<TenantCommitteeMemberAnswer>('tenants/committee/members', { building_id: buildingId, card_id: cardId, capacity });
export const changeMember = (memberId: string, revision: number, change: { state?: 'active' | 'suspended'; capacity?: Capacity }) =>
  patch<TenantCommitteeMemberAnswer>(path`tenants/committee/members/${memberId}`, { revision, ...change });
export const endMember = (memberId: string, revision: number) =>
  api<TenantCommitteeMemberAnswer>(path`tenants/committee/members/${memberId}` + query({ revision }), { method: 'DELETE' });
export const approvePhone = (memberId: string, deviceId: string) =>
  post<TenantCommitteeMemberAnswer>(path`tenants/committee/devices/${deviceId}/approve`, { member_id: memberId });
export const revokePhone = (memberId: string, deviceId: string) =>
  post<TenantCommitteeMemberAnswer>(path`tenants/committee/devices/${deviceId}/revoke`, { member_id: memberId });

/** The building's current cards matching `q` (a name or a unit), for the add-member picker. */
export const findCards = (buildingId: string, q: string, limit: number) =>
  post<TenantsResidentsPage>(path`tenants/buildings/${buildingId}/cards/search`, { q, status: 'current', offset: 0, limit });

/** Save one committee setting: a building's own value for a per-building key, else the installation value (every building). */
export function saveCommitteeSetting(revision: number, buildingId: string, key: string, value: unknown, perBuilding: boolean) {
  return saveTenantsSettings(perBuilding ? { revision, buildings: { [buildingId]: { [key]: value } } } : { revision, values: { [key]: value } });
}
