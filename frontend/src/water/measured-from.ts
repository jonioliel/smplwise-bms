/** WATER-METER-MID-MONTH-2820: a draft whose meter was measured for only a part of its period - it was added to the system later, and nobody typed what it
 * showed on the first day. Said at the head of the draft, for each such meter: from when, and what can be done. The sum is not changed and the issue is not held. */
import { html, nothing } from 'lit';
import type { Bill } from '../api/water-billing';
import { alertBox } from '../electricity/elec-ui';
import { fmtDate } from '../electricity/format';
import { wt } from './i18n';
import { zonedDayKey } from './zone-time';

/** How far before a meter was added its opening reading is accepted (energy_calibration.HEAD_BACKDATE_S). */
const BACK_DAYS = 62;

export function measuredFrom(b: Bill, mayType: boolean) {
  const from = b.snapshot.period?.from;
  if (b.state !== 'draft' || !from) return nothing;
  const zone = b.snapshot.period?.timezone ?? 'Asia/Jerusalem';
  const late = (b.snapshot.meters ?? []).map((m) => ({ ...m, day: m.start.kind === 'first_reading' ? zonedDayKey(new Date(m.start.at), zone) : '' })).filter((m) => m.day > from);
  const offers = mayType && !b.replaces_bill_id; // the days of a corrected bill are billed: a reading typed now is kept, and not counted
  return late.map((m) => {
    const far = (Date.parse(m.day) - Date.parse(from)) / 86_400_000 > BACK_DAYS;
    return html`<div data-measured-from=${m.meter_id}>${alertBox('warn', html`${wt('measuredFrom', { name: m.name, at: fmtDate(m.day), from: fmtDate(from) })}
      ${offers && !far ? html`${wt('measuredFromHow', { from: fmtDate(from) })} <a class="lnk" href=${`#/infra/water/meters?meter=${encodeURIComponent(m.meter_id)}`}>${wt('measuredFromLink')}</a>` : nothing}`)}</div>`;
  });
}
