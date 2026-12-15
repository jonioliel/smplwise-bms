import type { Page } from '@playwright/test';
import { AT, SETTINGS, install, json } from './alarm-procedure-mocks';

// ALARM-STATS-2670: the fake server of the queue's and the statistics' specs - the REAL build against the wire contract of
// routers/incidents.py (the queue) and routers/incident_stats.py (fake data only, no backend). It sits over alarm-procedure-mocks (the
// session, the incident i1 and its procedure); Playwright asks the newest route first.
export type Lang = 'he' | 'en';
const L = (lang: Lang, he: string, en: string) => (lang === 'en' ? en : he);

export interface QueueRow {
  id: string; type: string; type_label: string; title: string; place: [string, string] | null; ago: number; state: 'waiting' | 'seen' | 'handled'; urgency: 'high' | 'medium' | 'low';
  handler?: { name: string; is_me?: boolean; available: boolean } | null;
}

/** The queue as the server orders it: urgency, then nobody handling it, then who waits longest. */
export const QUEUE = (lang: Lang): QueueRow[] => [
  { id: 'i1', type: 'fire', type_label: L(lang, 'אש', 'Fire'), title: L(lang, 'גלאי עשן · חדר חשמל', 'Smoke detector · Electrical room'), place: [L(lang, 'בניין א', 'Building A'), L(lang, 'קומה -1', 'Floor -1')], ago: 95, state: 'waiting', urgency: 'high' },
  { id: 'q2', type: 'intrusion', type_label: L(lang, 'פריצה', 'Intrusion'), title: L(lang, 'אזעקת פריצה · גלאי שער כניסה', 'Burglary alarm · Entrance gate sensor'), place: [L(lang, 'בניין א', 'Building A'), L(lang, 'קומת קרקע', 'Ground floor')], ago: 1510, state: 'seen', urgency: 'high' },
  { id: 'q3', type: 'intrusion', type_label: L(lang, 'פריצה', 'Intrusion'), title: L(lang, 'אזעקת פריצה · גלאי מחסן', 'Burglary alarm · Storage sensor'), place: [L(lang, 'בניין ב', 'Building B'), L(lang, 'קומה 1', 'Floor 1')], ago: 640, state: 'waiting', urgency: 'high',
    handler: { name: L(lang, 'מיכל', 'Michal'), available: false } },
  { id: 'q4', type: 'intrusion', type_label: L(lang, 'פריצה', 'Intrusion'), title: L(lang, 'חדירה לאזור · חניון מזרח', 'Area intrusion · East car park'), place: [L(lang, 'בניין א', 'Building A'), L(lang, 'קומה -1', 'Floor -1')], ago: 2900, state: 'handled', urgency: 'high',
    handler: { name: L(lang, 'דנה', 'Dana'), is_me: true, available: true } },
  { id: 'q5', type: 'door_forced', type_label: L(lang, 'דלת נפרצה', 'Door forced open'), title: L(lang, 'דלת יציאת חירום נפתחה', 'Emergency exit door opened'), place: [L(lang, 'בניין ב', 'Building B'), L(lang, 'קומת קרקע', 'Ground floor')], ago: 4000, state: 'handled', urgency: 'medium',
    handler: { name: L(lang, 'יוסי', 'Yossi'), available: true } },
  { id: 'q6', type: 'device_offline', type_label: L(lang, 'מכשיר מנותק', 'Device offline'), title: L(lang, 'אובדן וידאו · מצלמת גג', 'Video lost · Roof camera'), place: null, ago: 90_000, state: 'waiting', urgency: 'low' },
];

const wire = (r: QueueRow) => ({
  id: r.id, status: 'open', source: 'alarm', source_ref: 'alarm_control_panel.demo', source_label: '', title: r.title, building_id: null, building_name: r.place?.[0] ?? null, floor_id: r.place ? 'f1' : null,
  floor_name: r.place?.[1] ?? null, anchor_id: null, x: null, y: null, zone: null, opened_at: AT(r.ago), opened_by: 'system', opened_by_name: '', acked_at: null, acked_by: null, closed_at: null, closed_by: null,
  close_note: null, event_label: null, incident_type: r.type, type_label: r.type_label, classification: null, override_reason: null,
  assignee: r.handler ? { user_id: `u-${r.id}`, name: r.handler.name, at: AT(r.ago - 60), is_me: !!r.handler.is_me, available: r.handler.available } : null,
  queue: { state: r.state, urgency: r.urgency, since: AT(r.state === 'handled' ? r.ago - 60 : r.ago), seen_at: r.state === 'waiting' ? null : AT(r.ago - 50) },
});

const CLASSES = ['false_alarm', 'real', 'test', 'technical_fault'];
export const closedRow = (lang: Lang, i: number) => ({
  ...wire({ ...QUEUE(lang)[i % 6], handler: null }), id: `c${i + 1}`, status: 'closed', closed_at: AT(86_400 * (i + 1) - 900), opened_at: AT(86_400 * (i + 1)), classification: CLASSES[i % 4], queue: undefined,
});

/** The worst case the page must still hold without scrolling: long names, a full queue. */
export const longQueue = (lang: Lang, n = 40): QueueRow[] => Array.from({ length: n }, (_, i) => ({
  ...QUEUE(lang)[i % 6], id: `w${i + 1}`,
  title: L(lang, 'אזעקת פריצה · גלאי תנועה של המסדרון הצפוני ליד חדר המדרגות של קומת ההנהלה', 'Burglary alarm · Motion sensor of the north corridor beside the stairwell of the management floor'),
  place: [L(lang, 'בניין המשרדים הראשי של הקמפוס הצפוני', 'The main office building of the north campus'), L(lang, 'קומת חניון תחתונה', 'Lower parking floor')] as [string, string],
  handler: i % 3 === 0 ? null : { name: L(lang, 'אלכסנדרה רוזנברג־וייסמן', 'Alexandra Rosenberg-Weissman'), available: i % 3 === 1 },
}));

/** `queueOpen`: the server's count of open incidents when it is more than the queue lists (review M1: the counts count them all). */
export interface StatsOpts { lang?: Lang; rows?: QueueRow[]; closed?: number; proceduresOn?: boolean; queueOpen?: number }

/** The list of incidents with the queue (over the shared fake server). Returns the requests the page made for the list. */
export async function installQueue(page: Page, o: StatsOpts = {}): Promise<string[]> {
  const lang = o.lang ?? 'he';
  const calls: string[] = [];
  await install(page, { lang });
  const on = o.proceduresOn !== false;
  const settings = { ...SETTINGS, 'incident.procedures.enabled': on };
  const rows = o.rows ?? QUEUE(lang);
  await page.route(/\/api\/v1\/incidents(\?.*)?$/, (route) => {
    calls.push(route.request().url());
    const open = rows.map((r) => (on ? wire(r) : { ...wire(r), queue: undefined }));
    const body = { incidents: [...open, ...Array.from({ length: o.closed ?? 23 }, (_, i) => closedRow(lang, i))], retention_days: 365, can_open: true, can_configure: true, settings };
    const unhandled = rows.filter((r) => r.state !== 'handled').length;
    const more = Math.max(0, (o.queueOpen ?? rows.length) - rows.length); // the ones beyond the list wait (unhandled, unseen)
    return json(route, on ? { ...body, queue: { open: rows.length + more, unhandled: unhandled + more, unseen: rows.filter((r) => r.state === 'waiting').length + more } } : body);
  });
  return calls;
}

// ---------------------------------------------------------------- the statistics

type Seed = [real: number, falseAlarm: number, test: number, fault: number, seen: number | null, close: number | null, extra?: { open?: number; unclassified?: number; unseen?: number }];
const counts = ([real, falseAlarm, test, fault, seen, close, x = {}]: Seed) => {
  const rated = real + falseAlarm + fault;
  const incidents = rated + test + (x.open ?? 0) + (x.unclassified ?? 0);
  return { incidents, open: x.open ?? 0, real, false_alarm: falseAlarm, test, technical_fault: fault, unclassified: x.unclassified ?? 0, rated, false_share: rated ? Math.round((100 * falseAlarm) / rated) : null,
    seen_s: seen, seen_n: seen === null ? 0 : incidents - (x.unseen ?? 0), unseen: x.unseen ?? 0, close_s: close, close_n: close === null ? 0 : incidents - (x.open ?? 0), last_at: incidents ? '2027-01-17T09:12:00Z' : null };
};
const det = (lang: Lang, i: number, kind: string, he: string, en: string, placeHe: string, placeEn: string, seed: Seed) => {
  const c = counts(seed);
  const bad = c.false_alarm + c.technical_fault;
  const look = bad >= 3 && 2 * bad >= c.rated;
  return { key: `${kind}:d${i}`, kind, name: L(lang, he, en), removed: false, place: kind === 'panel' ? null : L(lang, placeHe, placeEn), look, reason: look ? (c.false_alarm >= c.technical_fault ? 'false_alarm' : 'technical_fault') : null, counts: c };
};

/** `mixed`: the storage sensor has both false alarms and faults (review L5: the advice says them together). */
export interface StatsAnswerOpts { people?: boolean; worst?: boolean; partial?: boolean; none?: boolean; mixed?: boolean }

/** GET /incident-stats in the shape of the server (fake data). `worst`: long names and many rows; `partial`: data since the middle of the period. */
export function statsAnswer(lang: Lang, query: URLSearchParams, o: StatsAnswerOpts = {}) {
  const from = query.get('from') ?? '2026-12-20';
  const to = query.get('to') ?? '2027-01-18';
  const area = query.get('area');
  const GF: [string, string] = ['בניין א · קומת קרקע', 'Building A · Ground floor'];
  let detectors = o.none ? [] : [
    det(lang, 1, 'sensor', 'גלאי שער כניסה', 'Entrance gate sensor', ...GF, [1, 7, 1, 0, 95, 840]), det(lang, 2, 'sensor', 'גלאי גג', 'Roof sensor', 'בניין א · גג', 'Building A · Roof', [0, 0, 0, 3, 210, 5400]),
    det(lang, 3, 'camera', 'חניון מזרח', 'East car park', 'בניין א · חניון', 'Building A · Car park', [5, 1, 0, 0, 48, 620]), det(lang, 4, 'sensor', 'גלאי מחסן', 'Storage sensor', 'בניין ב · קומה 1', 'Building B · Floor 1', o.mixed ? [2, 2, 2, 1, 62, 700] : [2, 1, 2, 0, 62, 700]),
    det(lang, 5, 'panel', 'אזעקת הבניין', 'Building alarm', '', '', [1, 0, 1, 0, 130, 900]),
  ];
  if (o.worst) {
    detectors = Array.from({ length: 34 }, (_, i) => det(lang, i, 'sensor', `גלאי תנועה של המסדרון הצפוני ליד חדר המדרגות של קומת ההנהלה ${i + 1}`, `Motion sensor of the north corridor beside the stairwell of the management floor ${i + 1}`,
      'בניין המשרדים הראשי של הקמפוס הצפוני · קומת חניון תחתונה', 'The main office building of the north campus · Lower parking floor', [2, 40 - i, 12, 3, 36_000 + i, 93_784 + i]));
  }
  const total = o.none ? null : counts([9, 9, 4, 3, 72, 810, { open: 1, unclassified: 2, unseen: 1 }]);
  const day = (n: number) => new Date(Date.parse(`${to}T00:00:00Z`) - n * 86_400_000).toISOString().slice(0, 10);
  const spans = [28, 21, 14, 7, 0].map((n, i) => ({ from: n === 28 ? from : day(n + 6), to: day(n), measured: o.none || (o.partial && i < 2) ? 'none' : o.partial && i === 2 ? 'part' : 'full',
    counts: o.none || (o.partial && i < 2) ? null : counts([i, i % 3, 1, 0, 60 + 10 * i, 600 + 60 * i]) }));
  const person = (id: string, he: string, en: string, n: number[]) => ({ user_id: id, name: L(lang, he, en), active: id !== 'u3', first: n[0], first_s: n[1], assigned: n[2], closed: n[3], close_s: n[4] });
  return {
    period: { from, to, zone: 'Asia/Jerusalem', days: 30, generated_at: `${to}T10:00:00Z` }, area,
    data: { incidents_from: o.none ? null : o.partial ? '2027-01-06T08:00:00Z' : '2026-11-02T08:00:00Z', classified_from: o.none ? null : '2026-12-14T08:00:00Z', measured: o.none ? 'none' : o.partial ? 'part' : 'full',
      off: o.partial ? [{ from: '2027-01-08T08:00:00Z', to: '2027-01-09T08:00:00Z' }] : [], auto_open: !o.partial, retention_days: 365 },
    rule: { min: 3, share: 50 }, totals: total, no_detector: o.none ? 0 : 2,
    advice: { state: o.none ? 'not_enough' : 'look', detectors: detectors.filter((d) => d.look).slice(0, 3).map((d) => d.key) }, detectors,
    areas: o.none ? [] : [{ floor_id: 'f0', name: L(lang, ...GF), counts: counts([2, 7, 1, 0, 90, 800]) }, { floor_id: 'f1', name: L(lang, 'בניין ב · קומה 1', 'Building B · Floor 1'), counts: counts([3, 1, 2, 0, 62, 700]) }, { floor_id: null, name: null, counts: counts([0, 0, 1, 0, null, 120]) }],
    spans,
    handlers: o.people === false ? null : [person('u1', 'דנה כהן', 'Dana Cohen', [12, 55, 11, 10, 640]), person('u2', 'יוסי לוי', 'Yossi Levi', [8, 90, 9, 9, 1020]), person('u3', 'מיכל בר', 'Michal Bar', [5, 70, 5, 6, 880])],
    options: { areas: [{ id: 'building:b1', name: L(lang, 'בניין א', 'Building A'), level: 0 }, { id: 'floor:f0', name: L(lang, 'קומת קרקע', 'Ground floor'), level: 1 }, { id: 'floor:fr', name: L(lang, 'גג', 'Roof'), level: 1 }] },
  };
}

/** The incidents page with the statistics behind its third view. Returns the questions the page asked. */
/** `refuse`: the words of a 422 for a question; `wait`: a 429 for it (review L2: a person who asked for too much at once). */
export async function installStats(page: Page, o: StatsOpts & StatsAnswerOpts & { refuse?: (q: URLSearchParams) => string | null; wait?: (q: URLSearchParams) => string | null } = {}): Promise<string[]> {
  const lang = o.lang ?? 'he';
  const asked: string[] = [];
  await installQueue(page, o);
  await page.route(/\/api\/v1\/incident-stats(\?.*)?$/, (route) => {
    const q = new URL(route.request().url()).searchParams;
    asked.push(q.toString());
    const no = o.refuse?.(q);
    if (no) return json(route, { code: 'period_too_large', user_message: no, retryable: false, correlation_id: 'mock', details: { fields: ['from'] } }, 422);
    const slow = o.wait?.(q);
    if (slow) return json(route, { code: 'incident_stats_rate', user_message: slow, retryable: true, correlation_id: 'mock', details: { retry_after_s: 20 } }, 429);
    return json(route, statsAnswer(lang, q, o));
  });
  return asked;
}
