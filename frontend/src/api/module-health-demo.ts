/**
 * MODULE-HEALTH-2610: the demo / design-mode answer of `GET /health/modules` (invented data: no request is made). Loaded on demand by
 * api/module-health.ts when there is no backend.
 */
import type { ModuleHealth } from './module-health';
import { levelOf } from '../shell/health-banner-logic';

/** The demo / design-mode answer: a working installation with one module to look at and one Home Assistant component retrying. */
export function demoModuleHealth(now = Date.now()): ModuleHealth {
  const at = (minsAgo: number) => new Date(now - minsAgo * 60_000).toISOString().replace(/\.\d{3}Z$/, 'Z');
  const started = at(3 * 24 * 60 + 125);
  const check = (id: string, label: string, status: string, detail: string) => ({ id, label, status, level: levelOf({ status }), detail }); // HEALTH-WARN-2620: the level beside the status
  const worker = (id: string, state: string, since: string | null = started) => ({ id, state, since: state === 'idle' ? null : since });
  const mod = (id: string, status: string, checks: ReturnType<typeof check>[], workers: ReturnType<typeof worker>[], on: boolean | null = null, since: string | null = started) =>
    ({ id, status, level: levelOf({ status }), on, active_since: status === 'off' ? null : since, since_kind: status === 'off' ? null : 'start', checks, workers });
  const phase = (id: string, group: string, atMs: number, ms: number | null, state = 'done') => ({ id, group, at_ms: atMs, ms, state });
  const phases = [
    phase('migrations', 'start', 0, 412.6), phase('repairs', 'start', 413, 96.4), phase('connections', 'start', 510, 58.1), phase('routes', 'start', 569, 1834.2),
    phase('workers', 'start', 2404, 2650.8), phase('discovery', 'background', 5055, 7421.5), phase('warmup', 'background', 10060, 3302.3),
    phase('warmup.routes', 'background', 13362, 2410.7), phase('warmup.imports', 'background', 13362, 311.9), phase('warmup.settings', 'background', 13362, 84.2),
    phase('warmup.devices', 'background', 13362, 402.6), phase('warmup.catalog', 'background', 13362, 92.9),
  ];
  const doneIds = Object.fromEntries(phases.map((p) => [p.id, p.ms ?? 0]));
  const hist = (daysAgo: number, ready: number, slowId: string, slowMs: number) => ({ at: at(daysAgo * 24 * 60 + 125), ready_ms: ready, total_ms: ready + 14000, phases: { ...doneIds, [slowId]: slowMs }, slowest: { id: slowId, ms: slowMs } });
  return {
    checked_at: at(0),
    uptime_s: 3 * 86400 + 125 * 60,
    status: 'warn',
    level: 'warning',
    modules: [
      mod('core', 'ok', [check('db', 'מסד הנתונים', 'ok', 'תקין · 184 MB · WAL'), check('storage', 'אחסון', 'ok', '41.2 GB פנויים מתוך 64 GB'), check('backups', 'גיבויים', 'ok', 'גיבוי אחרון לפני 9 שעות')], []),
      mod('video', 'ok', [check('nvr', 'NVR', 'ok', 'מחובר · DS-7616NXI · V4.62'), check('go2rtc', 'שרת הווידאו', 'ok', 'זמין · 18 זרמים'), check('discovery', 'גילוי מצלמות', 'ok', '16 מצלמות · לפני 4 דקות'), check('exports', 'ייצואים', 'ok', 'אין ייצוא בתור')],
        [worker('exports', 'running'), worker('thumbnails', 'running'), worker('recorder_health', 'running'), worker('camera_sources', 'running')]),
      mod('events', 'ok', [check('events_ingest', 'קליטת התראות', 'ok', 'מחובר · 1,284 אירועים היום'), check('events_derive', 'אירועים מהקלטות', 'ok', 'לפני 4 דקות')], [worker('alert_stream', 'running')]),
      mod('home', 'warn', [check('ha_sync', 'סנכרון המערכת', 'ok', 'מחובר · 412 ישויות'), check('bridge', 'גשר Arx', 'warn', 'מצומד · גרסה ישנה מהנדרש (0.10.11 → 0.10.12)')], [worker('ha_sync', 'running')]),
      mod('access', 'ok', [], [worker('entry_feed', 'running'), worker('access_grants', 'running'), worker('door_windows', 'running'), worker('call_log', 'running'), worker('alert_feed', 'idle')]),
      mod('notifications', 'ok', [], [worker('push', 'running')]),
      mod('energy', 'ok', [], [worker('energy_sampler', 'running'), worker('water_sampler', 'idle')]),
      mod('generator', 'ok', [], [worker('generator', 'running')]),
      mod('elevators', 'ok', [], [worker('elevators', 'running')]),
      mod('temperature', 'ok', [], [worker('temperature', 'running')]),
      mod('tickets', 'ok', [], [], true),
      mod('transit', 'off', [], [worker('transit', 'idle')]),
      mod('scenarios', 'off', [], [worker('scenarios', 'running')], false),
      mod('notices', 'off', [], [], false),
    ],
    boot: {
      started_at: started,
      ready_at: at(3 * 24 * 60 + 125 - 0.09),
      ready_ms: 5055.1,
      loading: [],
      slowest: [...phases].filter((p) => p.ms !== null).sort((a, b) => (b.ms ?? 0) - (a.ms ?? 0)).slice(0, 8),
      phases,
      history: [hist(3, 5055.1, 'discovery', 7421.5), hist(6, 4710.4, 'discovery', 6980.2), hist(9, 5230.9, 'discovery', 8015.4), hist(15, 4655.0, 'routes', 2210.7), hist(21, 6012.3, 'discovery', 9120.8)],
    },
    ha: {
      available: true,
      reason: null,
      checked_at: at(0),
      components: [
        { domain: 'smplwise_bridge', required: true, state: 'loaded', status: 'ok', entries: 1, loaded: 1, setup_s: 0.73, seen_up_since: started },
        { domain: 'hikvision_intercom', required: false, state: 'loaded', status: 'ok', entries: 1, loaded: 1, setup_s: 2.41, seen_up_since: started },
        { domain: 'hikvision_next', required: false, state: 'setup_retry', status: 'warn', entries: 2, loaded: 1, setup_s: 11.6, seen_up_since: null },
        { domain: 'mobile_app', required: false, state: 'loaded', status: 'ok', entries: 3, loaded: 3, setup_s: 0.12, seen_up_since: started },
      ],
    },
  };
}
