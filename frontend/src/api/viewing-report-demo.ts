/**
 * VIEWING-REPORT-2640: the demo answer of the viewing report (no backend: the design / demo mode). Loaded on demand by
 * api/viewing-report.ts. A small week of views on four cameras by four people, ending today in the installation's zone (the screen's own
 * "today"); the filters are applied here as the server applies them, the totals are sums of the lines (no overlap in this data), and the
 * people and cameras figures are the two tables' lengths (the server's one rule).
 */
import type { ViewingCamera, ViewingLine, ViewingReport, ViewingUser } from './generated/wire-viewing-report';
import { KINDS, addDays, zoneDay, type ViewingQuery } from './viewing-report';

const PEOPLE = [
  { id: 'u-dana', name: 'דנה כהן', username: 'dana' },
  { id: 'u-eli', name: 'אלי לוי', username: 'eli' },
  { id: 'u-noa', name: 'נועה בר', username: 'noa' },
  { id: 'u-guard', name: 'עמדת שמירה', username: 'guard' },
];
const CAMERAS = [
  { id: 'c-lobby', name: 'לובי כניסה', place: 'בניין א · קומת קרקע', area: 'floor:f0' },
  { id: 'c-gate', name: 'שער חניה', place: 'בניין א · חניון', area: 'floor:fp' },
  { id: 'c-roof', name: 'גג צפוני', place: 'בניין א · גג', area: 'floor:fr' },
  { id: 'c-store', name: 'מחסן', place: 'בניין א · קומת קרקע', area: 'floor:f0' },
];

type Seed = [day: number, hour: number, minutes: number, kind: ViewingLine['kind'], person: number, camera: number, length: number, extra?: Partial<ViewingLine>];
const SEEDS: Seed[] = [
  [0, 9, 5, 'live', 0, 0, 1260], [0, 9, 40, 'live', 3, 1, 3600], [0, 11, 2, 'playback', 1, 0, 540], [0, 13, 15, 'export', 1, 0, 0, { action: 'create' }],
  [0, 13, 21, 'export', 1, 0, 0, { action: 'download' }], [1, 8, 0, 'live', 3, 0, 7200], [1, 10, 30, 'live', 2, 2, 310, { remote: true }],
  [1, 22, 10, 'refused', 2, 3, 0, { action: 'video.live', reason: 'no_binding' }], [2, 7, 45, 'live', 0, 1, 900], [2, 12, 0, 'playback', 0, 1, 1500, { seeks: 3 }],
  [3, 9, 0, 'live', 3, 0, 5400], [3, 16, 20, 'playback', 1, 2, 420, { state: 'estimated' }], [4, 8, 15, 'live', 2, 0, 640], [4, 19, 0, 'live', 0, 3, 0, { state: 'unclosed' }],
  [5, 10, 10, 'live', 1, 1, 1800], [5, 14, 30, 'playback', 2, 0, 780, { group: true }], [5, 14, 30, 'playback', 2, 1, 780, { group: true }],
  [6, 9, 0, 'live', 3, 1, 2700], [6, 11, 50, 'live', 0, 0, 600, { state: 'open' }],
];

const iso = (ms: number): string => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');

export function demoReport(q: ViewingQuery): ViewingReport {
  const to = q.to || zoneDay(new Date(), 'Asia/Jerusalem');
  const from = q.from || addDays(to, -6);
  const end = Date.parse(`${to}T22:00:00Z`);
  const lines: ViewingLine[] = SEEDS.map(([day, hour, min, kind, pi, ci, len, extra]) => {
    const start = end - (6 - day) * 86_400_000 - (24 - hour) * 3_600_000 + min * 60_000;
    const state = extra?.state ?? (kind === 'export' || kind === 'refused' ? 'event' : 'closed');
    const p = PEOPLE[pi];
    const c = CAMERAS[ci];
    const timed = kind === 'live' || kind === 'playback';
    return {
      kind, state, start: iso(start), end: timed && state !== 'unclosed' ? iso(start + len * 1000) : null, seconds: timed && state !== 'unclosed' ? len : null,
      inside_seconds: timed && state !== 'unclosed' ? len : 0, user_id: p.id, user: p.name, camera: c.id, camera_kind: 'camera', camera_name: c.name, place: c.place,
      removed: false, remote: false, ...(kind === 'playback' ? { seeks: 0, group: false, start_before: false, media_from: iso(start - 86_400_000) } : {}), ...extra,
    } as ViewingLine;
  }).filter((l) => (!q.user || l.user_id === q.user) && (!q.camera || l.camera === q.camera) && (!q.area || CAMERAS.find((c) => c.id === l.camera)?.area === q.area)
    && q.kinds.includes(l.kind as (typeof KINDS)[number]));
  lines.sort((a, b) => (b.start ?? '').localeCompare(a.start ?? ''));
  const blank = { sessions: 0, live_sessions: 0, playback_sessions: 0, live_seconds: 0, playback_seconds: 0, watch_seconds: 0, exports: 0, downloads: 0, refused: 0, last_at: null as string | null };
  const users = new Map<string, ViewingUser>();
  const cams = new Map<string, ViewingCamera>();
  const userCams = new Map<string, Set<string>>();
  const camUsers = new Map<string, Set<string>>();
  for (const l of lines) {
    const p = PEOPLE.find((x) => x.id === l.user_id)!;
    const c = CAMERAS.find((x) => x.id === l.camera)!;
    const u = users.get(p.id) ?? { user_id: p.id, name: p.name, username: p.username, active: true, removed: false, cameras: 0, ...blank };
    const k = cams.get(c.id) ?? { camera: c.id, camera_kind: 'camera', name: c.name, place: c.place, removed: false, users: 0, ...blank };
    for (const a of [u, k]) {
      if (l.kind === 'live' || l.kind === 'playback') {
        a.sessions += 1;
        a[`${l.kind}_sessions`] += 1;
        a[`${l.kind}_seconds`] += l.inside_seconds;
        a.watch_seconds += l.inside_seconds;
      } else if (l.kind === 'export') {
        if (l.action === 'create') a.exports += 1;
        if (l.action === 'download') a.downloads += 1;
      } else {
        a.refused += 1;
      }
      const at = l.end ?? l.start;
      if (at && (!a.last_at || at > a.last_at)) a.last_at = at;
    }
    if (l.kind === 'live' || l.kind === 'playback') {
      userCams.set(p.id, (userCams.get(p.id) ?? new Set()).add(c.id));
      camUsers.set(c.id, (camUsers.get(c.id) ?? new Set()).add(p.id));
    }
    users.set(p.id, u);
    cams.set(c.id, k);
  }
  const byUser = [...users.values()].map((u) => ({ ...u, cameras: userCams.get(u.user_id)?.size ?? 0 })).sort((a, b) => b.watch_seconds - a.watch_seconds);
  const byCamera = [...cams.values()].map((c) => ({ ...c, users: camUsers.get(c.camera)?.size ?? 0 })).sort((a, b) => b.watch_seconds - a.watch_seconds);
  const sum = (f: (l: ViewingLine) => number) => lines.reduce((n, l) => n + f(l), 0);
  const timed = (l: ViewingLine) => l.kind === 'live' || l.kind === 'playback';
  return {
    period: { from, to, zone: 'Asia/Jerusalem', from_utc: iso(end - 7 * 86_400_000), to_utc: iso(end), days: 7, read_from_utc: iso(end - 7 * 86_400_000), clamped: false,
      earliest: '2025-12-10', retention_days: 365, generated_at: iso(end - 8 * 3_600_000), generated_local: '' },
    filters: { user: q.user || null, camera: q.camera || null, area: q.area || null, kinds: [...q.kinds] },
    totals: {
      sessions: sum((l) => (timed(l) ? 1 : 0)), live_sessions: sum((l) => (l.kind === 'live' ? 1 : 0)), playback_sessions: sum((l) => (l.kind === 'playback' ? 1 : 0)),
      live_seconds: sum((l) => (l.kind === 'live' ? l.inside_seconds : 0)), playback_seconds: sum((l) => (l.kind === 'playback' ? l.inside_seconds : 0)),
      watch_seconds: sum((l) => l.inside_seconds), exports: sum((l) => (l.action === 'create' ? 1 : 0)), downloads: sum((l) => (l.action === 'download' ? 1 : 0)), deletions: 0,
      refused: sum((l) => (l.kind === 'refused' ? 1 : 0)), users: byUser.length, cameras: byCamera.length, open: sum((l) => (l.state === 'open' ? 1 : 0)),
      unclosed: sum((l) => (l.state === 'unclosed' ? 1 : 0)), estimated: sum((l) => (l.state === 'estimated' ? 1 : 0)), lines: lines.length,
    },
    by_user: byUser,
    by_camera: byCamera,
    lines,
    lines_total: lines.length,
    truncated: false,
    options: {
      users: PEOPLE.map((p) => ({ id: p.id, name: p.name, active: true })),
      cameras: CAMERAS.map((c) => ({ id: c.id, name: c.name, kind: 'camera', place: c.place })),
      areas: [{ id: 'site:s1', name: 'קמפוס', level: 0 }, { id: 'building:b1', name: 'בניין א', level: 1 }, { id: 'floor:f0', name: 'קומת קרקע', level: 2 },
        { id: 'floor:fp', name: 'חניון', level: 2 }, { id: 'floor:fr', name: 'גג', level: 2 }],
    },
  };
}
