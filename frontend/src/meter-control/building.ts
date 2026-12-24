/**
 * METER-CONTROL-2780: the one invented building of the mockup and of the tests, handed to the demo stores the electricity pages already read from: the
 * meters (their list, readings, days, counters, manual readings), the accounts with their customers, bills and prices, and the wizard that
 * connects meters, and what the meters measure now. So the meters page, the meter control page, the meter's page, an account and a customer say the same numbers about the same
 * meter - each through its own real code. Loaded only in the mockup's address (boot.ts); nothing here is in the product.
 */
import { demoMeterBuilding, type Meter, type MeterEpoch, type MeterStatus } from '../api/electricity-meters';
import { demoReadingsBuilding, fixtureReadingLog, type ReadingLog } from '../api/electricity-readings';
import { seedBuilding, type DemoBuilding } from '../api/electricity-billing-mock';
import { demoConnectBuilding, demoFound } from '../electricity/connect-mock';
import * as base from '../electricity/fixtures';
import type { FormulaAst } from '../electricity/elec-formula';
import { demoControlBuilding } from '../electricity/control-mock';
import { demoVirtualBuilding, type Seed } from '../electricity/virtual-mock';
import { mt } from '../i18n/meter-control';
import { vt } from '../i18n/virtual-meters';
import { allOf } from '../virtual-meters/words';
import { FAMILIES, FLOORS, INSTALLED, NOW, OFFICES, OWN_TIME, SHOPS, counterAt, dayOf, floorName, historyAnswer, hoursOf, lastReport, linesNow, measurementsNow, nextDay, sinceOf, specs, typeName, usedIn, usedThisMonth, usedToday, usedYesterdayByNow } from './fixtures';
import { standStill } from './time';

const TODAY = '2026-12-22';
const iso = (t: number): string => new Date(t).toISOString();
/** The start of a local day given as YYYY-MM-DD. */
const dayAt = (d: string): number => new Date(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10))).getTime();
const BUILDING = { building_id: 'b1', building_name: mt('b_name') };

// ---- the customers and their accounts: every meter of a unit is in the account of whoever rents the unit
const F = (m: string): FormulaAst => ({ m });
const part = (k: string, m: string): FormulaAst => ({ op: '*', args: [{ n: k }, { m }] });
const sum = (xs: FormulaAst[]): FormulaAst => xs.slice(1).reduce((a, x): FormulaAst => ({ op: '+', args: [a, x] }), xs[0] as FormulaAst);
const nameOf = (key: string): string =>
  key === 'hotel' ? mt('hotel') : key === 'house' ? mt('n_house') : ((key.startsWith('f') ? FAMILIES : key.startsWith('s') ? SHOPS : OFFICES)[Number(key.slice(1)) - 1] ?? '');

interface Rented {
  key: string;
  name: string;
  meters: string[];
}
function rented(): Rented[] {
  const by = new Map<string, Rented>();
  for (const s of specs()) if (s.customer && s.role !== 'board') by.set(s.customer, { key: s.customer, name: nameOf(s.customer), meters: [...(by.get(s.customer)?.meters ?? []), s.id] });
  // the unit they live or work in first, then its parking space and storage room
  const extra = (id: string) => (/^(ev|st)\d/.test(id) ? 1 : 0);
  for (const r of by.values()) r.meters.sort((a, b) => extra(a) - extra(b));
  const rank = (k: string) => ['s', 'o', 'hotel', 'f', 'house'].findIndex((x) => (x.length > 1 ? k === x : /^[sof]\d/.test(k) && k.startsWith(x)));
  return [...by.values()].sort((a, b) => rank(a.key) - rank(b.key) || Number(a.key.slice(1)) - Number(b.key.slice(1)));
}
interface Account {
  id: string;
  name: string;
  customer: string;
  ast: FormulaAst;
  meters: string[];
  tariff: 't1' | 't2' | 't3';
}
/** An office's parking space is an account of its own; the hotel takes half of the first chiller, the building the other half. */
function accountsOf(r: Rented): Account[] {
  const unit = (id: string) => specs().find((s) => s.id === id)?.name ?? '';
  const one = (id: string, name: string, meters: string[], ast: FormulaAst, tariff: Account['tariff']): Account => ({ id, name, customer: r.key, ast, meters, tariff });
  if (r.key === 'hotel') return [one('a-hotel', r.name, [...r.meters, 'chill1'], sum([...r.meters.map(F), part('0.5', 'chill1')]), 't1')];
  if (r.key === 'house') return [one('a-house', mt('acc_shared'), r.meters, sum(r.meters.map((m) => (m === 'chill1' ? part('0.5', m) : F(m)))), 't2')];
  if (r.key.startsWith('o')) return r.meters.map((m, i) => one(`a-${r.key}${i ? `-${i + 1}` : ''}`, `${r.name} - ${unit(m)}`, [m], F(m), 't1'));
  return [one(`a-${r.key}`, `${r.name} - ${unit(r.meters[0] ?? '')}`, r.meters, sum(r.meters.map(F)), r.key.startsWith('f') ? 't3' : 't1')];
}

// ---- the meters, as the meters page reads them
function meters(accounts: readonly Account[]): Meter[] {
  return specs().map((s): Meter => {
    const last = lastReport(s.id);
    const used = accounts.filter((a) => a.meters.includes(s.id)).map((a) => a.name);
    const status: MeterStatus = s.paused ? 'paused' : last.silent ? 'stale' : 'reporting';
    return {
      id: s.id, name: s.name, device_id: null, device_name: null, entity_name: null, area_id: null, area_name: null, floor_id: s.floor, floor_name: floorName(s.floor), status,
      ...(s.blank ? { reading_kwh: null, last_report_at: null, today_kwh: null, month_kwh: null } : { reading_kwh: counterAt(s.id), last_report_at: iso(last.at), today_kwh: usedToday(s.id), month_kwh: usedThisMonth(s.id) }), accounts: used, accounts_count: used.length, revision: 1,
      silent_after: OWN_TIME[s.id] ?? null, main: s.role === 'main' || s.role === 'board', ratio: s.role === 'main' ? 200 : s.role === 'board' ? 80 : 1, max_kw: s.role === 'main' ? 1000 : s.role === 'board' ? 100 : 40,
      place: { floor_id: s.floor, floor_name: floorName(s.floor), ...BUILDING, unit_id: s.unit ? `un-${s.id}` : null, unit_label: s.unit?.label ?? null, unit_kind: s.unit?.kind ?? null },
    };
  });
}
function epochs(id: string): MeterEpoch[] {
  const s = specs().find((x) => x.id === id);
  if (s?.blank) return [];
  const at = s?.replaced;
  const first: MeterEpoch = { started_at: iso(INSTALLED + 9 * 3_600_000), ended_at: at ? iso(at + 10 * 3_600_000) : null, start_reading_kwh: id === 'main' ? 0 : (s?.start ?? 0), reason: 'install', note: '' };
  return at ? [first, { started_at: iso(at + 10 * 3_600_000), ended_at: null, start_reading_kwh: 0, reason: 'replace', note: mt('ep_note') }] : [first];
}
/** The chart of the meter's card: the same days the sums are made of. A day nobody read has no bar. */
function series(id: string, points: number, stepMs = 86_400_000): { t: string; kwh: number }[] {
  if (stepMs < 86_400_000) return hoursOf(id).map((h) => ({ t: iso(h.t), kwh: h.kwh }));
  const out: { t: string; kwh: number }[] = [];
  const today = dayAt(TODAY);
  const d = new Date(today);
  for (let t = new Date(d.getFullYear(), d.getMonth(), d.getDate() - points + 1).getTime(); t <= today; t = nextDay(t)) {
    const kwh = dayOf(id, t);
    if (kwh !== null) out.push({ t: iso(t + 12 * 3_600_000), kwh });
  }
  return out;
}

/** What the counter of the system showed at a moment; null after the meter's last reading. */
function counter(id: string, at: string): number | null {
  const t = Date.parse(at);
  if (t > lastReport(id).at + 3_600_000) return null;
  const d = new Date(t);
  return counterAt(id, new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime());
}
/** The readings a person took. The main meter: a reading of its own dial and a calibration by it, then a reading a month later that shows a small
 * drift, so the product offers a factor. A shop: two readings that agree with the system. */
function readingLog(id: string): ReadingLog {
  const like = fixtureReadingLog(id === 'main' || id === 'sh1' ? 'm1' : id);
  const log: ReadingLog = { ...like, meter_id: id, billed_until: iso(dayAt('2026-12-01')), first_calibration_date: '2026-12-01' };
  if (!like.items.length) return log;
  const main = id === 'main';
  const [later, first] = ['2026-12-01T06:10:00Z', '2026-11-02T06:05:00Z'] as const;
  const r3 = (v: number) => Math.round(v * 1000) / 1000;
  const own = (at: string) => r3((counter(id, at) ?? 0) - (main ? 1385.5 : 0));
  const DRIFT = 0.0021;
  log.items = like.items.slice(0, 2).map((r, i) => {
    const at = i ? first : later;
    const value = r3(own(at) + (main ? 1385.5 + (i ? 0 : (own(later) - own(first)) * DRIFT) : [0.42, 0.18][i] ?? 0));
    return { ...r, read_at: at, created_at: at, value_kwh: value, value_wh: Math.round(value * 1000), typed_value: String(value), system_kwh: own(at), deviation_kwh: r3(value - own(at)), note: main && i ? mt('rd_note') : null, created_by_name: mt('by_name') };
  });
  if (!main) return { ...log, calibrations: [], calibration: fixtureReadingLog('none').calibration, suggestion: null };
  log.calibrations = like.calibrations.map((c) => ({ ...c, effective_date: '2026-11-02', effective_from: iso(dayAt('2026-11-02')), created_at: first, anchor_reading_id: 'r1', created_by_name: mt('by_name') }));
  log.calibration = { ...like.calibration, effective_date: '2026-11-02' };
  log.suggestion = like.suggestion ? { ...like.suggestion, factor: (1 + DRIFT).toFixed(4) } : null;
  return log;
}

// ---- the accounts, the bills and the prices
function billing(accounts: readonly Account[], list: readonly Rented[]): DemoBuilding {
  const by = new Map(list.map((r, i) => [r.key, { r, no: String(i + 1).padStart(4, '0') }]));
  const unit = (r: Rented) => specs().find((s) => s.id === r.meters[0])?.name ?? '';
  const slug = (k: string) => k.replace(/^f(?=\d)/, 'home').replace(/^s(?=\d)/, 'shop').replace(/^o(?=\d)/, 'office');
  const version = (id: string, price: string, price_mode: 'ex_vat' | 'inc_vat') => ({ id, name: '', effective_from: '2026-01-01', price, price_mode });
  const months = Array.from({ length: 14 }, (_, i) => new Date(2025, 9 + i, 1)).map((d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  const bill = (a: Account, i: number, ym: string, to: string, state: 'paid' | 'sent' | 'issued', issued: string) => ({
    a: a.id, from: `${ym}-01`, to, state, issued, number: `${ym}-${by.get(a.customer)?.no ?? i}${/-2$/.test(a.id) ? '/2' : ''}`,
  });
  return {
    today: TODAY,
    months,
    meters: specs().map((s) => {
      const last = lastReport(s.id);
      return { id: s.id, name: s.name, area: '', floor: floorName(s.floor), reading: counterAt(s.id), today: usedToday(s.id) ?? 0, month: usedThisMonth(s.id) ?? 0, last: usedIn(s.id, dayAt('2026-11-01'), dayAt('2026-11-30')) ?? 0, status: s.paused ? 'paused' : last.silent ? 'stale' : 'ok' };
    }),
    customers: list.map((r) => ({ id: `c-${r.key}`, customer_number: by.get(r.key)?.no ?? '', name: r.name, revision: 1, address: mt('w_address', { unit: unit(r) }), phone: `050-0000${by.get(r.key)?.no.slice(1) ?? '000'}`, email: `${slug(r.key)}@example.co.il`, tax_id: '', notes: '' })),
    tariffs: [
      { id: 't1', name: mt('t_business'), currency: 'ILS', kind: 'fixed', used_by: 0, current: null, versions: [version('t1v1', '0.5430', 'ex_vat')] },
      { id: 't3', name: mt('t_home'), currency: 'ILS', kind: 'fixed', used_by: 0, current: null, versions: [version('t3v1', '0.6402', 'inc_vat')] },
      { id: 't2', name: mt('t_shared'), currency: 'ILS', kind: 'fixed', used_by: 0, current: null, versions: [version('t2v1', '0.6211', 'inc_vat')] },
    ],
    accounts: accounts.map((a) => ({ id: a.id, name: a.name, customer_id: `c-${a.customer}`, ast: a.ast, tariff_id: a.tariff, months: 1, anchor_day: 1, anchor_month: 1, first: '2025-10-01', auto: a.customer === 'house' ? 'off' : 'draft', revision: 1 })),
    kwh: (id, from, to) => usedIn(id, dayAt(from), dayAt(to)) ?? 0,
    endReading: (id, to) => counterAt(id, dayAt(to)),
    lastReport: (id) => iso(lastReport(id).at),
    bills: [
      ...accounts.map((a, i) => (a.customer === 'house' ? { a: a.id, from: '2026-11-01', to: '2026-11-30', state: 'draft' as const, issued: null, number: null, origin: 'auto' as const } : bill(a, i, '2026-11', '2026-11-30', i % 4 === 0 ? 'issued' : i % 4 === 1 ? 'sent' : 'paid', '2026-12-02'))),
      ...accounts.map((a, i) => bill(a, i, '2026-10', '2026-10-31', 'paid', '2026-11-02')),
    ],
  };
}

// ---- the wizard: everything the building has is connected but two new meters
function found(): ReturnType<typeof demoFound> {
  const like = demoFound(8).items[3] as ReturnType<typeof demoFound>['items'][number];
  const floors = FLOORS.map((f) => ({ id: f, name: floorName(f), ...BUILDING }));
  const units = specs().flatMap((s) => (s.unit ? [{ id: `un-${s.id}`, label: s.unit.label, kind: s.unit.kind ?? '', floor_id: s.floor }] : []));
  const at = measurementsNow().items;
  const item = (id: string, name: string, floor: string, unitId: string | null, value: number, main: boolean, link: (typeof like)['link'], already: boolean): typeof like => ({
    ...like, device_id: `dev-${id}`, name, main, link, place: { floor_id: floor, unit_id: unitId }, place_from: 'name', already_meter_id: already ? id : null, already_name: already ? name : null, counter: { ...like.counter, ref: `sensor.demo_${id}_energy`, value },
  });
  return {
    items: [
      item('new1', mt('n_new1'), 'roof', null, 12.4, false, at[0]?.link as (typeof like)['link'], false),
      { ...item('new2', mt('n_new2'), 'p1', null, 0, false, at[0]?.link as (typeof like)['link'], false), ratio_included: !specs().some((s) => s.blank) },
      ...specs().map((s, i) => item(s.id, s.name, s.floor, s.unit ? `un-${s.id}` : null, counterAt(s.id), s.role === 'main' || s.role === 'board', at[i]?.link as (typeof like)['link'], true)),
    ],
    truncated: false, floors, units,
    clocks: specs().flatMap((s) => (s.old ? [{ meter_id: s.id, name: s.name, read_at: iso(s.old), state: 'reporting' as const, state_after: 'not_reporting' as const }] : [])),
  };
}

// ---- the virtual meters: the five sums of the approved pictures
export type VirtualCase = 'some' | 'new' | 'twice' | 'off' | null;
function virtuals(kind: VirtualCase, worst: boolean): Seed[] {
  const of = (f: (s: ReturnType<typeof specs>[number]) => boolean): string[] => specs().filter(f).map((s) => s.id);
  const has = new Set(specs().map((s) => s.id));
  const units = of((s) => s.role === 'unit');
  const shops = of((s) => s.type === 'shop');
  const all: Seed[] = [
    { id: 'vm-shops', name: worst ? vt('d_long') : allOf(vt('many_shop').toLowerCase()), floor: 'f0', add: kind === 'new' ? shops.slice(0, -1) : kind === 'twice' ? ['b_shop', ...shops] : shops, source: { kind: 'unit_type', ref: 'b1:shop' } },
    { id: 'vm-offices', name: allOf(vt('many_office').toLowerCase()), floor: '', add: of((s) => s.type === 'office'), source: { kind: 'unit_type', ref: 'b1:office' } },
    { id: 'vm-f3', name: floorName('f3'), floor: 'f3', add: units.filter((id) => specs().some((s) => s.id === id && s.floor === 'f3')), source: { kind: 'floor', ref: 'f3' } },
    { id: 'vm-shared', name: vt('d_shared'), floor: '', add: ['b_shared'], subtract: ['lift1', 'lift2'] },
    { id: 'vm-rest', name: vt('minusUnits', { name: mt('n_main') }), floor: '', add: ['main'], subtract: units, source: { kind: 'main_minus_units', ref: 'main' } },
  ];
  return !kind || kind === 'off' ? [] : all.filter((v) => v.add.length + (v.subtract?.length ?? 0) > 1 && [...v.add, ...(v.subtract ?? [])].every((id) => has.has(id)));
}

/** Every demo store of the electricity area answers about this building from now on, and the clock stands at its moment. `placed: false`: the same
 * building before anybody said which meter feeds which. */
export function useBuilding({ placed = true, virtual = null, worst = false }: { placed?: boolean; virtual?: VirtualCase; worst?: boolean } = {}): void {
  standStill(NOW);
  demoControlBuilding({
    now: () => NOW, measured: measurementsNow, lines: linesNow, history: historyAnswer, since: sinceOf,
    tree: placed ? Object.fromEntries(specs().filter((s) => !s.loose).map((s) => [s.id, s.parent])) : {},
    offers: Object.fromEntries(specs().map((s) => [s.id, s.parent])),
    facts: (id) => {
      const i = specs().findIndex((s) => s.id === id);
      return { model: specs()[i]?.model ?? null, address: i < 0 ? null : i + 1, yesterday_kwh: usedYesterdayByNow(id) };
    },
  });
  const list = rented();
  const accounts = list.flatMap(accountsOf);
  demoMeterBuilding({ ...base, FIXTURE_NOW: iso(NOW) as typeof base.FIXTURE_NOW, fixtureMeters: () => meters(accounts), fixtureEpochs: epochs, fixtureSeries: series, fixtureSettings: () => ({ ...base.fixtureSettings(NOW), meter_count: specs().length }) });
  demoReadingsBuilding({ log: readingLog, counter });
  seedBuilding(billing(accounts, list));
  demoConnectBuilding(found());
  demoVirtualBuilding({ seeds: virtuals(virtual, worst), plural: { [typeName('room')]: vt('many_room') }, off: virtual === 'off' });
}
