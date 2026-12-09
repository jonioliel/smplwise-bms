/**
 * LIVE-LOGS-2610: the demo / design-mode answers of the live log screen (invented lines, already in the redacted form the server sends:
 * `<ip>`, `<redacted>`, `<credentials>`). No request is made. Loaded on demand by api/live-logs.ts when there is no backend.
 */
import type { LiveLogs, LogQuery, LogRecord, SavedSearch } from './live-logs';

const LV: Record<string, number> = { DEBUG: 10, INFO: 20, WARNING: 30, ERROR: 40, CRITICAL: 50 };
const LINES: [string, string, string][] = [
  ['INFO', 'services.autosync', 'discovery done: 16 cameras on nvr-1, 0 changed'],
  ['WARNING', 'services.ha_sync', 'state feed: 3 frames refused (queue full), a full re-read follows'],
  ['INFO', 'services.events_ingest', 'alert stream connected to <ip>'],
  ['ERROR', 'services.intercom_sync', 'entry center feed: station 3 did not answer in 15 s (token=<redacted>)'],
  ['INFO', 'routers.cameras', 'GET /api/v1/cameras answered 16 rows in 41 ms'],
  ['WARNING', 'services.events_ingest', 'alert stream rtsp://<credentials>@<ip>/ch1 slow: 2 reconnects in 10 min'],
  ['INFO', 'services.backup', 'daily backup written (184 MB)'],
  ['ERROR', 'services.push', 'push to one device failed: 410 gone; the subscription was removed'],
  ['INFO', 'services.startup_warmup', 'startup warm-up done'],
  ['WARNING', 'services.bridge', 'Arx bridge 0.10.11 is older than required 0.10.12'],
  ['INFO', 'services.energy_sampler', 'electricity sample: 12 meters read'],
  ['WARNING', 'services.ha_sync', 'reconnecting in 5 s'],
  ['ERROR', 'services.intercom_sync', 'entry center feed: station 3 did not answer in 15 s (token=<redacted>)'],
  ['INFO', 'services.recorder_health', 'nvr-1 online, 41 ms'],
];

/** The demo ring: LINES repeated, one line every 37 s up to `now`, seq from 1. */
function ring(now: number): LogRecord[] {
  const out: LogRecord[] = [];
  for (let i = 0; i < 60; i += 1) {
    const [level, component, message] = LINES[i % LINES.length];
    out.push({ seq: i + 1, at: new Date(now - (59 - i) * 37_000).toISOString(), level, component, correlation_id: i % 4 === 0 ? `req-${(4096 + i).toString(16)}` : null, message });
  }
  return out;
}

export function demoLiveLogs(f: LogQuery, after?: number | null, now = Date.now()): LiveLogs {
  const all = ring(now);
  const floor = LV[f.level] ?? 20;
  const q = f.q.trim().toLowerCase();
  const comp = f.component.trim();
  const per = new Map<string, [number, number]>();
  for (const r of all) {
    if (LV[r.level] < 30) continue;
    const row = per.get(r.component) ?? [0, 0];
    row[LV[r.level] >= 40 ? 0 : 1] += 1;
    per.set(r.component, row);
  }
  const rows = all.filter((r) => (after == null || r.seq > after) && LV[r.level] >= floor && (!comp || r.component === comp || r.component.startsWith(`${comp}.`))
    && (!q || r.message.toLowerCase().includes(q) || r.component.toLowerCase().includes(q))).reverse();
  const components = [...per].map(([component, [errors, warnings]]) => ({ component, errors, warnings }))
    .sort((a, b) => b.errors - a.errors || b.warnings - a.warnings || a.component.localeCompare(b.component));
  return {
    records: rows.slice(0, 200),
    matched: rows.length,
    last_seq: all[all.length - 1].seq,
    components,
    totals: { errors: components.reduce((n, c) => n + c.errors, 0), warnings: components.reduce((n, c) => n + c.warnings, 0) },
    ring: { capacity: 2000, held: all.length, dropped_since_start: 0 },
    filters: { min_level: f.level, component: comp || null, query: f.q || null, after: after ?? null, limit: 200 },
  };
}

export function demoSearches(): SavedSearch[] {
  return [
    { name: 'WisKey', q: '', level: 'WARNING', component: 'services.intercom_sync' },
    { name: 'stream', q: 'rtsp', level: 'INFO', component: '' },
  ];
}
