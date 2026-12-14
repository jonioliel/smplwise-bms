import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { en } from '../src/i18n/lang/en/i18n/handover';
import { HO_KEYS, HO_TABLES, hot } from '../src/i18n/handover';
import {
  HANDOVER_HREF, PHONE_ROWS, ROWS_PER_PAGE, SETTING_FIELDS, TAB_ROWS, changedSettings, copyIncludes, dayText, draftOf, draftProblem, momentText, pageOf, pdfPath, registerBody,
  serialInUse, visibleDevices, warrantyState, type RegisterDevice, type RegisterDraft,
} from '../src/api/handover';
import { demoRegister, demoSaveDevice, demoSaveSettings, demoSummary } from '../src/api/handover-demo';
import { AREA_TABS, HANDOVER_SETTINGS_HREF, HANDOVER_TAB_HREF, INSTALLATION_ONLY_HREFS, TAB_PERMISSIONS, activeAreaTab, legacyRedirect } from '../src/shell/nav';
import { offeredReadinessTabs, readinessTabOf } from '../src/shell/readiness-route';
import { SETTINGS_GROUPS, activeEntry, navActive, navTree, searchSettings, visibleGroups } from '../src/screens/system-index';
import { parseRoute } from '../src/router';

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
  expect([ROWS_PER_PAGE, PHONE_ROWS, TAB_ROWS]).toEqual([8, 5, 7]); // TAB_ROWS: a desktop page under the readiness tab strip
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

// SITE-HANDOVER-TABS-2640 (lead decision 13.12, per owner rule 402: every settings group keeps room for 8 more rows): the handover report is
// the second tab of ONE row, "מוכנות ומסירה", instead of a 10th row of "תחזוקה ואבחון"
const SYS_ADMIN = (p: string) => p === 'system.configure' || p === 'reports.handover';
const SITE_ADMIN = (p: string) => p === 'reports.handover'; // roles.json: site_admin holds the report right, not system.configure

test('tabs: one settings row with two tabs; the group keeps 9 rows', () => {
  const maint = SETTINGS_GROUPS.find((g) => g.id === 'maintenance')!;
  const top = maint.entries.filter((e) => !e.sub);
  expect(top).toHaveLength(9);
  const row = top.find((e) => e.href === '#/system/readiness')!;
  expect(row.label).toBe('מוכנות ומסירה');
  expect(hot('navRow', undefined, 'en')).toBe('Readiness and handover');
  expect(row.ownTabs).toBe(true);
  expect(row.alsoTabs).toEqual(['handover']);
  const sub = maint.entries.find((e) => e.href === HANDOVER_TAB_HREF)!;
  expect([sub.sub, sub.tab, sub.label]).toEqual([true, 'handover', hot('title')]);
  expect(maint.entries.indexOf(sub)).toBe(maint.entries.indexOf(row) + 1);
  expect(maint.entries.some((e) => e.href === HANDOVER_HREF)).toBe(false); // the old address is no row of its own
  for (const active of [null, ...maint.entries]) expect(navTree(maint, active).length).toBeLessThanOrEqual(9);
  // either tab marks the row; the handover tab is its own deep link
  expect(activeEntry(SETTINGS_GROUPS, parseRoute(HANDOVER_TAB_HREF))).toBe(sub);
  expect(navActive(SETTINGS_GROUPS, sub)).toBe(row);
  expect(activeEntry(SETTINGS_GROUPS, parseRoute('#/system/readiness'))).toBe(row);
  // the search finds the register and the report under the row (Hebrew and English)
  expect(searchSettings(SETTINGS_GROUPS, 'פנקס ציוד')[0]?.entry).toBe(sub);
  expect(searchSettings(SETTINGS_GROUPS, 'equipment register').map((x) => x.entry)).toContain(sub);
  expect(searchSettings(SETTINGS_GROUPS, 'מוכנות').map((x) => x.entry)).toContain(row);
});

test('tabs: who is offered which tab (system administrator both, site administrator the handover only, nobody nothing)', () => {
  expect(offeredReadinessTabs(true, SYS_ADMIN)).toEqual(['readiness', 'handover']);
  expect(offeredReadinessTabs(true, SITE_ADMIN)).toEqual(['handover']);
  expect(offeredReadinessTabs(true, () => false)).toEqual([]);
  expect(offeredReadinessTabs(false)).toEqual(['readiness', 'handover']); // the demo
  expect(readinessTabOf(null, ['readiness', 'handover'])).toBe('readiness');
  expect(readinessTabOf('handover', ['readiness', 'handover'])).toBe('handover');
  expect(readinessTabOf('other', ['readiness', 'handover'])).toBe('readiness');
  expect(readinessTabOf(null, ['handover'])).toBe('handover'); // the row opens on the one tab offered
  expect(readinessTabOf('handover', ['readiness'])).toBe('readiness');
  // the settings column offers the row to a site administrator too (through its handover tab), and nothing of it to nobody
  const site = visibleGroups(true, SITE_ADMIN).flatMap((g) => g.entries).map((e) => e.href);
  expect(site).toEqual(expect.arrayContaining(['#/system/readiness', HANDOVER_TAB_HREF]));
  const none = visibleGroups(true, () => false).flatMap((g) => g.entries).map((e) => e.href);
  expect(none).not.toContain('#/system/readiness');
  expect(none).not.toContain(HANDOVER_TAB_HREF);
});

test('tabs: the old address lands on the handover tab, the query travels; the crumb names the tab', () => {
  expect(HANDOVER_TAB_HREF).toBe('#/system/readiness?tab=handover');
  expect(legacyRedirect(parseRoute('#/system/handover'))).toBe('/system/readiness?tab=handover');
  expect(legacyRedirect(parseRoute('#/system/handover?copy=customer'))).toBe('/system/readiness?copy=customer&tab=handover');
  expect(legacyRedirect(parseRoute(HANDOVER_TAB_HREF))).toBeNull();
  expect(legacyRedirect(parseRoute('#/system/readiness'))).toBeNull();
  expect(activeAreaTab(parseRoute(HANDOVER_TAB_HREF))).toBe('handover');
  expect(activeAreaTab(parseRoute('#/system/readiness'))).toBe('readiness');
});

test('tabs: the shell routes the row by tab; both screens draw the strip; the readiness card links the tab', () => {
  const SRC = path.join(HERE, '..', 'src');
  const app = readFileSync(path.join(SRC, 'shell', 'sw-app.ts'), 'utf8');
  expect(app).toMatch(/readinessTabOf\(r\.params\.get\('tab'\), offeredReadinessTabs\(this\.session\.mode === 'api', canNav\)\) === 'handover'/);
  expect(app).not.toMatch(/s\[1\] === 'handover'\) return html/);
  for (const [file, tab] of [['system-readiness.ts', 'readiness'], ['system-handover.ts', 'handover']] as const) {
    const src = readFileSync(path.join(SRC, 'screens', file), 'utf8');
    expect(src, file).toContain(`readinessTabStrip('${tab}', offered, this.phone`); // the phone flag: PhoneWidth there, the screen's own here
    expect(src, file).toContain('readinessHeading(offered, ');
  }
  const ho = readFileSync(path.join(SRC, 'screens', 'system-handover.ts'), 'utf8');
  expect(ho).toContain("const crumbs = tabbed ? '' : tr('הגדרות');"); // the row's header: no crumbs (the readiness page has none)
  expect(ho).toContain("const sub = tabbed ? '' :"); // and no description line (as the calendars row); the demo marker on the site line
  expect(ho).toContain("${tabbed && !isApi() ? ` · ${hot('demo')}` : ''}</p>");
  expect(ho).toContain('this.phone ? PHONE_ROWS : tabbed ? TAB_ROWS : ROWS_PER_PAGE');
  expect(ho).not.toContain("crumbs=${tr('הגדרות')}");
  const ready = readFileSync(path.join(SRC, 'screens', 'system-readiness.ts'), 'utf8');
  expect(ready).toContain('data-handover-report-link><a href=${HANDOVER_TAB_HREF}>');
  expect(ready).not.toContain('href="#/system/handover"');
  // the shell decides the tab without a dictionary (the words stay in the screens' chunks)
  const route = readFileSync(path.join(SRC, 'shell', 'readiness-route.ts'), 'utf8');
  expect(route).not.toMatch(/from '\.\.\/i18n/);
});
