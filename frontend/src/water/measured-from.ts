/** WATER-METER-MID-MONTH-2820: a draft whose meter was measured for only a part of its period - it was added to the system later, and nobody typed what it
 * showed on the first day. Said at the head of the draft, for each such meter: from when. The sum is not changed and the issue is not held. What can be done
 * is the card of the opening reading, on the same page (WATER-OPENING-READING-2830). */
import { html, nothing } from 'lit';
import type { Bill } from '../api/water-billing';
import { alertBox } from '../electricity/elec-ui';
import { fmtDate } from '../electricity/format';
import { wt } from './i18n';
import { zonedDayKey } from './zone-time';

/** How far before a meter was added its opening reading is accepted (energy_calibration.HEAD_BACKDATE_S). */
const BACK_DAYS = 62;

type Meter = NonNullable<Bill['snapshot']['meters']>[number];
const zoneOf = (b: Bill) => b.snapshot.period?.timezone ?? 'Asia/Jerusalem';

/** Whether the opening reading of this meter is offered. The days of a corrected bill are billed: a reading typed now is not counted. */
export function mayTypeOpening(b: Bill, m: Meter): boolean {
  if (b.state !== 'draft' || b.replaces_bill_id || (m.start.kind !== 'first_reading' && m.start.kind !== 'none')) return false;
  const far = m.start.kind === 'first_reading' ? (Date.parse(zonedDayKey(new Date(m.start.at), zoneOf(b))) - Date.parse(b.period.from)) / 86_400_000 : 0;
  return far <= BACK_DAYS;
}

export function measuredFrom(b: Bill) {
  const from = b.snapshot.period?.from;
  if (b.state !== 'draft' || !from) return nothing;
  const zone = zoneOf(b);
  const late = (b.snapshot.meters ?? []).map((m) => ({ ...m, day: m.start.kind === 'first_reading' ? zonedDayKey(new Date(m.start.at), zone) : '' })).filter((m) => m.day > from);
  return late.map((m) => html`<div data-measured-from=${m.meter_id}>${alertBox('warn', wt('measuredFrom', { name: m.name, at: fmtDate(m.day), from: fmtDate(from) }))}</div>`);
}
