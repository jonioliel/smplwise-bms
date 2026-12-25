/**
 * METER-CONTROL-2780: what the meter control page is made of. The meters, their state, their reading, today and the month are the list of the
 * meters page (`GET /energy/meters`); the values of now are `GET /energy/measurements`; what feeds what, whose it is, the differences and the
 * alerts are `GET /energy/control`. Nothing is asked twice and nothing is worked out twice.
 */
import { listMeters, type Meter } from '../api/electricity-meters';
import { controlApi, type MeterControl } from '../api/electricity-control';
import type { EnergyTotals } from '../api/electricity-totals';
import { shows, type BuildingFilterMeta } from '../components/building-filter-logic';
import type * as Wire from '../api/generated/wire-consumption';
import { kindName, spotOf } from '../electricity/unit-name';
import { mt } from '../i18n/meter-control';
import { ALERT_KINDS, ms, readingsOf, type ControlMeter, type Limits, type MeterAlert, type Slot } from './model';
import { setNow } from './time';

export interface Control {
  /** The list of the meters page itself: its totals (`summarize`) and its places tree (`buildAreaTree`) are taken from it, not worked out again. */
  list: Meter[];
  meters: ControlMeter[];
  alerts: ReadonlyMap<string, readonly MeterAlert[]>;
  limits: Limits;
  /** The whole building now, as the server reads it: from the main meter, or added up from the meters nothing feeds. */
  summary: Wire.ControlSummary;
  /** ELEC-ONE-PLACE-2790: how much the whole building used, by the one rule of every screen. */
  totals: EnergyTotals | null;
  /** The building it was asked for ('' = all). */
  building: string;
  tree: Wire.ControlTree;
  reason: MeterControl['reason'];
  /** METERS-DIAGRAM-ALL-2830: whether the server lets this person see all the meters in one diagram (facility managers). */
  wholeTree: boolean;
  /** When this was answered (ms). */
  at: number;
  /** The buildings of the installation, when it has several. */
  buildings: BuildingFilterMeta | null;
}

/** The kinds of units in the order people look for them; a kind the building named itself comes between the homes and the parking spaces. */
const FIRST = ['board', 'shop', 'office', 'apartment'];
const LAST = ['parking', 'storage', 'vacant', '', 'shared'];
export const typesOf = (meters: readonly ControlMeter[]): string[] => {
  const all = [...new Set(meters.map((m) => m.type))];
  const rank = (t: string) => (FIRST.includes(t) ? FIRST.indexOf(t) : LAST.includes(t) ? 100 + LAST.indexOf(t) : 50);
  return all.sort((a, b) => rank(a) - rank(b));
};

function typeOf(w: Wire.ControlMeter, m: Meter): { type: string; typeName: string } {
  if (w.role === 'main' || w.role === 'board' || m.main) return { type: 'board', typeName: mt('ty_board') };
  if (m.place?.unit_id) return { type: m.place.unit_kind ?? '', typeName: kindName(m.place.unit_kind) };
  return { type: 'shared', typeName: mt('ty_shared') };
}

/** One alert of the server, on the meter of the page. */
export const alertOn = (meter: ControlMeter, a: Wire.MeterAlert): MeterAlert => ({
  kind: a.kind, meter, value: a.value, limit: a.limit, slot: (a.slot ?? '') as Slot, missing: a.missing, otherUnit: a.other_unit,
  // a counter that never moved has no beginning: the day the alert was written is not when it stopped
  since: a.kind === 'never' ? null : ms(a.started_at), until: ms(a.ended_at),
});

export function controlOf(all: readonly Meter[], said: MeterControl, measured: Wire.MeasurementList, building = ''): Control {
  const got = new Map(measured.items.map((m) => [m.meter_id, m]));
  const told = new Map(said.meters.map((m) => [m.meter_id, m]));
  const list = all.filter((m) => shows(m.buildings, building) && told.has(m.id));
  const meters = list.map((m): ControlMeter => {
    const w = told.get(m.id) as Wire.ControlMeter;
    const now = got.get(m.id);
    const spot = spotOf(m);
    const type = typeOf(w, m);
    return {
      id: m.id, name: m.name.trim() || mt('noName'), status: m.status, role: w.role, parent: w.parent_id, placed: w.placed, model: w.model ?? '', address: w.address, ...type,
      floor: m.floor_id ?? m.floor_name ?? '_none', floorName: m.floor_name ?? '', spotId: spot.id ?? '', spot: spot.name ?? '',
      customer: w.customer?.name ?? null, customerId: w.customer?.id ?? null, accounts: w.accounts,
      whose: w.customer?.name ?? (w.accounts.length > 1 ? (w.accounts.length === 2 ? mt('inTwo') : mt('inMany', { n: w.accounts.length })) : w.role === 'unit' && said.customers_visible ? mt('noCustomer') : type.typeName),
      powerReadAt: ms(now?.link.power_read_at ?? null), detailReadAt: ms(now?.link.detail_read_at ?? null), values: now && m.status !== 'paused' ? readingsOf(now) : {},
      reading: m.reading_kwh, today: m.today_kwh, month: m.month_kwh, yesterday: w.yesterday_kwh,
      gap: w.gap && { own: w.gap.own_kw, sum: w.gap.sum_kw, gap: w.gap.gap_kw, pct: w.gap.gap_pct, missing: w.gap.missing, count: w.gap.count },
      below: w.below ? { load: w.below.load_kw, worked: w.below.worked, measured: w.below.measured, count: w.below.count } : null,
    };
  });
  const alerts = new Map(meters.map((m) => [m.id, said.alerts.filter((a) => a.meter_id === m.id).map((a) => alertOn(m, a)).sort((a, b) => ALERT_KINDS.indexOf(a.kind) - ALERT_KINDS.indexOf(b.kind))]));
  return { list, meters, alerts, limits: said.limits, summary: said.summary, totals: said.summary.totals ?? null, building, tree: said.tree, reason: said.reason, wholeTree: said.whole_tree === true, at: ms(said.now) ?? Date.now(), buildings: said.building_filter ?? null };
}

export async function loadControl(building = '', known: readonly Meter[] | null = null): Promise<Control> {
  const api = controlApi();
  const [list, said, measured] = await Promise.all([known ?? listMeters(), api.control(building), api.measured()]);
  setNow(said.now);
  return controlOf(list, said, measured, building);
}
