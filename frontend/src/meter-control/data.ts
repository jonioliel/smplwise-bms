import { listMeters, spotOf, type Meter } from '../api/electricity-meters';
import { elec } from '../api/electricity-billing';
import { measurementsNow, sinceOf, specs } from './fixtures';
import { alertsOf, readingsOf, type ControlMeter, type Measured, type MeterAlert } from './model';

export interface Control {
  /** The list of the meters page itself: its totals (`summarize`) and its places tree (`buildAreaTree`) are taken from it, not worked out again. */
  list: Meter[];
  meters: ControlMeter[];
  alerts: Map<string, readonly MeterAlert[]>;
  /** The setting "a meter does not report after", in minutes. */
  silentAfter: number;
}

const at = (iso: string | null): number | null => (iso ? Date.parse(iso) : null);

/**
 * METER-CONTROL-2780 (MOCKUP): what the meter control page is made of - the meters page's own list, what was measured now, and the accounts
 * that hold each meter. In the product the second one is `GET /energy/measurements`; which meter feeds which, the model and the address on the
 * gateway are not in any answer yet and come from the sample (docs/changes/METER-CONTROL-2780.md, "What the server still has to say").
 */
let now: Control | null = null;
/** What was loaded last (the first load is before the mockup shows). */
export const controlNow = (): Control => now ?? { list: [], meters: [], alerts: new Map(), silentAfter: 0 };

export async function loadControl(): Promise<Control> {
  const [list, accounts] = await Promise.all([listMeters(), elec().listAccounts()]);
  const answer = measurementsNow();
  const measured = new Map(answer.items.map((m) => [m.meter_id, m]));
  const spec = new Map(specs().map((s, i) => [s.id, { ...s, address: i + 1, gateway: i < 60 ? 1 : 2 }]));
  const meters = list.map((m): ControlMeter => {
    const got: Measured | undefined = measured.get(m.id);
    const s = spec.get(m.id);
    const mine = accounts.map((a) => a.account).filter((a) => a.formula.meter_ids.includes(m.id));
    // whoever rents the unit; a meter two accounts share belongs to the building
    const owner = mine.length === 1 ? mine[0]?.customer : null;
    const spot = spotOf(m);
    return {
      id: m.id, name: m.name, status: m.status, role: s?.role ?? (m.main ? 'board' : 'unit'), parent: s?.parent ?? null, model: s?.model ?? '', type: s?.type ?? 'shared', address: s?.address ?? 0, gateway: s?.gateway ?? 0,
      floor: m.floor_id ?? '', floorName: m.floor_name ?? '', spotId: spot.id ?? '', spot: spot.name ?? '',
      customer: owner?.name ?? null, customerId: owner?.id ?? null, accounts: mine.map((a) => ({ id: a.id, name: a.name })),
      powerReadAt: at(got?.link.power_read_at ?? null), detailReadAt: at(got?.link.detail_read_at ?? null), values: got && m.status !== 'paused' ? readingsOf(got) : {},
      reading: m.reading_kwh, today: m.today_kwh, month: m.month_kwh,
    };
  });
  now = { list, meters, alerts: new Map(meters.map((m) => [m.id, alertsOf(m, meters, sinceOf)])), silentAfter: Math.round(answer.not_reporting_after_seconds / 60) };
  return now;
}
