/**
 * UNMAPPED-2610 (owner plan 2026-12-07 item 10): "found but not yet mapped" - `GET /setup/unmapped` (system.configure at the
 * installation) merges what the modules' candidate lists found that no module uses yet; `PUT /setup/unmapped/ignored` ignores / restores
 * items. "Add as..." reuses each module's own call (its own permission check and audit): an electricity or water meter, a generator, a
 * door (the module's single-relay suggestion); a home device without an area and a temperature sensor open their module's screen, where
 * the choice (the area, the unit) is made. The pure helpers below are what tests/unit-unmapped-2610.spec.ts checks.
 * Without a backend (the demo / design mode) the answers come from api/unmapped-demo.ts.
 */
import { get, post, put } from './client';
import { isApi } from './session';
import type { UnmappedIgnored, UnmappedItem, UnmappedList } from './generated/wire-unmapped';

export type Unmapped = UnmappedList;
export type FoundItem = UnmappedItem;
export const KINDS = ['meter', 'water_meter', 'generator', 'door', 'device', 'temperature'] as const;
export type FoundKind = (typeof KINDS)[number];
export const ROWS_PER_PAGE = 8;
export const UNMAPPED_HREF = '#/system/unmapped';

/** How an item is added: `call` = one request from this screen; `open` = the module's screen (a choice is needed there). */
export interface AddWay { how: 'call' | 'open'; href: string }
const MODULE_HREF: Record<FoundKind, string> = {
  meter: '#/infra/electricity/meters',
  water_meter: '#/infra/water/meters',
  generator: '#/infra/generator/live',
  door: '#/system/setup',
  device: '#/devices/areas/unassigned',
  temperature: '#/infra/temperature',
};

export function addWay(item: Pick<FoundItem, 'kind' | 'suggestion'>): AddWay {
  const kind = item.kind as FoundKind;
  const href = MODULE_HREF[kind] ?? '#/system/setup';
  if (kind === 'meter' || kind === 'water_meter' || kind === 'generator') return { how: 'call', href };
  if (kind === 'door' && item.suggestion) return { how: 'call', href };
  return { how: 'open', href };
}

export async function loadUnmapped(): Promise<Unmapped> {
  if (!isApi()) return (await import('./unmapped-demo')).demoUnmapped(); // the demo store loads on demand (CR-MOCKS-LAZY-2436)
  return get<Unmapped>('setup/unmapped');
}

export async function setIgnored(keys: string[], ignored: boolean): Promise<UnmappedIgnored> {
  if (!isApi()) return (await import('./unmapped-demo')).demoSetIgnored(keys, ignored);
  return put<UnmappedIgnored>('setup/unmapped/ignored', { keys, ignored });
}

/** "Add as..." through the module's own call; resolves when the module took it. Only for `addWay(item).how === 'call'`. */
export async function addItem(item: FoundItem): Promise<void> {
  if (!isApi()) return (await import('./unmapped-demo')).demoAdd(item.key);
  const name = item.name.slice(0, 80);
  if (item.kind === 'meter') await post('energy/meters', { source_ref: item.ref, display_name: name });
  else if (item.kind === 'water_meter') await post('infra/water/meters', { source_ref: item.ref, display_name: name });
  else if (item.kind === 'generator') await post('generator/devices', { ha_device_id: item.ref, name });
  else if (item.kind === 'door' && item.suggestion) await put(`intercom/door-map/${encodeURIComponent(item.ref)}`, { station_id: item.suggestion.station_id, relay: item.suggestion.relay });
  else throw new Error(`no direct add for ${item.kind}`);
}

/** The rows the list shows: one kind or all, the ignored ones only when asked; the server's order (by kind, then name). */
export function visibleItems(items: readonly FoundItem[], kind: FoundKind | 'all', showIgnored: boolean): FoundItem[] {
  return items.filter((i) => (kind === 'all' || i.kind === kind) && i.ignored === showIgnored);
}

/** 1-based page count and the rows of `page` (clamped). */
export function pageOf<T>(rows: readonly T[], page: number, per: number): { rows: T[]; page: number; pages: number } {
  const pages = Math.max(1, Math.ceil(rows.length / per));
  const at = Math.min(Math.max(1, Math.floor(page) || 1), pages);
  return { rows: rows.slice((at - 1) * per, at * per), page: at, pages };
}

/** The counts of a list that holds every item (the demo store): per kind from the items themselves, nothing cut. */
export function withCounts(doc: Unmapped): Unmapped {
  const counts = KINDS.map((kind) => {
    const mine = doc.items.filter((i) => i.kind === kind);
    return { kind, open: mine.filter((i) => !i.ignored).length, ignored: mine.filter((i) => i.ignored).length, truncated: false };
  });
  return { ...doc, counts, open: counts.reduce((n, c) => n + c.open, 0), ignored: counts.reduce((n, c) => n + c.ignored, 0) };
}

/** After an add or an ignore, the list as it will read until the next load: the item gone (added) or flagged (ignored / restored).
 * Review fixes (Fable 09.12, finding 15): the server's counts cover items beyond the ones it sent (a cut kind), so they are moved by
 * the items that changed - never recounted from the shown list. */
export function applyLocal(doc: Unmapped, keys: readonly string[], change: 'added' | 'ignored' | 'restored'): Unmapped {
  const hit = new Set(keys);
  const changed = doc.items.filter((i) => hit.has(i.key));
  const items = change === 'added' ? doc.items.filter((i) => !hit.has(i.key)) : doc.items.map((i) => (hit.has(i.key) ? { ...i, ignored: change === 'ignored' } : i));
  const counts = doc.counts.map((c) => {
    let { open, ignored } = c;
    for (const i of changed) {
      if (i.kind !== c.kind) continue;
      if (change === 'added') {
        if (i.ignored) ignored -= 1;
        else open -= 1;
      } else if (change === 'ignored' && !i.ignored) {
        open -= 1;
        ignored += 1;
      } else if (change === 'restored' && i.ignored) {
        open += 1;
        ignored -= 1;
      }
    }
    return { ...c, open: Math.max(0, open), ignored: Math.max(0, ignored) };
  });
  return { ...doc, items, counts, open: counts.reduce((n, c) => n + c.open, 0), ignored: counts.reduce((n, c) => n + c.ignored, 0) };
}

/** The kinds whose open items the server cut (it sent the first ones only), in the order the list shows: one kind or all. */
export function truncatedKinds(doc: Unmapped, kind: FoundKind | 'all'): string[] {
  return doc.counts.filter((c) => c.truncated && (kind === 'all' || c.kind === kind)).map((c) => c.kind);
}
