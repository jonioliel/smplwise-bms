/**
 * SITE-HANDOVER-2640: the demo / design-mode answers of api/handover.ts (no backend). Invented devices only; loaded on demand.
 */
import type { HandoverSettingsAnswer, HandoverSummary, RegisterDevice, RegisterList, RegisterSaved } from './generated/wire-site-handover';

const SETTINGS: Record<string, boolean | number | string> = {
  'handover.site_name': 'בניין לדוגמה', 'handover.include_snapshots': true, 'handover.refresh_snapshots': true, 'handover.snapshot_max_age_min': 60,
  'handover.snapshot_budget_s': 30, 'handover.serial_installer': true, 'handover.serial_customer': false, 'handover.show_network': false,
  'handover.include_register': true, 'handover.include_issues': true, 'handover.warranty_notice_days': 30,
};

const dev = (kind: string, id: string, name: string, extra: Partial<RegisterDevice> = {}): RegisterDevice => ({
  kind, device_id: id, name, model: null, firmware: null, installed_on: null, warranty_until: null, supplier_note: null, updated_at: null,
  warranty_days_left: null, serial: null, serial_source: null, typed_serial: null, device_serial: null, device_serial_at: null, ...extra,
});
const fromDevice = (serial: string): Partial<RegisterDevice> => ({ serial, serial_source: 'device', device_serial: serial, device_serial_at: '2026-12-12T08:00:00Z' });

const DEVICES: RegisterDevice[] = [
  dev('recorder', 'nvr-1', 'מקליט ראשי', { model: 'NVR-16', installed_on: '2026-12-01', warranty_until: '2028-11-30', supplier_note: 'ספק לדוגמה · חשבונית 1001', updated_at: '2026-12-01T10:00:00Z', warranty_days_left: 718, ...fromDevice('DEMO-0001') }),
  dev('camera', 'cam-1', 'כניסה ראשית', { installed_on: '2026-12-01', warranty_until: '2026-12-30', updated_at: '2026-12-01T10:00:00Z', warranty_days_left: 18,
    ...fromDevice('DEMO-CAM-0001'), serial: 'DEMO-CAM-1-TYPED', serial_source: 'typed', typed_serial: 'DEMO-CAM-1-TYPED' }),
  dev('camera', 'cam-2', 'לובי'),
  dev('camera', 'cam-3', 'חניון'),
  dev('station', 'st-1', 'עמדת כניסה'),
];

export const demoSummary = (): HandoverSummary => ({
  site_name: String(SETTINGS['handover.site_name']), copies: ['installer', 'customer'],
  counts: { recorders: 1, cameras: 3, online: 2, offline: 1, unknown: 0, disabled: 0, stations: 1 },
  readiness: { score: 82, level: 'almost', level_text: 'כמעט מוכן', advice_score: 85, advice_met: false, handover_done: false },
  issues: 2, equipment: { devices: DEVICES.length, recorded: 2, warranty_soon: 1 }, settings: { ...SETTINGS }, can_generate: true, can_configure: true,
  last_report: { at: '2026-12-01T09:30:00Z', copy: 'installer', lang: 'he' },
});

export const demoRegister = (): RegisterList => ({ devices: DEVICES.map((d) => ({ ...d })), today: '2026-12-12', warranty_notice_days: Number(SETTINGS['handover.warranty_notice_days']), can_edit: true });

export function demoSaveSettings(changes: Record<string, boolean | number | string>): HandoverSettingsAnswer {
  Object.assign(SETTINGS, changes);
  return { settings: { ...SETTINGS }, changed: Object.keys(changes).sort() };
}

export function demoSaveDevice(kind: string, id: string, body: Record<string, string | null>): RegisterSaved {
  const d = DEVICES.find((x) => x.kind === kind && x.device_id === id);
  if (!d) throw new Error('unknown device');
  const before: Record<string, string | null> = { installed_on: d.installed_on, warranty_until: d.warranty_until, supplier_note: d.supplier_note, serial: d.typed_serial ?? null };
  const changed = ['installed_on', 'warranty_until', 'supplier_note', 'serial'].filter((k) => (before[k] ?? null) !== (body[k] ?? null));
  const typed = body.serial ?? null;
  Object.assign(d, { installed_on: body.installed_on ?? null, warranty_until: body.warranty_until ?? null, supplier_note: body.supplier_note ?? null }, {
    typed_serial: typed, serial: typed ?? d.device_serial ?? null, serial_source: typed ? 'typed' : d.device_serial ? 'device' : null, updated_at: '2026-12-12T10:00:00Z',
  });
  return { device: { ...d }, changed };
}
