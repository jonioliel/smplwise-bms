import type { ClockMeter, ConnectAdapter, ConnectCheck, ConnectItem, FoundMeter, FoundMeters, MeterPlace } from '../api/electricity-connect';

/**
 * METERS-EASY-CONNECT-2780: invented meters for the static demo, the specs and the evidence pictures - no real building, device or
 * number. `demoFound(n)` is a mixed building behind one gateway: main and feeder meters, offices, shops, shared meters, one meter that
 * does not answer, one whose reading format is still being found, one with only a counter and a transformer ratio to type.
 */
let FLOORS: FoundMeters['floors'] = [
  { id: 'fl0', name: 'קומת קרקע', building_id: 'b1', building_name: 'מגדל הדגמה' },
  ...Array.from({ length: 9 }, (_x, i) => ({ id: `fl${i + 1}`, name: `קומה ${i + 1}`, building_id: 'b1', building_name: 'מגדל הדגמה' })),
];
let UNITS: FoundMeters['units'] = FLOORS.flatMap((f, i) => Array.from({ length: 10 }, (_x, k) => ({ id: `un${i * 10 + k + 1}`, label: String(i * 10 + k + 1), kind: i ? 'office' : 'shop', floor_id: f.id })));

const READ = '2026-12-22T12:48:00Z';
const ROLES = ['power', 'reactive_power', 'apparent_power', 'power_factor'] as const;

function sensors(ref: string, phases: number): FoundMeter['sensors'] {
  const one = (role: FoundMeter['sensors'][number]['role'], slot: string | null) => ({ ref: `${ref}_${role}${slot ?? ''}`, role, slot, confidence: 'high' as const, reason: 'known_layout' });
  return [...ROLES.map((r) => one(r, null)), one('frequency', null), one('energy_export', null),
    ...Array.from({ length: phases }, (_x, i) => String(i + 1)).flatMap((p) => [one('voltage', p), one('current', p), ...ROLES.map((r) => one(r, p))])];
}

function meter(i: number, over: Partial<FoundMeter> & { name: string }): FoundMeter {
  const ref = `sensor.demo_${i}_energy`;
  return {
    medium: 'electricity', device_id: `demo${i}`, model: i % 8 ? 'רב ערוצי, 3 פאזות' : 'מונה לוח ראשי', area_name: null, confidence: 'high', reasons: ['counter', 'known_layout'],
    ratio_included: true, main: false, sensors: sensors(ref, 3), tariffs: [], others: [], link: { state: 'ok', power_read_at: READ, detail_read_at: READ },
    place: null, place_from: null, already_meter_id: null, already_name: null, blocked: null,
    counter: { ref, role: 'energy_import', slot: null, confidence: 'high', reason: 'known_layout', value: Math.round((1820.4 + i * 733.7) * 10) / 10, unit: 'kWh' },
    ...over,
  };
}

/** `n` found meters (at least 8); `long`: names and floors at the edge of what people type. */
export function demoFound(n = 24, long = false): FoundMeters {
  const at = (u: number) => ({ place: { floor_id: UNITS[u - 1].floor_id, unit_id: UNITS[u - 1].id }, place_from: 'name' as const });
  const silent = (state: FoundMeter['link']['state']) => ({ link: { state, power_read_at: null, detail_read_at: null }, reasons: ['counter', 'known_layout', 'no_reading', state] });
  const items: FoundMeter[] = [
    meter(0, { name: 'ראשי שנאי 1', main: true }),
    meter(1, { name: 'הזנה קומות 1-5', main: true }),
    meter(2, { name: 'חנות 3 קרקע', ...at(3) }),
    meter(3, { name: 'מעלית צפונית', place: { floor_id: 'fl0', unit_id: null }, place_from: 'area' }),
    meter(4, { name: 'משרד 14', ...at(14), ...silent('communication_error') }),
    meter(5, { name: 'משרד 15', ...at(15), ...silent('format_detection_pending') }),
    meter(6, { name: 'מונה חדר מכונות', model: null, area_name: 'חדר מכונות', ratio_included: false, sensors: [], confidence: 'medium', reasons: ['counter', 'several_counters'], link: { state: 'none', power_read_at: null, detail_read_at: null } }),
    meter(7, { name: 'קומה 2 מסדרון', place: { floor_id: 'fl2', unit_id: null }, place_from: 'name' }),
  ];
  for (let i = items.length; i < n; i += 1) {
    const u = 8 + i;
    items.push(meter(i, u <= UNITS.length ? { name: `משרד ${u}`, ...at(u) } : { name: `מונה ${u}` }));
  }
  for (const m of items) if (m.link.state === 'communication_error' || m.link.state === 'format_detection_pending') m.counter = { ...m.counter, value: null };
  if (long) {
    items[2] = { ...items[2], name: 'חנות 3 קרקע - סניף הדגמה של רשת עם שם ארוך במיוחד שלא נכנס בשורה אחת גם במסך רחב, אגף מזרחי' };
    items[3] = { ...items[3], name: 'Northern-elevator-machine-room-distribution-board-number-14-B-channel-07', area_name: 'חדר מכונות של המעלית הצפונית בקומת הגג המערבית' };
    items[7] = { ...items[7], counter: { ...items[7].counter, value: 98765432.1 } };
    if (items[8]) items[8] = { ...items[8], name: 'א', counter: { ...items[8].counter, value: 0 } };
    if (items[9]) items[9] = { ...items[9], name: 'לוח חשמל ראשי של אגף המשרדים בקומה התשיעית כולל מזגנים שרתים ותאורת חירום לפי תוכנית הדגמה מספר שתים עשרה מעודכן'.slice(0, 120) };
  }
  const units = long ? UNITS.map((u) => (u.id === 'un16' ? { ...u, label: 'משרדי הנהלת הבניין וחדר הישיבות הגדול באגף המזרחי' } : u)) : UNITS;
  return { items, truncated: false, floors: FLOORS, units, clocks: [] };
}

/** Meters that were connected earlier and can get their reading clock; one of them was not read for a long time. */
export function demoClocks(n = 3, long = false): ClockMeter[] {
  return Array.from({ length: n }, (_x, i) => ({
    meter_id: `k${i + 1}`, name: long && i === 0 ? 'לוח חשמל ראשי של אגף המשרדים בקומה התשיעית כולל מזגנים שרתים ותאורת חירום לפי תוכנית הדגמה' : `דירה ${i + 1} קומה ${1 + (i % 6)}`,
    read_at: i % 3 === 1 ? '2026-12-22T09:15:00Z' : '2026-12-22T12:48:00Z', state: 'reporting' as const, state_after: i % 3 === 1 ? ('not_reporting' as const) : ('reporting' as const),
  }));
}

/** The place two ids stand for, as the server answers it. */
export function demoPlace(p: { floor_id: string | null; unit_id: string | null }): MeterPlace | null {
  const u = UNITS.find((x) => x.id === p.unit_id);
  const f = FLOORS.find((x) => x.id === (u?.floor_id ?? p.floor_id));
  return f ? { floor_id: f.id, floor_name: f.name, building_id: f.building_id, building_name: f.building_name, unit_id: u?.id ?? null, unit_label: u?.label ?? null, unit_kind: u?.kind ?? null } : null;
}

/** The server's check over `found`, small: a meter without a reading waits for a yes, a connected one is not connected again. */
export function demoCheck(found: FoundMeters, items: readonly ConnectItem[]): ConnectCheck[] {
  return items.map((i) => {
    const m = found.items.find((x) => x.counter.ref === i.ref) as FoundMeter;
    const none = m.counter.value == null;
    const problems = m.already_meter_id ? ['exists'] : none && !i.accept_no_reading ? ['no_reading'] : [];
    const value = none ? null : Math.round((m.counter.value as number) * i.ratio * 10) / 10;
    return {
      ref: i.ref, ok: !problems.length, problems, warnings: none && !problems.length ? ['no_reading'] : [], meter_id: m.already_meter_id, value, unit: m.counter.unit,
      raw: none ? 'unavailable' : String(m.counter.value), raw_unit: m.counter.unit, power_kw: none || !m.sensors.length ? null : Math.round((m.counter.value as number) / 37) / 10, max_kw: 100, reported_at: m.link.detail_read_at, link: m.link,
    };
  });
}

let demo: FoundMeters | null = null;
const state = () => (demo ??= { ...demoFound(), clocks: demoClocks() });
/** METER-CONTROL-2780 (mockup): the wizard finds the meters, floors and units of another invented building (src/meter-control/building.ts). */
export function demoConnectBuilding(found: FoundMeters): void {
  demo = found;
  FLOORS = found.floors;
  UNITS = found.units;
}
const later = <T>(v: T): Promise<T> => new Promise((r) => setTimeout(() => r(v), 60));

export const demoConnect: ConnectAdapter = {
  found: () => later(structuredClone(state())),
  places: () => later({ floors: FLOORS, units: UNITS }),
  check: (items) => later(demoCheck(state(), items)),
  save: (items) => {
    const checks = demoCheck(state(), items);
    const out = checks.map((c) => ({ ref: c.ref, status: c.ok ? ('created' as const) : c.problems[0] === 'exists' ? ('exists' as const) : ('failed' as const), meter_id: c.ok ? `new_${c.ref}` : c.meter_id, problem: c.ok || c.problems[0] === 'exists' ? null : c.problems[0] }));
    for (const o of out) {
      const m = state().items.find((x) => x.counter.ref === o.ref);
      if (m && o.status === 'created') Object.assign(m, { already_meter_id: o.meter_id, already_name: items.find((i) => i.ref === o.ref)?.name ?? m.name });
    }
    const n = (s: string) => out.filter((o) => o.status === s).length;
    return later({ items: out, created: n('created'), existing: n('exists'), failed: n('failed') });
  },
  addClocks: (ids) => {
    const s = state();
    const left = s.clocks.filter((c) => !ids.includes(c.meter_id));
    const n = s.clocks.length - left.length;
    s.clocks = left;
    return later(n);
  },
};
