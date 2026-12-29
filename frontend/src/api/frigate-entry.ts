/**
 * ENTRY-SLIM-2860: the part of api/frigate.ts that the first screen needs, in the entry chunk. The rest of that module stays out of it
 * (scripts/lazy-tags-check.mjs, NOT_IN_ENTRY): a module of the entry chunk imports from here, every other one from ./frigate.
 */
import { ApiError, get } from './client';
import { canReadNvrConfig, isApi } from './session';
import type { Camera } from './types';
import type * as Wire from './generated/wire-frigate';
import type { WireRecorder, WireStatus } from './frigate';

/** The wire answers are small and change slowly: one minute of memory keeps a 30 s poll from asking three questions each time. */
const MEMO_MS = 60_000;

const memo = new Map<string, { at: number; value: Promise<unknown> }>();

export function memoised<T>(key: string, make: () => Promise<T>): Promise<T> {
  const hit = memo.get(key);
  if (hit && Date.now() - hit.at < MEMO_MS) return hit.value as Promise<T>;
  const value = make();
  memo.set(key, { at: Date.now(), value });
  value.catch(() => memo.delete(key));
  return value;
}

const missing = (e: unknown) => e instanceof ApiError && (e.status === 404 || e.status === 405);

/** The enabled Frigate recorders; an older server without the route, or a caller who may not read recorders, has none. */
export async function frigateRecorders(): Promise<WireRecorder[]> {
  if (isApi() && !canReadNvrConfig()) return []; // the server refuses the list to anybody else (routers/recorders.py READ_PERMISSIONS)
  return memoised('recorders', async () => {
    try {
      return (await get<Wire.FrigateRecorderList>('frigate/recorders')).recorders.filter((r) => r.enabled);
    } catch (e) {
      if (missing(e) || (e instanceof ApiError && e.status === 403)) return [];
      throw e;
    }
  });
}

export const statusOf = (rid: string) => memoised(`status:${rid}`, () => get<WireStatus>(`frigate/${encodeURIComponent(rid)}/status`));

// ---- the refreshing still (live tile of a camera without a stream) ----

/** Smallest interval between two refreshes of one still (the study R4: Frigate's CPU, poll no faster than 5 s). */
export const STILL_MIN_MS = 5000;

const STILL_DEFAULT_MS = 10_000;

export const stillIntervalMs = (seconds: number | null | undefined): number => Math.max(STILL_MIN_MS, Math.round((seconds && seconds > 0 ? seconds : STILL_DEFAULT_MS / 1000) * 1000));

/** Whether a still may be fetched now: never while the tab is hidden or the tile is out of view, never sooner than the interval. */
export function stillDue(s: { hidden: boolean; inView: boolean; lastAt: number; now: number; intervalMs: number }): boolean {
  return !s.hidden && s.inView && s.now - s.lastAt >= s.intervalMs;
}

/** `url` with a cache-buster that keeps the URL's own query. */
export function withBust(url: string, bust: number): string {
  return `${url}${url.includes('?') ? '&' : '?'}t=${bust}`;
}

/** The recorders whose cameras have no live stream: a Frigate recorder whose `status.live.mode` is `still` (the F1 default). A status
 * that cannot be read counts as still (no restream is offered without it). */
async function stillRecorderIds(): Promise<Set<string>> {
  const recs = await frigateRecorders();
  const out = new Set<string>();
  await Promise.all(recs.map(async (r) => {
    try {
      if ((await statusOf(r.id)).live?.mode !== 'restream') out.add(r.id);
    } catch {
      out.add(r.id);
    }
  }));
  return out;
}

/** True when the recorder is a Frigate one without a restream: its cameras are refreshing stills (the area cards ask per camera). */
export async function isStillRecorder(rid: string): Promise<boolean> {
  if (!isApi() || !rid) return false;
  try {
    return (await stillRecorderIds()).has(rid);
  } catch {
    return false;
  }
}

/** Mark the cameras of a Frigate recorder without a restream as stills (`live_kind`), so the live screens show a refreshing picture
 * instead of opening a stream that does not exist. A camera the server already marked keeps its own value. Quiet on any failure. */
export async function markStillCameras(cams: Camera[]): Promise<void> {
  if (!isApi() || !cams.length) return;
  try {
    const still = await stillRecorderIds();
    if (!still.size) return;
    for (const c of cams) if (c.live_kind === undefined && still.has(c.recorder_id)) c.live_kind = 'still';
  } catch {
    /* the live screens work without the mark: a stream is tried as before */
  }
}
