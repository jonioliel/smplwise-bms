/**
 * ENTRY-SLIM-2860: the part of api/media-players.ts that the first screen needs, in the entry chunk. The rest of that module stays out of it
 * (scripts/lazy-tags-check.mjs, NOT_IN_ENTRY): a module of the entry chunk imports from here, every other one from ./media-players.
 */
import { del, get, post, put } from './client';
import { isApi } from './session';
import { lazyAdapter } from './demo-load';
import type { PlayerKind, PlayerDevice, MergeSuggestion, MediaGroup, GroupPreset, GroupRecord, PlayersAdapter } from './media-players';

/** The kinds the players tab and the groups tab render (the default of `list`). */
export const PLAYER_KINDS: readonly PlayerKind[] = ['speaker', 'player', 'receiver', 'group'];

export const NON_PHYSICAL_KINDS: readonly PlayerKind[] = ['session', 'virtual_group', 'service'];

const enc = encodeURIComponent;

const qs = (q: Record<string, string | undefined>) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) if (v) p.set(k, v);
  const s = p.toString();
  return s ? `?${s}` : '';
};

/** Accepts `[...]` or `{ [key]: [...] }`. */
export const rows = <T>(r: unknown, key: string): T[] => (Array.isArray(r) ? (r as T[]) : (((r as Record<string, unknown> | null)?.[key] as T[] | undefined) ?? []));

export const httpPlayers: PlayersAdapter = {
  status: () => get('multimedia/status'),
  list: (q = {}) => get(`multimedia/devices${qs({ kind: (q.kind ?? PLAYER_KINDS).join(','), floor: q.floor, area: q.area, q: q.q, state: q.state })}`),
  get: (key) => get(`multimedia/devices/${enc(key)}`),
  command: (key, body) => post(`multimedia/devices/${enc(key)}/commands`, body),
  upNext: (key) => get(`multimedia/devices/${enc(key)}/up-next`),
  library: (key, kind, offset, all) => get(`multimedia/devices/${enc(key)}/library${qs({ kind, offset: offset ? String(offset) : undefined, all: all ? '1' : undefined })}`),
  groups: async () => rows<MediaGroup>(await get<unknown>('multimedia/groups'), 'groups'),
  join: (body) => post('multimedia/groups/join', body),
  leave: (body) => post('multimedia/groups/leave', body),
  groupVolume: (leader, body) => post(`multimedia/groups/${enc(leader)}/volume`, body),
  // the server's record is `{id, status: queued | waiting | done, done, items: [{device_key, name, area_name, will, outcome, level?, volume_outcome?}]}`:
  // it is final only when `done` says so (a `waiting` record still has rooms to read back)
  groupRecord: async (id) => {
    const r = await get<{ id?: string; bulk_id?: string; status?: string; done?: boolean; items?: GroupRecord['members']; members?: GroupRecord['members'] }>(`devices/actions/${enc(id)}`);
    return { bulk_id: r.bulk_id ?? r.id ?? id, status: r.done === true || r.status === 'done' ? 'done' : 'running', members: r.items ?? r.members ?? [] };
  },
  presets: async () => rows<GroupPreset>(await get<unknown>('multimedia/groups/presets'), 'presets'),
  createPreset: (body) => post('multimedia/groups/presets', body),
  savePreset: (id, body, base_revision) => put(`multimedia/groups/presets/${enc(id)}`, { ...body, base_revision }),
  deletePreset: (id, base) => del(`multimedia/groups/presets/${enc(id)}?base_revision=${base}`),
  applyPreset: (id, body) => post(`multimedia/groups/presets/${enc(id)}/apply`, body),
  favourites: () => get('multimedia/favourites'),
  saveFavourites: (c, base_revision) => put('multimedia/favourites', { ...c, base_revision }),
  pausePreview: (scope, id) => get(`multimedia/actions/preview${qs({ scope, id, kind: 'players_pause' })}`),
  pauseRun: (scope, id, client_request_id, expires_at) => post('multimedia/actions', { scope, id, kind: 'players_pause', confirmed: true, client_request_id, expires_at }),
  suggestions: async () => rows<MergeSuggestion>(await get<unknown>('multimedia/admin/suggestions'), 'suggestions'),
  nonPhysical: () => get(`multimedia/admin/devices${qs({ kind: NON_PHYSICAL_KINDS.join(',') })}`),
  queue: (key, offset) => get(`multimedia/devices/${enc(key)}/queue${qs({ offset: offset !== undefined ? String(offset) : undefined })}`),
  queueEdit: (key, body) => post(`multimedia/devices/${enc(key)}/queue`, body),
  browse: (key, type, q, offset) => get(`multimedia/devices/${enc(key)}/browse${qs({ type, q: q?.trim() || undefined, offset: offset ? String(offset) : undefined })}`),
  maConnection: () => get('multimedia/admin/ma-connection'),
  saveMaConnection: (body) => put('multimedia/admin/ma-connection', body),
  testMaConnection: () => post('multimedia/admin/ma-connection/test', {}),
};

/** CR-MOCKS-LAZY-2436 (review 07:F2): the mock (./media-players-mock.ts) is fetched on the first demo call - with a backend it is never
 * loaded. Each call reads the mock's current store (`playersMock()`), as before. */
const demoPlayers = lazyAdapter<PlayersAdapter>(() => import('./media-players-mock').then((m) => m.playersMock()), {});

/** The adapter in force: HTTP with a backend, the mock otherwise (same selector as CR-015's `media()`). */
export const players = (): PlayersAdapter => (isApi() ? httpPlayers : demoPlayers);

export const isPlaying = (d: Pick<PlayerDevice, 'live'>): boolean => d.live.power === 'on' && d.live.play === 'playing';
