/** ENTRY-BUDGET-2830: the demo fixtures as the sites tree of api/catalog.ts; fetched only where no session answers. */
import type { Floor, Site } from './types';
import type { CatalogTree } from './catalog';
import { demoBuildings, demoSites } from '../fixtures/catalog';
import { demoFloors } from '../fixtures/demo';

export function demoTree(): CatalogTree {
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
