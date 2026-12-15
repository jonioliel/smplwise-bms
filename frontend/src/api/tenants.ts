/**
 * TENANTS-CORE-2690: the operator routes of the Tenant Relations core (routers/tenants.py) against the add-on backend. Types are the
 * generated wire types. Read-mostly here: the screens of this row read the summary, a building's picture and a unit's cards, and the
 * settings page reads and changes the settings. A list never carries a full phone number (the server masks it). Without a backend (the
 * static demo) the module is off and nothing is called.
 */
import { get, put } from './client';
import type { TenantCardList, TenantsSettings, TenantsStructure, TenantsSummary } from './generated/wire-tenants';

export type { TenantCard, TenantCardList, TenantFloor, TenantUnit, TenantsSettingSpec, TenantsSettings, TenantsStructure, TenantsSummary } from './generated/wire-tenants';

const id = (v: string) => encodeURIComponent(v);

export const tenantsSummary = () => get<TenantsSummary>('tenants/summary');
export const tenantsStructure = (buildingId: string) => get<TenantsStructure>(`tenants/buildings/${id(buildingId)}/structure`);
export const tenantsUnitCards = (unitId: string) => get<TenantCardList>(`tenants/units/${id(unitId)}/cards`);

export const tenantsSettings = () => get<TenantsSettings>('tenants/settings');
/** A change: `values` at the installation, `buildings` {id: {key: value or null = back to the installation value}}, `switches`. */
export interface TenantsSettingsChange {
  revision: number;
  values?: Record<string, unknown>;
  buildings?: Record<string, Record<string, unknown>>;
  switches?: Partial<Record<'enabled' | 'gate_enabled' | 'gate_prefix' | 'gate_browser', unknown>>;
}
export const saveTenantsSettings = (change: TenantsSettingsChange) => put<TenantsSettings>('tenants/settings', change);
