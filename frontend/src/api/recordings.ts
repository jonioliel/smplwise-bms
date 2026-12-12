/** Recording search and playback sessions against the add-on backend (chapters 23/24). */
import { apiUrl, del, get, path, post, query } from './client';
import type * as GroupWire from './generated/wire-playback-groups';
import type * as PbWire from './generated/wire-playback';
import type * as RecWire from './generated/wire-recordings';

/* The recording search, playback sessions and groups are the backend's response models (smplwise_vms/backend/smplwise/wire/recordings.py,
 * playback.py, playback_groups.py, generated into ./generated/; code review 07:F8 step 2). Narrowed on purpose: a segment's `kind` and a
 * session's `state` (the documented sets; the server types them as strings), the media anchor (a document chapter 24 fills, null until
 * then) and the group's sync report members (the browser's own measurement, stored as sent). */
type RecordingSegment = Omit<RecWire.RecordingSegment, 'kind'> & { kind: 'continuous' | 'motion' | 'alarm' | 'event' | 'manual' | 'unknown' };

export type RecordingsResponse = Omit<RecWire.RecordingSearch, 'segments'> & { segments: RecordingSegment[] };

export const recordingsForDay = (cameraId: string, date: string) => get<RecordingsResponse>(path`cameras/${cameraId}/recordings` + query({ date }));

export type PlaybackSession = Omit<PbWire.PlaybackSession, 'state' | 'media_anchor'> & {
  state: 'creating' | 'buffering' | 'playing' | 'paused' | 'seeking' | 'ended' | 'expired' | 'failed' | 'closed';
  media_anchor: { source_at: string; media_pts_seconds: number; verified: boolean } | null;
};

/** Sessions and groups this page opened; released with a beacon when the page is left, so a closed tab never holds a quota slot. */
const openSessions = new Set<string>();
const openGroups = new Set<string>();
function releaseOnUnload(): void {
  if (!openSessions.size && !openGroups.size) return;
  for (const id of openGroups) navigator.sendBeacon?.(apiUrl(path`playback/groups/${id}/close`), '');
  for (const id of openSessions) navigator.sendBeacon?.(apiUrl(path`playback/sessions/${id}/close`), '');
  openSessions.clear();
  openGroups.clear();
}
if (typeof window !== 'undefined') window.addEventListener('pagehide', releaseOnUnload);

export const createPlayback = async (cameraId: string, startAt: string) => {
  const s = await post<PlaybackSession>('playback/sessions', { camera_id: cameraId, start_at: startAt });
  openSessions.add(s.id);
  return s;
};
export const seekPlayback = (id: string, startAt: string) => post<PlaybackSession>(path`playback/sessions/${id}/seek`, { start_at: startAt });
export const closePlayback = (id: string) => {
  openSessions.delete(id);
  return del(path`playback/sessions/${id}`);
};
// CR-FE-DEAD-CODE-2442 (O15 a): no caller yet - kept; built ahead by T028/T029 (playback sessions).
export const listPlayback = () => get<Omit<PbWire.PlaybackSessions, 'sessions'> & { sessions: PlaybackSession[] }>('playback/sessions');

/** ws(s):// URL of a session's relay socket for one generation (works under Ingress). */
export function playbackWsUrl(session: PlaybackSession): string {
  const u = new URL(apiUrl(path`playback/sessions/${session.id}/ws` + query({ generation: session.generation })));
  u.protocol = u.protocol === 'https:' ? 'wss:' : 'ws:';
  return u.toString();
}

/**
 * CR-INV-PLAYBACK-2440 (review 06:PERF-1): one formatter per zone. `minuteInZone` runs for every segment, event marker and bookmark of
 * a day and twice a second for the playing cursor; building an `Intl.DateTimeFormat` each time was the cost. The formatters are
 * immutable, so they are kept; an unknown zone still throws where it did (nothing is cached for it).
 */
const dayFormats = new Map<string, Intl.DateTimeFormat>();
const minuteFormats = new Map<string, Intl.DateTimeFormat>();
function zoneFormat(cache: Map<string, Intl.DateTimeFormat>, timeZone: string, make: () => Intl.DateTimeFormat): Intl.DateTimeFormat {
  let f = cache.get(timeZone);
  if (!f) {
    f = make();
    cache.set(timeZone, f);
  }
  return f;
}

/** CR-INV-PLAYBACK-2440 (review 06:PLAY-2): a seek that the server answers with "this session is over / not found" is tried once
 * more as a new session - only when there was a session to lose, and only once (a create that itself answers `not_found` used to
 * be tried again without end). */
export function retryLostSession(code: string | undefined, hadSession: boolean, retried: boolean): boolean {
  return (code === 'session_over' || code === 'not_found') && hadSession && !retried;
}

/** Local calendar date (YYYY-MM-DD) of an instant in a zone. */
export function dateInZone(at: Date, timeZone: string): string {
  const parts = zoneFormat(dayFormats, timeZone, () => new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' })).formatToParts(at);
  const g = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return `${g('year')}-${g('month')}-${g('day')}`;
}

/** Minute of the local day (0..1439, fractional) for an instant, in a zone. */
export function minuteInZone(at: Date, timeZone: string): number {
  const parts = zoneFormat(minuteFormats, timeZone, () => new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })).formatToParts(at);
  const g = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  return g('hour') * 60 + g('minute') + g('second') / 60;
}

/** CAMGEAR-2631: a zone name the browser knows (IANA). A Provision-ISR recording search names the recorder's own clock instead
 * (`device:<POSIX TZ>`, backend provision_playback `_zone_label`): Intl throws a RangeError for it, so such a label is never a zone
 * to compute a day with - dateInZone / minuteInZone above would throw. */
export function knownZone(zone: string | null | undefined): zone is string {
  if (!zone) return false;
  try {
    zoneFormat(dayFormats, zone, () => new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }));
    return true;
  } catch {
    return false;
  }
}

/** The zone's offset (ms) at an instant: the wall clock read as UTC minus the instant. IANA zone through Intl - no fixed offset. */
const offsetFormats = new Map<string, Intl.DateTimeFormat>();
function offsetAt(t: number, timeZone: string): number {
  const f = zoneFormat(offsetFormats, timeZone, () => new Intl.DateTimeFormat('en-US', { timeZone, hour12: false, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }));
  const p = f.formatToParts(new Date(t));
  const g = (k: string) => Number(p.find((x) => x.type === k)?.value ?? 0);
  return Date.UTC(g('year'), g('month') - 1, g('day'), g('hour') % 24, g('minute'), g('second')) - Math.floor(t / 1000) * 1000;
}

/** The wall clock of a local date + minute of day, read as if it were UTC (ms). */
function wallMs(date: string, minute: number): number {
  const [y, m, d] = date.split('-').map(Number);
  return Date.UTC(y, m - 1, d, Math.floor(minute / 60), Math.floor(minute % 60), Math.round((minute % 1) * 60));
}

/**
 * PLAYBACK-DST-2580: the two instants of a local date + minute when the autumn clock change repeats that wall time in the zone
 * ([first occurrence = before the change, second = after]), else null (an ordinary time, or a spring-gap time that never happened).
 * Every offset comes from the IANA zone (Intl), probed half a day either side of the wall time; no fixed offset.
 */
export function repeatedInstants(date: string, minute: number, timeZone: string): [Date, Date] | null {
  const guess = wallMs(date, minute);
  const found = new Set<number>();
  for (const probe of [guess - 12 * 3600_000, guess, guess + 12 * 3600_000]) {
    const t = guess - offsetAt(probe, timeZone);
    if (offsetAt(t, timeZone) === guess - t) found.add(t); // this instant really reads as the asked wall time
  }
  if (found.size < 2) return null;
  const [a, b] = [...found].sort((x, y) => x - y);
  return [new Date(a), new Date(b)];
}

/** PLAYBACK-DST-2580: which occurrence of its wall time an instant is (1 = the second reading of the repeated autumn hour, else 0). */
export function foldInZone(at: Date, timeZone: string): 0 | 1 {
  const r = repeatedInstants(dateInZone(at, timeZone), minuteInZone(at, timeZone), timeZone);
  if (!r) return 0;
  const t = at.getTime();
  return Math.abs(t - r[1].getTime()) < Math.abs(t - r[0].getTime()) ? 1 : 0;
}

/** Instant for a local date + minute of day in a zone (DST-safe by searching the offset at that instant). PLAYBACK-DST-2580: `fold`
 * picks the occurrence of a wall time the autumn change repeats (0 = the first, 1 = the second, as Python's `fold`); without it the
 * answer is the one this function always gave. */
export function instantInZone(date: string, minute: number, timeZone: string, fold?: 0 | 1): Date {
  if (fold !== undefined) {
    const r = repeatedInstants(date, minute, timeZone);
    if (r) {
      const sub = Math.round((minute * 60 - Math.round(minute * 60)) * 1000); // keep sub-second precision of a fractional minute
      return new Date(r[fold].getTime() + sub);
    }
  }
  const [y, m, d] = date.split('-').map(Number);
  const guess = Date.UTC(y, m - 1, d, Math.floor(minute / 60), Math.floor(minute % 60), Math.round((minute % 1) * 60));
  // offset at the guessed instant
  const offsetAtOld = (t: number) => {
    const p = new Intl.DateTimeFormat('en-US', { timeZone, hour12: false, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(t));
    const g = (k: string) => Number(p.find((x) => x.type === k)?.value ?? 0);
    const asUtc = Date.UTC(g('year'), g('month') - 1, g('day'), g('hour') % 24, g('minute'), g('second'));
    return asUtc - t;
  };
  let t = guess - offsetAtOld(guess);
  t = guess - offsetAtOld(t); // second pass fixes instants near a DST transition
  return new Date(t);
}

/**
 * PLAYBACK-DST-2580: the wall-clock minute ranges of a recording [start, end) on the day of its start, for a minute-of-day timeline.
 * A segment that ends past local midnight runs to 1440; one that crosses the autumn change (01:40 first occurrence -> 01:20 second)
 * is two ranges - to the end of the first occurrence and from the start of the second - instead of a range to midnight.
 */
export function wallRanges(start: Date, end: Date, timeZone: string): [number, number][] {
  const a = minuteInZone(start, timeZone);
  const b = minuteInZone(end, timeZone);
  if (b >= a) return [[a, b]];
  const offA = offsetAt(start.getTime(), timeZone);
  const offB = offsetAt(end.getTime(), timeZone);
  if (dateInZone(end, timeZone) !== dateInZone(start, timeZone) || !(offB < offA)) return [[a, 1440]]; // ends at / past local midnight
  // the change lies between: find it (to the second) and read the wall clock just before and at it
  let lo = start.getTime();
  let hi = end.getTime();
  while (hi - lo > 1000) {
    const mid = Math.floor((lo + hi) / 2);
    if (offsetAt(mid, timeZone) === offA) lo = mid;
    else hi = mid;
  }
  const backTo = minuteInZone(new Date(hi), timeZone); // the wall clock right after the change (the second occurrence starts)
  const firstEnd = backTo + (offA - offB) / 60_000; // ... and where the first occurrence ended
  return [[a, Math.max(a, firstEnd)], [backTo, b]];
}

/** Playback group (chapter 25): one reference time for 2–4 cameras, each with its own session. */
/** T042: what the browser measured for a group — |drift| p95 per member against the master clock. */
type SyncQuality = 'waiting' | 'synced' | 'slight' | 'out_of_sync';
interface SyncMember {
  p95: number | null;
  samples: number;
  last: number | null;
  resyncs: number;
  state: 'waiting' | 'measured' | 'late';
  /** Measured time from the last seek to the first rendered frame (ms); what a re-seek aims ahead by. */
  latency_ms?: number | null;
  /** How many times the tile's playback rate was nudged (faster/slower) to close a small drift without a re-seek. */
  nudges?: number;
}
export interface SyncStats {
  p95: number | null;
  quality: SyncQuality;
  samples: number;
  partial: boolean;
  missing: string[];
  members: Record<string, SyncMember>;
}
type SyncReport = Omit<GroupWire.SyncReport, 'quality' | 'members'> & { quality: SyncQuality; members: Record<string, SyncMember> };

/** CR-024: `sync` 'experimental_cross_recorder' (with `experimental` / `recorders`) only for members on different recorders. */
export type PlaybackGroup = Omit<GroupWire.PlaybackGroup, 'sessions' | 'sync_report'> & { sessions: PlaybackSession[]; sync_report: SyncReport | null };

export const createGroup = async (cameraIds: string[], startAt: string) => {
  const g = await post<PlaybackGroup>('playback/groups', { camera_ids: cameraIds, start_at: startAt });
  openGroups.add(g.id);
  return g;
};
export const seekGroup = (id: string, startAt: string) => post<PlaybackGroup>(path`playback/groups/${id}/seek`, { start_at: startAt });
export const closeGroup = (id: string) => {
  openGroups.delete(id);
  return del(path`playback/groups/${id}`);
};
export const reportGroupSync = (id: string, stats: SyncStats) =>
  post<Omit<GroupWire.GroupSyncStored, 'sync_report'> & { sync_report: SyncReport }>(path`playback/groups/${id}/sync`, { p95_s: stats.p95, quality: stats.quality, samples: stats.samples, partial: stats.partial, members: stats.members });

/** JPEG frame from the recording at a UTC instant (T044); 404 when there is no picture there. */
export const frameUrl = (cameraId: string, atIso: string) => apiUrl(path`cameras/${cameraId}/frame` + query({ at: atIso }));

/** RECORDED-DAYS-MONTH-2407: local dates of one month (YYYY-MM, the installation's zone) with any recording of a camera. */
type RecordedDaysResponse = Omit<RecWire.RecordedDays, 'source'> & { source: 'daily_distribution' | 'segment_search' | 'record_dates' | 'future' };
export const recordedDays = (cameraId: string, month: string) => get<RecordedDaysResponse>(path`cameras/${cameraId}/recordings/days` + query({ month }));
