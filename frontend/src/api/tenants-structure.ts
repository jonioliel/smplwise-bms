/**
 * TENANTS-STRUCT-2690: the structure editor's routes (routers/tenants_structure.py) against the add-on backend. Types are the generated
 * wire types (api/generated/wire-tenants-structure.ts). Every write answers the stored structure (`structure`), so the screen redraws
 * from one answer. The wizard and the floor copy run twice: a dry run (`apply: false`) and the apply of exactly that dry run, with
 * its `revision` and `plan` (the server refuses a plan the building no longer gives). The file import sends the file's bytes as the
 * body; its preview never carries a full phone number. Without a backend (the static demo) the module is off and nothing is called.
 */
import { api, apiBlob, get, patch, path, post, query } from './client';
import type {
  TenantsFloorAdded, TenantsFloorRemoved, TenantsImportApplied, TenantsImportPreview, TenantsStructureEditor, TenantsStructurePlan,
  TenantsUnitAnswer, TenantsUnitRemoved,
} from './generated/wire-tenants-structure';
import type { TenantsSummary } from './generated/wire-tenants';

export type {
  TenantsEditorFloor, TenantsFloorAdded, TenantsFloorRemoved, TenantsImportApplied, TenantsImportPreview, TenantsImportRow, TenantsPlanFloor, TenantsPlanUnit,
  TenantsStructureEditor, TenantsStructurePlan, TenantsUnitAnswer, TenantsUnitRemoved, TenantUnit,
} from './generated/wire-tenants-structure';
export type { TenantsBuilding, TenantsSummary } from './generated/wire-tenants';

export type UnitKind = 'apartment' | 'shop' | 'office' | 'storage' | 'parking' | 'vacant'; // TENANTS-UNIT-KIND-PARKING-2740: + parking
export type Numbering = 'run' | 'floor' | 'keep';

/** The quick start: `per_floor` units on every floor, exceptions per floor, floors to add to the tree, the numbering. UNIT-TYPES-2780: a
 * unit's type is an exception's `type`, else the floor's or the building's default (the server's). */
export interface WizardInput {
  per_floor: number;
  numbering?: Numbering;
  start?: number;
  add_floors?: { level: number; name: string }[];
  exceptions?: { floor_id?: string | null; level?: number | null; count: number; type?: string }[];
}

interface PlanToken {
  revision: string;
  plan: string;
}

/** The buildings this user may read, with the site kind (CORE's summary route; the screen offers its buildings). */
export const structureBuildings = () => get<TenantsSummary>('tenants/summary');

export const structureEditor = (buildingId: string) => get<TenantsStructureEditor>(path`tenants/buildings/${buildingId}/structure/editor`);

export const structureWizard = (buildingId: string, input: WizardInput, apply?: PlanToken) =>
  post<TenantsStructurePlan>(path`tenants/buildings/${buildingId}/structure/wizard`, { ...input, apply: !!apply, ...(apply ?? {}) });

export const addTreeFloor = (buildingId: string, name: string, level: number) =>
  post<TenantsFloorAdded>(path`tenants/buildings/${buildingId}/floors`, { name, level });

/** Remove an empty floor this screen added to the tree (any other floor is removed in the site tree: 409). */
export const removeTreeFloor = (floorId: string) => api<TenantsFloorRemoved>(path`tenants/floors/${floorId}`, { method: 'DELETE' });

/** A unit at the end of a floor, of the floor's (or the building's) default type; without a label it takes the floor's last label with a
 * letter (23 -> 23א). */
export const addUnit = (floorId: string, label?: string) => post<TenantsUnitAnswer>('tenants/units', { floor_id: floorId, ...(label ? { label } : {}) });

export interface UnitChange {
  label?: string;
  /** UNIT-TYPES-2780: what the unit is called (a key of GET tenants/unit-types), and whether it is vacant (it keeps its type) */
  type?: string;
  vacant?: boolean;
  entrance?: string;
  sort_order?: number;
  floor_id?: string;
  /** TENANTS-PAY-BY-SIZE-2730: hundredths of a square metre; null clears the area */
  area_centi?: number | null;
}
export const changeUnit = (unitId: string, revision: number, change: UnitChange) =>
  patch<TenantsUnitAnswer>(path`tenants/units/${unitId}`, { revision, ...change });

/** Remove a unit; one that holds cards is refused unless `moveTo` names another unit of the building (its cards move there first). */
/** `customerLeaves`: somebody saw whose unit it is, and said that his stay there ends (CUSTOMER-REVIEW-2790). */
export const removeUnit = (unitId: string, revision: number, moveTo?: string, customerLeaves = false) =>
  api<TenantsUnitRemoved>(path`tenants/units/${unitId}` + query({ revision, move_to: moveTo ?? null, customer_leaves: customerLeaves || null }), { method: 'DELETE' });

export const mergeUnit = (unitId: string, revision: number, into: string, intoRevision: number, label?: string) =>
  post<TenantsUnitAnswer>(path`tenants/units/${unitId}/merge`, { revision, into, into_revision: intoRevision, ...(label ? { label } : {}) });

export const copyFloor = (fromFloorId: string, toFloorIds: string[], apply?: PlanToken) =>
  post<TenantsStructurePlan>('tenants/units/copy-floor', { from_floor_id: fromFloorId, to_floor_ids: toFloorIds, apply: !!apply, ...(apply ?? {}) });

const RAW = { 'Content-Type': 'application/octet-stream' };

/** Read a CSV or Excel file against the building: what it will create and which rows are wrong. Nothing is stored. UNIT-TYPES-2780:
 * `kinds` answers the type words nobody knew ({word: a type or `vacant`}). */
export const importPreview = (buildingId: string, file: Blob, floorWord: string, kinds: Readonly<Record<string, string>> = {}) =>
  api<TenantsImportPreview>('tenants/import/preview' + query({
    building_id: buildingId, floor_word: floorWord, kind_map: Object.keys(kinds).length ? JSON.stringify(kinds) : null }), { method: 'POST', body: file, headers: RAW });

/** TENANTS-IMPORT-TEMPLATE-2740: the import's template for the building - every column the import reads, named in `lang`, and one
 * sample row it accepts as it is. The server writes the file from the importer's own column names (no list here). */
export const importTemplate = async (buildingId: string, format: 'xlsx' | 'csv', lang: 'he' | 'en'): Promise<Blob> =>
  (await apiBlob('tenants/import/template' + query({ building_id: buildingId, format, lang }))).blob;

/** Write exactly a preview (once, by its author); refused when the building or its cards changed since. */
export const importApply = (planId: string) => post<TenantsImportApplied>('tenants/import/apply', { plan_id: planId });
