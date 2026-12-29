/**
 * ELEC-ONE-PLACE-2790: the sums of the meters without a backend: the server's rule (docs/changes/METER-TOTALS-2790.md) over the demo's own meters,
 * without what the demo does not have: a meter that was connected or taken out in the middle, and main meters nobody placed in one building of several. Fetched only by
 * the demo (api/electricity-totals.ts).
 */
import { controlApi } from '../api/electricity-control';
import { listMeters, meterSeries, type Meter } from '../api/electricity-meters';
import { SUB_PREFIX } from '../components/sub-area-rows';
import { spotOf, subAreaOf } from './unit-name';
import { shows } from '../components/building-filter-logic';
import type { EnergyTotal, EnergyTotals, TotalsAdapter, TotalsArea, TotalsPoint } from '../api/electricity-totals';

type M = Pick<Meter, 'id' | 'main' | 'place' | 'status' | 'today_kwh' | 'month_kwh' | 'last_report_at'>;
type Feeder = (id: string) => string | null | undefined;
const NONE: EnergyTotal = { total: null, of: null, main: null, units: null, gap: null, missing: 0, units_missing: 0, behind: 0 };

const sum = (v: readonly (number | null)[]): number | null => {
  const known = v.filter((x): x is number => x !== null);
  return known.length ? known.reduce((a, b) => a + b, 0) : null;
};

/** How many of these meters have no number; a paused one is not expected to have one. */
const lacks = (list: readonly M[], of: (m: M) => number | null): number => list.filter((m) => m.status !== 'paused' && of(m) === null).length;

/** `list`: the chosen meters; `all`: every meter of the site, for a place that holds a main meter and not all that it feeds. */
export function totalsOf(list: readonly M[], all: readonly M[], feeder: Feeder, yesterday: (id: string) => number | null): EnergyTotals {
  const together = (a: M, b: M): boolean => !a.place || !b.place || a.place.building_id === b.place.building_id;
  const above = (id: string): string[] => {
    const up: string[] = [];
    for (let at = feeder(id); at && at !== id && !up.includes(at); at = feeder(at)) up.push(at);
    return up;
  };
  const feeds = new Set(all.flatMap((m) => above(m.id)));
  const holds = (m: M): boolean => !!m.main || feeds.has(m.id);
  // what a meter at the top covers: the meters the tree puts under it; when nobody placed it, every ordinary meter of its building
  const covers = (top: M, m: M): boolean => (feeds.has(top.id) ? above(m.id).includes(top.id) : feeder(m.id) === undefined && together(top, m));
  const inside = new Set(list.map((m) => m.id));
  const units = list.filter((m) => !holds(m));
  let tops = list.filter((m) => holds(m) && !above(m.id).some((id) => inside.has(id)));
  // a main meter that stands on a floor feeds other floors too: it says nothing about that floor, unless it is alone there
  if (units.length) tops = tops.filter((t) => !all.some((m) => !holds(m) && !inside.has(m.id) && covers(t, m)));
  const loose = tops.filter((m) => m.main && feeder(m.id) === undefined);
  const several = loose.some((a) => tops.some((b) => a !== b && together(a, b)));
  const rest = units.filter((m) => !tops.some((t) => covers(t, m)));
  const period = (of: (m: M) => number | null, from?: EnergyTotal['of']): EnergyTotal => {
    // a main meter without a number, or one that stopped in the middle and measured less than the units behind it: they stand for it
    const silent = tops.filter((t) => of(t) === null || (t.status === 'stale' && (sum(units.filter((m) => covers(t, m)).map(of)) ?? 0) > (of(t) ?? 0)));
    const said = from ?? (!several && silent.length < tops.length ? 'main' : 'units');
    const below = sum(units.map(of));
    // the other main meters stay
    const counted = said === 'main' ? [...tops.filter((t) => of(t) === null || !silent.includes(t)), ...rest, ...units.filter((m) => silent.some((t) => covers(t, m)))] : units;
    const total = sum(counted.map(of));
    return {
      total, of: total === null ? null : said, main: several || silent.length ? null : sum(tops.map(of)), units: below, gap: said === 'main' && total !== null && below !== null ? total - below : null,
      missing: lacks([...new Set([...tops, ...counted])], of) + silent.filter((t) => of(t) !== null).length, units_missing: lacks(units, of),
      behind: counted.filter((m) => m.status === 'stale' && of(m) !== null).length,
    };
  };
  if (!list.length) return { reason: 'no_meters', main_ids: [], unit_ids: [], now: null, today: NONE, yesterday: NONE, month: NONE };
  const today = period((m) => m.today_kwh);
  // main meters nobody placed are not named: nobody knows what each of them feeds
  const known = several ? [] : tops;
  const last = known.filter((m) => m.status !== 'reporting').map((m) => m.last_report_at);
  return {
    reason: several ? 'several_mains' : null, main_ids: known.map((m) => m.id), unit_ids: units.map((m) => m.id), now: null,
    today, yesterday: period((m) => yesterday(m.id), today.of ?? undefined), month: period((m) => m.month_kwh),
    main_silent_since: last.every((t) => t) ? (last.sort()[0] ?? null) : null,
  };
}

/** What a place is called in the address of the meters page: a floor, a unit, the shared meters of a floor, an area, a sub-area of a floor; and in the control page one kind of a floor. */
export function inArea(m: Meter, area: string, board: boolean): boolean {
  if (area.startsWith(SUB_PREFIX)) return subAreaOf(m)?.sub_area_id === area.slice(SUB_PREFIX.length);
  if (!area.startsWith('floor:')) return (spotOf(m).id ?? '_none') === area;
  const [floor, kind] = area.slice(6).split('|');
  const mine = board || m.main ? 'board' : m.place?.unit_id ? (m.place.unit_kind ?? '') : 'shared';
  return (m.floor_id ?? m.floor_name ?? '_none') === floor && (kind === undefined || kind === mine);
}

export const demoTotals: TotalsAdapter = {
  async totals(ask) {
    const [all, told] = await Promise.all([listMeters(), controlApi().control(ask.building ?? '').then((c) => new Map(c.meters.map((m) => [m.meter_id, m])), () => null)]);
    const { values } = (await controlApi().sums()) ?? { values: null };
    const whole = !!ask.as_set && !!ask.area && values?.place_sums === 'building';
    const { building } = ask;
    const area = whole ? null : ask.area;
    const known = building ? all.filter((m) => shows(m.buildings, building)) : all;
    const list = area ? known.filter((m) => inArea(m, area, ['main', 'board'].includes(told?.get(m.id)?.role ?? ''))) : known;
    const feeder = (id: string) => (told?.get(id)?.placed ? told.get(id)?.parent_id : undefined);
    const said = totalsOf(list, all, feeder, (id) => told?.get(id)?.yesterday_kwh ?? null);
    const units = list.filter((m) => said.unit_ids.includes(m.id));
    const areas = new Map<string, TotalsArea>();
    for (const m of units) {
      const id = spotOf(m).id ?? '_none';
      const a = areas.get(id) ?? { id, name: m.place ? null : m.area_name, floor_id: m.floor_id, floor_name: m.floor_name, unit_kind: m.place?.unit_kind ?? null, unit_label: m.place?.unit_label ?? null, today: null, missing: 0 };
      areas.set(id, { ...a, today: sum([a.today, m.today_kwh]), missing: a.missing + lacks([m], (x) => x.today_kwh) });
    }
    let points: TotalsPoint[] | null = null;
    if (ask.by && ask.from) {
      const by = new Map<string, number>();
      const counted = said.today.of === 'main' ? list.filter((m) => said.main_ids.includes(m.id)) : units;
      const step = ask.by === 'hour' ? '1h' : '1d';
      const lines = await Promise.all(counted.map((m) => meterSeries(m.id, step, ask.from ?? '', ask.to ?? new Date().toISOString())));
      for (const p of lines.flat()) by.set(p.t, (by.get(p.t) ?? 0) + p.kwh);
      points = [...by].sort(([a], [b]) => (a < b ? -1 : 1)).map(([t, total]) => ({ t, total }));
    }
    return { ...said, unplaced_dash: values?.unplaced_mains === 'dash', whole_building: whole, points, areas: [...areas.values()] };
  },
};
