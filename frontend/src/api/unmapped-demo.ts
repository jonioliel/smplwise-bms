/**
 * UNMAPPED-2610: the demo / design-mode answers of the "found but not yet mapped" screen (invented names). No request is made; the
 * ignore list and the added items live in this module until the page reloads. Loaded on demand by api/unmapped.ts when there is no backend.
 */
import type { Unmapped, FoundItem } from './unmapped';
import { applyLocal } from './unmapped';

const it = (kind: string, ref: string, name: string, area: string | null, detail: string | null, extra: Partial<FoundItem> = {}): FoundItem =>
  ({ key: `${kind}:${ref}`, kind, ref, name, area_name: area, detail, suggestion: null, ignored: false, ...extra });

const ITEMS: FoundItem[] = [
  it('meter', 'sensor.pool_pump_energy', 'Pool pump energy', 'Garden', 'kWh'),
  it('meter', 'sensor.parking_ev_charger_energy', 'EV charger energy', 'Parking', 'kWh'),
  it('meter', 'sensor.lobby_board_energy', 'Lobby board energy', 'Lobby', 'kWh'),
  it('water_meter', 'sensor.irrigation_water', 'Irrigation water', 'Garden', 'm³'),
  it('generator', 'dev-genset-2', 'Backup genset 2', null, 'Deep Sea DSE 8620'),
  it('door', 'lock.service_gate_relay_1', 'Service gate relay 1', null, null, { suggestion: { station_id: 'demo-station-4', relay: 1 } }),
  it('door', 'lock.roof_door_relay_2', 'Roof door relay 2', null, null),
  it('device', 'dev-hall-lamp', 'Hall lamp', null, 'IKEA TRADFRI'),
  it('device', 'dev-shade-7', 'Shade 7', null, 'Somfy'),
  it('device', 'dev-heater', 'Bathroom heater', null, 'Shelly 1PM'),
  it('device', 'dev-gate-light', 'Gate light', null, 'Sonoff'),
  it('temperature', 'sensor.server_room_temperature', 'Server room', 'Basement', 'sensor'),
  it('temperature', 'climate.office_ac', 'Office AC', 'Office', 'climate'),
  it('temperature', 'sensor.fridge_2_temperature', 'Fridge 2', 'Kitchen', 'sensor', { ignored: true }),
];

let doc: Unmapped | null = null;

function current(): Unmapped {
  if (!doc) {
    doc = applyLocal({ items: ITEMS.map((i) => ({ ...i })), counts: ['meter', 'water_meter', 'generator', 'door', 'device', 'temperature'].map((kind) => ({ kind, open: 0, ignored: 0 })),
      open: 0, ignored: 0, failed: [], links: [{ id: 'cameras', href: '#/system/security/cameras' }, { id: 'elevators', href: '#/infra/elevators' }, { id: 'wall', href: '#/system/wall' }] }, [], 'added');
  }
  return doc;
}

export const demoUnmapped = (): Unmapped => structuredClone(current());

export function demoSetIgnored(keys: string[], ignored: boolean): { changed: number; kept: number } {
  doc = applyLocal(current(), keys, ignored ? 'ignored' : 'restored');
  return { changed: keys.length, kept: doc.ignored };
}

export function demoAdd(key: string): void {
  doc = applyLocal(current(), [key], 'added');
}
