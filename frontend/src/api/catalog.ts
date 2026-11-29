/**
 * Catalogue data source: the backend when a session exists, otherwise the demo fixtures (static
 * preview / design review). Screens call these helpers instead of touching fixtures directly.
 */
import { del, get, patch, path, post, put, query, upload, api, apiUrl } from './client';
import { isApi } from './session';
import type { Building, Floor, Site, SitesResponse } from './types';
import { demoBuildings, demoSites } from '../fixtures/catalog';
import { demoFloors } from '../fixtures/demo';

export interface CatalogTree {
  source: 'api' | 'demo';
  sites: Site[];
  canCreateSite: boolean;
}

function demoTree(): CatalogTree {
  const sites: Site[] = demoSites.map((s, i) => ({
    id: s.id,
    name: s.name,
    address: s.address,
    timezone: 'Asia/Jerusalem',
    sort_order: i,
    updated_at: '',
    buildings: demoBuildings
      .filter((b) => b.siteId === s.id)
      .map((b, j) => ({
        id: b.id,
        site_id: s.id,
        name: b.name,
        sort_order: j,
        updated_at: '',
        floors: b.floors.map((f, k) => {
          const df = demoFloors.find((x) => x.id === f.id);
          return {
            id: f.id,
            building_id: b.id,
            name: f.name,
            level: -k,
            sort_order: k,
            ha_area_id: null,
            has_plan: f.hasPlan,
            published_version_id: f.hasPlan ? `demo-${f.id}` : null,
            plan_width_px: df?.planWidth ?? null,
            plan_height_px: df?.planHeight ?? null,
            draft_version_id: null,
            anchor_count: f.cameras + f.entities,
            camera_count: f.cameras,
            updated_at: '',
          } satisfies Floor;
        }),
      })),
  }));
  return { source: 'demo', sites, canCreateSite: true };
}

export async function loadTree(): Promise<CatalogTree> {
  if (!isApi()) return demoTree();
  const res = await get<SitesResponse>('sites?tree=true');
  return { source: 'api', sites: res.sites, canCreateSite: res.can_create_site };
}

export const createSite = (body: { name: string; address?: string }) => post<Site>('sites', body);
export const updateSite = (id: string, body: Partial<Pick<Site, 'name' | 'address' | 'sort_order'>>) => patch<Site>(path`sites/${id}`, body);
export const deleteSite = (id: string) => del(path`sites/${id}`);
export const createBuilding = (siteId: string, body: { name: string }) => post<Building>(path`sites/${siteId}/buildings`, body);
export const updateBuilding = (id: string, body: Partial<Pick<Building, 'name' | 'sort_order' | 'is_shared'>>) => patch<Building>(path`buildings/${id}`, body);
export const deleteBuilding = (id: string) => del(path`buildings/${id}`);
export const createFloor = (buildingId: string, body: { name: string; level: number }) => post<Floor>(path`buildings/${buildingId}/floors`, body);
export const updateFloor = (id: string, body: Partial<Pick<Floor, 'name' | 'level' | 'sort_order'>>) => patch<Floor>(path`floors/${id}`, body);

/** SYNOPTIC-HA-2310: the home-system mapping rows, keyed by the platform's id -> our floor (layer 1: one row per platform floor;
 * layer 2: per-area override, `floor_id: null` = taken off every floor by hand). Only rows of floors the caller may read. */
export type HomeLinks = Omit<import('./generated/wire-catalog').CatalogHomeLinks, 'buildings'> & {
  /** MAPPING-ASSIST-2330: area -> building rows of the home's site level (an area put in a building where none of our floors fits). */
  buildings?: import('./generated/wire-catalog').CatalogHomeLinks['buildings'];
};
export type AreaLinkMode = 'include' | 'exclude' | 'auto';
export const getHomeLinks = () => get<HomeLinks>('home-links');
/** One floor's edit: its platform floors (whole list) and per-area modes; answers the rows after the change. */
export const putHomeLink = (floorId: string, body: { ha_floor_ids?: string[]; areas?: Record<string, AreaLinkMode>; clear_ha_floors?: boolean }) => put<HomeLinks>(path`floors/${floorId}/home-link`, body);
export const deleteFloor = (id: string, force = false) => del(path`floors/${id}` + query({ force: force || undefined }));

/** R1 (0.1.67): photos of sites and buildings. */
export function uploadImage(kind: 'site' | 'building', id: string, file: File) {
  const form = new FormData();
  form.append('file', file, file.name);
  return upload<Site | Building>(`${kind}s/${id}/image`, form);
}
export const deleteImage = (kind: 'site' | 'building', id: string) => api<Site | Building>(`${kind}s/${id}/image`, { method: 'DELETE' });
export const imageSrc = (url: string) => apiUrl(url.replace(/^api\/v1\//, ''));

/** Find a floor (with its building and site) in a loaded tree. */
export function findFloor(tree: CatalogTree, floorId: string): { site: Site; building: Building; floor: Floor } | null {
  for (const site of tree.sites) {
    for (const building of site.buildings ?? []) {
      const floor = (building.floors ?? []).find((f) => f.id === floorId);
      if (floor) return { site, building, floor };
    }
  }
  return null;
}

export function firstFloor(tree: CatalogTree): Floor | null {
  for (const site of tree.sites) for (const building of site.buildings ?? []) for (const floor of building.floors ?? []) return floor;
  return null;
}

/** Where the map's floor entry (`#/explore/floors/f0`, the "מפת קומה" tab, the start screen) opens: the installation's
 * default floor (`map.default_floor`) when it is in THIS user's tree, otherwise the user's first readable floor. The
 * setting never grants access - a floor the user may not read is simply not in their tree - and one that was deleted is
 * cleared by the server, so a stale id falls back the same way. */
export function entryFloor(tree: CatalogTree, defaultFloorId?: string | null): Floor | null {
  const preferred = defaultFloorId ? findFloor(tree, defaultFloorId)?.floor : undefined;
  return preferred ?? firstFloor(tree);
}
