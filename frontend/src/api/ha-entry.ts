/**
 * ENTRY-SLIM-2860: the part of api/ha.ts that the first screen needs, in the entry chunk. The rest of that module stays out of it
 * (scripts/lazy-tags-check.mjs, NOT_IN_ENTRY): a module of the entry chunk imports from here, every other one from ./ha.
 */
import { openReconnectingSocket, wsUrl, type SocketEnv } from './reconnecting-socket';
import type { MediaLive } from './media-screens';
import { anyPageOpen } from '../shell/page-gate';
import type { HaEntity, HaSyncState, EntityPushListener, HaPush, CameraStatus } from './ha';

export const entityPushListeners = new Set<EntityPushListener>();

/** performance.now() of the last push per entity (a push that landed before a waiter started is not missed). */
export const lastEntityPush = new Map<string, number>();

let liveSockets = 0;

/** True while at least one push socket is connected. */
export function haPushLive(): boolean {
  return liveSockets > 0;
}

function notePush(e: HaEntity): void {
  const at = performance.now();
  lastEntityPush.set(e.entity_id, at);
  for (const fn of Array.from(entityPushListeners)) {
    try {
      fn(e, at);
    } catch {
      /* a listener's own failure never stops the others */
    }
  }
}

/** PAGE-ACCESS-2770: the pages the push belongs to (the server's page table, `/ha/ws`). What the shell itself listens to (a running cast, an alarm
 * panel) needs no push for a person none of whose pages is one of these. */
export const PUSH_PAGES = [
  '#/devices/building', '#/devices/synoptic', '#/devices/schedules', '#/devices/automations', '#/home', '#/security/alarm', '#/explore/sites', '#/explore/floors/f0',
  '#/multimedia/screens', '#/multimedia/players', '#/multimedia/groups', '#/multimedia/cast', '#/system/multimedia', '#/system/entities', '#/system/security/alarm', '#/system/security/manage',
] as const;

/** Subscribe to entity state pushes scoped to what the user may see; returns a stop function.
 * CR-SOCKETS-2439 (07:F6): the shared reconnecting socket (api/reconnecting-socket.ts) with this socket's HOMELIVE-295 timings kept
 * (SILENT_MS, CONNECT_MS, WATCHDOG_MS; back-off 2 s .. 30 s; no reconnect after 4401 / 4403) - now with a small jitter on the back-off
 * and a retry after a constructor that throws. `haPushLive()` counts the OPEN sockets as before. `env`: tests only.
 * MAP-LIVE-STATE-2820 `forMap`: the floor map's subscription - the server lets in also who sees a map and no device state (the wall role),
 * and such a socket carries the map's messages alone. */
export function subscribeHa(onMessage: (m: HaPush) => void, onSocket?: (connected: boolean) => void, env?: SocketEnv, forMap = false): () => void {
  if (!anyPageOpen(...PUSH_PAGES)) return () => undefined; // PAGE-ACCESS-2770: the server refuses him this push
  let counted = false;
  const uncount = () => {
    if (!counted) return;
    counted = false;
    liveSockets = Math.max(0, liveSockets - 1);
  };
  const stop = openReconnectingSocket({
    url: wsUrl(forMap ? 'ha/ws?for=map' : 'ha/ws'),
    env,
    maxDelayMs: 30_000,
    silentMs: SILENT_MS,
    connectMs: CONNECT_MS,
    watchdogMs: WATCHDOG_MS,
    finalClose: (code) => code === 4403 || code === 4401,
    onOpen: () => {
      if (!counted) {
        counted = true;
        liveSockets++;
      }
      onSocket?.(true);
    },
    onDown: () => {
      uncount();
      onSocket?.(false);
    },
    onMessage: (data) => {
      // LOWS-FRONTEND-2550 (review FC-09): only a malformed frame is ignored; an error thrown by the screen's own handler is no longer
      // swallowed with it (a bug in a live handler looked like "live updates stopped", with no console line)
      let m: { type: string; payload: Record<string, unknown> };
      try {
        m = JSON.parse(data) as typeof m;
      } catch {
        return; // a malformed frame
      }
      if (!m || typeof m !== 'object') return;
      try {
        if (m.type === 'entity_state_changed') {
          // the command listeners first (LAT1): a toggle confirms in the same tick the push lands, before the screen's own refetch
          notePush(m.payload.entity as HaEntity);
          onMessage({ type: 'entity_state_changed', entity: m.payload.entity as HaEntity });
        }
        else if (m.type === 'ha_sync_state') onMessage({ type: 'ha_sync_state', connected: Boolean(m.payload.connected) });
        else if (m.type === 'heartbeat') onMessage({ type: 'heartbeat', sync: m.payload.sync as HaSyncState });
        else if (m.type === 'structure_changed')
          onMessage({ type: 'structure_changed', reason: String(m.payload.reason ?? ''), last_registry_at: (m.payload.last_registry_at as string | null) ?? null });
        else if (m.type === 'schedules_changed') onMessage({ type: 'schedules_changed' });
        else if (m.type === 'automations_changed') onMessage({ type: 'automations_changed', kinds: Array.isArray(m.payload?.kinds) ? (m.payload.kinds as unknown[]).map(String) : [], ids: Array.isArray(m.payload?.ids) ? (m.payload.ids as unknown[]).map(String) : [] });
        else if (m.type === 'media_state') onMessage({ type: 'media_state', device_key: String(m.payload.device_key ?? ''), entity_id: String(m.payload.entity_id ?? ''), live: m.payload.live as unknown as MediaLive });
        else if (m.type === 'media_devices_changed') onMessage({ type: 'media_devices_changed', reason: String(m.payload?.reason ?? '') });
        else if (m.type === 'media_groups_changed') onMessage({ type: 'media_groups_changed' });
        else if (m.type === 'cast_sessions_changed') onMessage({ type: 'cast_sessions_changed', reason: String(m.payload?.reason ?? '') });
        else if (m.type === 'camera_health_changed') onMessage({ type: 'camera_health_changed', cameras: m.payload.cameras as CameraStatus[] });
        else if (m.type === 'plan_published') onMessage({ type: 'plan_published', floor_ids: (m.payload.floor_ids as unknown[]).map(String) });
      } catch (err) {
        console.error('ha/ws frame handler failed', m.type, err); // the frame was well formed: the handler (or a missing payload) failed
      }
    },
  });
  return () => {
    stop();
    uncount(); // the open socket no longer counts for haPushLive()
  };
}

/** HOMELIVE-295: the server's heartbeat is every 30 s; more than this without ANY frame means the socket is dead (checked on resume and by the watchdog). */
export const SILENT_MS = 75_000;

const CONNECT_MS = 20_000;

const WATCHDOG_MS = 20_000;
