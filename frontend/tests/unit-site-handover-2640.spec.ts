import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { en } from '../src/i18n/lang/en/i18n/handover';
import { HO_KEYS, HO_TABLES, hot } from '../src/i18n/handover';
import {
  HANDOVER_HREF, PHONE_ROWS, ROWS_PER_PAGE, SETTING_FIELDS, changedSettings, copyIncludes, dayText, draftOf, draftProblem, momentText, pageOf, pdfPath, registerBody,
  serialInUse, visibleDevices, warrantyState, type RegisterDevice, type RegisterDraft,
} from '../src/api/handover';
import { demoRegister, demoSaveDevice, demoSaveSettings, demoSummary } from '../src/api/handover-demo';
import { AREA_TABS, HANDOVER_SETTINGS_HREF, INSTALLATION_ONLY_HREFS, TAB_PERMISSIONS } from '../src/shell/nav';

// SITE-HANDOVER-2640 (Node only): the handover screen's pure parts - what each copy prints (the server's settings rule), the warranty
// chip, the register filters and pages, the edit draft (the server's validation, so a refusal is caught before the round trip), the
// settings diff (only changed keys, numbers in range), the words (Hebrew / English parity, the setting keys the SERVER has, read from
// services/site_handover.py), the demo store and the shell (tab, permissions, installation scope).
//   npx playwright test -c playwright.unit.config.ts tests/unit-site-handover-2640.spec.ts --workers=1

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PY = readFileSync(path.join(HERE, '..', '..', 'smplwise_vms', 'backend', 'smplwise', 'services', 'site_handover.py'), 'utf8');
const placeholders = (s: string): string => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');
const dev = (kind: string, id: string, extra: Partial<RegisterDevice> = {}): RegisterDevice => ({
  kind, device_id: id, name: id, model: null, firmware: null, installed_on: null, warranty_until: null, supplier_note: null, updated_at: null,
  warranty_days_left: null, ...extra,
});
const draft = (extra: Partial<RegisterDraft> = {}): RegisterDraft => ({ installed_on: '', warranty_until: '', supplier_note: '', serial: '', ...extra });

test('the settings the dialog edits are exactly the server\'s, with its defaults\' types and ranges', () => {
  const block = PY.match(/^SETTINGS: dict\[str, tuple\[str, Callable\[\[str\], bool\]\]\] = \{([\s\S]*?)^\}/m)?.[1] ?? '';
  const server = [...block.matchAll(/^\s+"(handover\.[a-z_]+)": \("([^"]*)", (_bool|_int_in\((\d+), (\d+)\)|_text_max\((\d+)\))\)/gm)];
  expect(server.map((m) => m[1])).toEqual(SETTING_FIELDS.map((f) => f.key));
  for (const m of server) {
    const f = SETTING_FIELDS.find((x) => x.key === m[1])!;
    if (m[3] === '_bool') expect(f.type).toBe('bool');
    else if (m[3].startsWith('_int_in')) expect([f.type, 'min' in f ? f.min : -1, 'max' in f ? f.max : -1]).toEqual(['num', Number(m[4]), Number(m[5])]);
    else expect([f.type, 'max' in f ? f.max : -1]).toEqual(['text', Number(m[6])]);
  }
  expect(PY).toContain('"handover.serial_installer": ("true", _bool)');
  expect(PY).toContain('"handover.serial_customer": ("false", _bool)');
  expect(PY).toContain('"handover.show_network": ("false", _bool)');
});

test('each copy prints what its settings say: serials per copy, addresses off by default', () => {
  const s = demoSummary().settings;
  expect(copyIncludes(s, 'installer')).toEqual({ serials: true, network: false, pictures: true, register: true, issues: true });
  expect(copyIncludes(s, 'customer').serials).toBe(false);
  expect(copyIncludes({ ...s, 'handover.show_network': true }, 'customer').network).toBe(true);
  expect(copyIncludes({}, 'installer')).toEqual({ serials: false, network: false, pictures: false, register: false, issues: false });
  expect(pdfPath('customer', 'en')).toBe('reports/handover.pdf?copy=customer&lang=en');
});

test('the warranty chip: not recorded, fine, ending soon (today included) and ended; 0 notice days = never "soon"', () => {
  expect(warrantyState(null, 30)).toBe('none');
  expect(warrantyState(400, 30)).toBe('ok');
  expect(warrantyState(30, 30)).toBe('soon');
  expect(warrantyState(0, 30)).toBe('soon');
  expect(warrantyState(-1, 30)).toBe('ended');
  expect(warrantyState(5, 0)).toBe('ok');
});

test('the register filters and pages (8 rows, 5 on a phone): never a scrolling list', () => {
  const rows = [dev('recorder', 'nvr-1'), ...Array.from({ length: 11 }, (_, i) => dev('camera', `cam-${i}`)), dev('station', 'st-1', { warranty_days_left: 3 })];
  expect(visibleDevices(rows, 'all', 30)).toHaveLength(13);
  expect(visibleDevices(rows, 'camera', 30)).toHaveLength(11);
  expect(visibleDevices(rows, 'soon', 30).map((d) => d.device_id)).toEqual(['st-1']);
  expect(visibleDevices(rows, 'soon', 0)).toEqual([]);
  expect([ROWS_PER_PAGE, PHONE_ROWS]).toEqual([8, 5]);
  expect(pageOf(rows, 1, ROWS_PER_PAGE)).toMatchObject({ page: 1, pages: 2 });
  expect(pageOf(rows, 9, ROWS_PER_PAGE).rows).toHaveLength(5);
  expect(pageOf([], 3, PHONE_ROWS)).toEqual({ rows: [], page: 1, pages: 1 });
});

test('the edit draft is checked like the server checks it, and empty fields are sent as null', () => {
  expect(draftProblem(draft())).toBeNull();
  expect(draftProblem(draft({ installed_on: '2026-12-01', warranty_until: '2028-11-30' }))).toBeNull();
  expect(draftProblem(draft({ installed_on: '2026-13-01' }))).toEqual({ field: 'installed_on', reason: 'date' });
  expect(draftProblem(draft({ warranty_until: '1999-01-01' }))).toEqual({ field: 'warranty_until', reason: 'date' });
  expect(draftProblem(draft({ installed_on: '2026-12-01', warranty_until: '2026-11-30' }))).toEqual({ field: 'warranty_until', reason: 'order' });
  expect(draftProblem(draft({ supplier_note: 'x'.repeat(201) }))).toEqual({ field: 'supplier_note', reason: 'long' });
  expect(draftProblem(draft({ serial: 'x'.repeat(65) }))).toEqual({ field: 'serial', reason: 'long' });
  expect(registerBody(draft({ supplier_note: '  ספק  ', serial: ' ' }))).toEqual({ installed_on: null, warranty_until: null, supplier_note: 'ספק', serial: null });
  expect(draftOf(dev('camera', 'c', { installed_on: '2026-12-01', serial: null }))).toEqual(draft({ installed_on: '2026-12-01' }));
  expect(dayText('2026-12-01')).toBe('01.12.2026');
  expect(dayText(null)).toBe('');
});

test('the serial in use: typed wins over the device\'s, the edit draft holds only the typed override (owner decision 2026-12-12)', () => {
  const read = { device_serial: 'FAKESERIAL0001', device_serial_at: '2026-12-12T08:00:00Z' };
  const fromDevice = dev('recorder', 'nvr-1', { ...read, serial: 'FAKESERIAL0001', serial_source: 'device', typed_serial: null });
  expect(serialInUse(fromDevice)).toEqual({ value: 'FAKESERIAL0001', source: 'device', readAt: momentText(read.device_serial_at) });
  expect(momentText(read.device_serial_at)).toMatch(/^\d{2}\.12\.2026 \d{2}:\d{2}$/);
  expect(draftOf(fromDevice).serial, 'the device value is never copied into the typed field').toBe('');
  const typed = dev('recorder', 'nvr-1', { ...read, serial: 'FAKESERIAL-TYPED', serial_source: 'typed', typed_serial: 'FAKESERIAL-TYPED' });
  expect(serialInUse(typed).source).toBe('typed');
  expect(draftOf(typed).serial).toBe('FAKESERIAL-TYPED');
  expect(serialInUse(dev('camera', 'c'))).toEqual({ value: '', source: 'none', readAt: '' });
  expect(momentText('not a time')).toBe('');
  // the demo store applies the same rule: clearing the typed serial falls back to the device's
  const cam = demoSaveDevice('camera', 'cam-1', { installed_on: '2026-12-01', warranty_until: '2026-12-30', supplier_note: null, serial: null });
  expect(cam.changed).toEqual(['serial']);
  expect([cam.device.serial, cam.device.serial_source]).toEqual(['DEMO-CAM-0001', 'device']);
});

test('the settings dialog sends only what changed, and refuses a number out of range', () => {
  const before = demoSummary().settings;
  expect(changedSettings(before, { ...before })).toEqual({ changes: {}, invalid: [] });
  expect(changedSettings(before, { ...before, 'handover.show_network': true, 'handover.site_name': '  בית  ' }))
    .toEqual({ changes: { 'handover.show_network': true, 'handover.site_name': 'בית' }, invalid: [] });
  expect(changedSettings(before, { ...before, 'handover.snapshot_budget_s': 500 }).invalid).toEqual(['handover.snapshot_budget_s']);
  expect(changedSettings(before, { ...before, 'handover.warranty_notice_days': 'abc' }).invalid).toEqual(['handover.warranty_notice_days']);
  expect(changedSettings(before, { ...before, 'handover.warranty_notice_days': 0 }).changes).toEqual({ 'handover.warranty_notice_days': 0 });
});

test('every word has its English with the same placeholders; no internal code on the face', () => {
  for (const k of HO_KEYS) {
    expect(en[k], k).toBeTruthy();
    expect(placeholders(en[k]), k).toBe(placeholders(HO_TABLES.he[k]));
    expect(HO_TABLES.he[k]).not.toMatch(/reports\.handover|system\.configure|handover\.|Home Assistant/);
    expect(en[k]).not.toMatch(/reports\.handover|system\.configure|handover\.|Home Assistant/);
  }
  expect(hot('warrantySoon', { n: 4 }, 'en')).toBe('In 4 days');
  expect(hot('warrantySoon', { n: 4 }, 'he')).toBe('בעוד 4 ימים');
});

test('the demo store answers the screen\'s shapes and keeps edits', () => {
  const reg = demoRegister();
  expect(reg.devices.map((d) => d.kind)).toEqual(['recorder', 'camera', 'camera', 'camera', 'station']);
  const saved = demoSaveDevice('camera', 'cam-2', { installed_on: '2026-12-10', warranty_until: null, supplier_note: null, serial: null });
  expect(saved.changed).toEqual(['installed_on']);
  expect(demoRegister().devices.find((d) => d.device_id === 'cam-2')?.installed_on).toBe('2026-12-10');
  expect(demoSaveSettings({ 'handover.show_network': true }).changed).toEqual(['handover.show_network']);
  expect(() => demoSaveDevice('camera', 'nope', {})).toThrow();
});

test('the shell: a settings tab for the report right or system.configure, installation scope only', () => {
  expect(HANDOVER_SETTINGS_HREF).toBe(HANDOVER_HREF);
  expect(AREA_TABS.system.some((t) => t.id === 'handover' && t.href === HANDOVER_HREF)).toBe(true);
  expect(TAB_PERMISSIONS[HANDOVER_HREF]).toEqual(['reports.handover', 'system.configure']);
  expect(INSTALLATION_ONLY_HREFS.has(HANDOVER_HREF)).toBe(true);
});
