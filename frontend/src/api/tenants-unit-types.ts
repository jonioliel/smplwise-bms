/**
 * UNIT-TYPES-2780 (docs/changes/UNIT-TYPES-2780.md): the routes of the unit types (routers/tenants_unit_types.py) - the types an
 * installation has and what they are called, the type of a new unit per building and per floor, and the change of many units at once.
 * Types are the generated wire types. Without a backend (the static demo) the module is off and nothing is called.
 */
import { api, get, patch, path, post, put, query } from './client';
import type { TenantUnitTypes, TenantUnitTypeSaved, TenantUnitsTyped } from './generated/wire-tenants-unit-types';
import type { TenantsStructureEditor } from './generated/wire-tenants-structure';

export type { TenantUnitType, TenantUnitTypes, TenantUnitTypeSaved } from './generated/wire-tenants-unit-types';

export type UnitBase = 'apartment' | 'shop' | 'office' | 'storage' | 'parking';
/** The words of a type in a language other than Hebrew (each language optional). */
export type OtherNames = Partial<Record<'en' | 'ar' | 'ru', { one: string; many: string }>>;
export interface UnitTypeInput { name: string; plural: string; base: UnitBase; icon: string; names: OtherNames }

export const unitTypes = () => get<TenantUnitTypes>('tenants/unit-types');
export const addUnitType = (input: UnitTypeInput) => post<TenantUnitTypeSaved>('tenants/unit-types', input);
export const changeUnitType = (key: string, revision: number, input: Partial<UnitTypeInput>) =>
  patch<TenantUnitTypeSaved>(path`tenants/unit-types/${key}`, { revision, ...input });
/** Remove an added type; its units take `replaceWith` (needed while any unit has it). */
export const removeUnitType = (key: string, revision: number, replaceWith?: string) =>
  api<TenantUnitTypeSaved>(path`tenants/unit-types/${key}` + query({ revision, replace_with: replaceWith || null }), { method: 'DELETE' });

/** The type of a new unit: of the building and / or of floors (null: none; what is not named stays). */
export const setTypeDefaults = (buildingId: string, body: { building?: string | null; floors?: Record<string, string | null> }) =>
  put<TenantsStructureEditor>(path`tenants/buildings/${buildingId}/unit-type-defaults`, body);

/** One type and / or the vacant state for many units of a building. */
export const typeUnits = (unitIds: string[], change: { type?: string; vacant?: boolean }, revision: string) =>
  post<TenantUnitsTyped>('tenants/units/type', { unit_ids: unitIds, ...change, revision });
