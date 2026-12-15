/**
 * ALARM-STATS-2670: the statistics of the live incidents (smplwise_vms/backend/smplwise/routers/incident_stats.py):
 *   GET /incident-stats?from=&to=&area=   which detector needs a look, response times, by place and over time; operators only for whoever
 *                                         manages people (`handlers`, else null)
 * The pure helpers are what tests/unit-alarm-stats-2670.spec.ts checks. Without a backend (the demo / design mode) the answer comes from
 * api/incident-stats-demo.ts.
 */
import { get } from './client';
import { isApi } from './session';
import { addDays, zoneDay } from './viewing-report';
import type { IncidentStats, StatsArea, StatsCounts, StatsDetector, StatsHandler, StatsSpan } from './generated/wire-incident-stats';

export type { IncidentStats, StatsArea, StatsCounts, StatsDetector, StatsHandler, StatsSpan };
export type StatsTab = 'detectors' | 'areas' | 'time' | 'people';
export const STATS_PRESETS = ['7', '30', '90', 'custom'] as const;
export type StatsPreset = (typeof STATS_PRESETS)[number];
/** One question: local days `YYYY-MM-DD` of the installation's zone ('' = the server's default, the last 30 days) and a place. */
export interface StatsQuery { from: string; to: string; area: string }

export async function loadStats(q: StatsQuery): Promise<IncidentStats> {
  if (!isApi()) return (await import('./incident-stats-demo')).demoStats(q); // the demo store loads on demand (CR-MOCKS-LAZY-2436)
  const s = statsQuery(q);
  return get<IncidentStats>(s ? `incident-stats?${s}` : 'incident-stats');
}

/** The query string: only what is set; a period needs both of its days. */
export function statsQuery(q: StatsQuery): string {
  const p = new URLSearchParams();
  if (q.from && q.to) {
    p.set('from', q.from);
    p.set('to', q.to);
  }
  if (q.area) p.set('area', q.area);
  return p.toString();
}

/** The days of a preset ending today. */
export const statsRange = (preset: Exclude<StatsPreset, 'custom'>, today: string): { from: string; to: string } => ({ from: addDays(today, 1 - Number(preset)), to: today });

/** Which preset a range is (`custom` when it is none of them). */
export function statsPresetOf(from: string, to: string, today: string): StatsPreset {
  for (const p of ['7', '30', '90'] as const) {
    const r = statsRange(p, today);
    if (r.from === from && r.to === to) return p;
  }
  return 'custom';
}

/** How many rows one page of a table holds at most in a window that high: the page never scrolls, so a low window shows fewer rows. A
 * phone that shows the two date fields of a range has one row less. The upper bound of a page: the view measures after the layout and
 * takes rows away while the table and the lines around it (the advice, the figures, the foot) do not fit (incidents/row-fit.ts), so the
 * bound is what the lowest such screen can hold, not less (15.12: a 375x667 phone was given 2 rows with room for 4). */
export function statsPerPage(height: number, phone: boolean, custom: boolean): number {
  if (!phone) return height >= 860 ? 10 : height >= 760 ? 8 : 6;
  const rows = height >= 800 ? 8 : height >= 720 ? 6 : 5;
  return custom ? Math.max(1, rows - 1) : rows;
}

/** The detectors worth a look, in the server's order. */
export const toLookAt = (r: IncidentStats): StatsDetector[] => r.advice.detectors.map((k) => r.detectors.find((d) => d.key === k)).filter((d): d is StatsDetector => !!d);

/** The alarms of a detector that point at it: false ones and technical faults. */
export const badCount = (c: StatsCounts): number => c.false_alarm + c.technical_fault;

/** What the advice line says about a detector worth a look. The rule counts false alarms and faults together, so when both kinds are
 * there the line says their sum (review L5: "2 false alarms of 5" under a rule of "at least 3" read as a contradiction). */
export function lookReason(c: StatsCounts): { key: 'lookFalse' | 'lookFault' | 'lookBoth'; n: number; of: number } {
  if (c.false_alarm && c.technical_fault) return { key: 'lookBoth', n: badCount(c), of: c.rated };
  return c.technical_fault > c.false_alarm ? { key: 'lookFault', n: c.technical_fault, of: c.rated } : { key: 'lookFalse', n: c.false_alarm, of: c.rated };
}

/** Today in the installation's zone, which the server names in every answer (`period.zone`); '' before the first answer - nothing asks
 * for a day before it (the first question has no dates). Review L7: no zone is assumed. */
export const statsToday = (r: Pick<IncidentStats, 'period'> | null | undefined, now: Date): string => (r ? zoneDay(now, r.period.zone) : '');
