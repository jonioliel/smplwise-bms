/**
 * ALARM-STATS-2670: the demo answer of the statistics (no backend: the design / demo mode). Loaded on demand by api/incident-stats.ts. A
 * small building whose gate sensor gives false alarms; invented names only.
 */
import { addDays, zoneDay } from './viewing-report';
import type { IncidentStats, StatsArea, StatsCounts, StatsDetector, StatsSpan, StatsQuery } from './incident-stats';

type Seed = [real: number, falseAlarm: number, test: number, fault: number, seen: number, close: number];
const counts = ([real, falseAlarm, test, fault, seen, close]: Seed, at: string | null, unseen = 0): StatsCounts => {
  const rated = real + falseAlarm + fault;
  const n = rated + test;
  return { incidents: n + unseen, open: unseen, real, false_alarm: falseAlarm, test, technical_fault: fault, unclassified: 0, rated, false_share: rated ? Math.round((100 * falseAlarm) / rated) : null,
    seen_s: n ? seen : null, seen_n: n, unseen, close_s: n ? close : null, close_n: n, last_at: n ? at : null };
};

// i18n-keep-start: demo data: invented names, as the api demo stores
const SENSORS: [string, StatsDetector['kind'], string, string, Seed][] = [
  ['binary_sensor.gate', 'sensor', 'גלאי שער כניסה', 'f0', [1, 7, 1, 0, 95, 840]],
  ['binary_sensor.roof', 'sensor', 'גלאי גג', 'f2', [0, 0, 0, 3, 210, 5400]],
  ['cam-parking', 'camera', 'חניון מזרח', 'fp', [5, 1, 0, 0, 48, 620]],
  ['binary_sensor.store', 'sensor', 'גלאי מחסן', 'f0', [2, 1, 2, 0, 62, 700]],
  ['alarm_control_panel.home', 'panel', 'אזעקת הבניין', 'f0', [1, 0, 1, 0, 130, 900]],
];
const FLOORS: Record<string, string> = { fp: 'בניין א · חניון', f0: 'בניין א · קומת קרקע', f2: 'בניין א · גג' };
const PEOPLE: [string, string, number, number, number, number, number][] = [['u-dana', 'דנה כהן', 12, 55, 11, 10, 640], ['u-yossi', 'יוסי לוי', 8, 90, 9, 9, 1020], ['u-michal', 'מיכל בר', 5, 70, 5, 6, 880]];
// i18n-keep-end

const sum = (list: Seed[]): Seed => list.reduce<Seed>((a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2], a[3] + b[3], Math.max(a[4], 0) || b[4], Math.max(a[5], 0) || b[5]], [0, 0, 0, 0, 0, 0]);

export function demoStats(q: StatsQuery): IncidentStats {
  const zone = 'Asia/Jerusalem';
  const to = q.to || zoneDay(new Date(), zone);
  const from = q.from || addDays(to, -29);
  const at = `${to}T07:30:00Z`;
  const floor = q.area.startsWith('floor:') ? q.area.slice(6) : '';
  const mine = SENSORS.filter((s) => !floor || s[3] === floor);
  const detectors: StatsDetector[] = mine.map(([id, kind, name, f, seed]) => {
    const c = counts(seed, at);
    const look = c.false_alarm + c.technical_fault >= 3 && 2 * (c.false_alarm + c.technical_fault) >= c.rated;
    return { key: `${kind}:${id}`, kind, name, removed: false, place: FLOORS[f], look, reason: look ? (c.false_alarm >= c.technical_fault ? 'false_alarm' : 'technical_fault') : null, counts: c };
  });
  const areas: StatsArea[] = Object.keys(FLOORS).filter((f) => mine.some((s) => s[3] === f)).map((f) => ({ floor_id: f, name: FLOORS[f], counts: counts(sum(mine.filter((s) => s[3] === f).map((s) => s[4])), at) }));
  const days = Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1;
  const step = days <= 14 ? 1 : 7;
  const spans: StatsSpan[] = [];
  for (let last = to, i = 0; last >= from; last = addDays(last, -step), i += 1) {
    const first = addDays(last, 1 - step);
    spans.unshift({ from: first < from ? from : first, to: last, measured: 'full', counts: counts([i % 3, i % 4, i % 2, i === 2 ? 1 : 0, 60 + 12 * i, 600 + 90 * i], at) });
  }
  return {
    period: { from, to, zone, days, generated_at: at }, area: q.area || null,
    data: { incidents_from: `${addDays(to, -120)}T08:00:00Z`, classified_from: `${addDays(to, -60)}T08:00:00Z`, measured: 'full', off: [], auto_open: true, retention_days: 365 },
    rule: { min: 3, share: 50 }, totals: counts(sum(mine.map((s) => s[4])), at, floor ? 0 : 1), no_detector: floor ? 0 : 2,
    advice: { state: detectors.some((d) => d.look) ? 'look' : 'fine', detectors: detectors.filter((d) => d.look).map((d) => d.key) },
    detectors, areas, spans,
    handlers: PEOPLE.map(([user_id, name, first, first_s, assigned, closed, close_s]) => ({ user_id, name, active: true, first, first_s, assigned, closed, close_s })),
    options: { areas: [{ id: 'building:b0', name: 'בניין א', level: 0 }, ...Object.entries(FLOORS).map(([id, name]) => ({ id: `floor:${id}`, name: name.split(' · ')[1], level: 1 }))] }, // i18n-keep: demo data
  };
}
