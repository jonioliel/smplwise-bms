import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// PROVISION-CATALOG-I18N-2600: the recorder (NVR) connection catalogue in both languages. The server's vendor catalogue
// (`GET /nvr/vendors`) names its fields in Hebrew in three places - services/recorders/registry.py (the shared network fields and the
// vendor list), provision_isr.py and frigate.py. This spec reads those sources and fails when a field label, or a choice that carries
// Hebrew, has no Hebrew or no English text in src/i18n/nvr-fields.ts, when the catalogue's Hebrew is not the server's word for word
// (a Hebrew screen must stay unchanged), or when the catalogue keeps a key the server no longer has. Node only.

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..', '..');
const RECORDERS = path.join(ROOT, 'smplwise_vms', 'backend', 'smplwise', 'services', 'recorders');
const HEB = /[֐-׿]/;

interface ServerField { vendor: string; key: string; label: string; options: [string, string][]; file: string }

/** The field definitions of one backend file: `VF("key", "label", ...)`, `VendorField(...)`, and the `sel(...)` / `adv(...)` helpers of
 * provision_isr.register - one per line, as the files write them. `vendor` is the vendor whose wording the file gives ('' = shared). */
function serverFields(file: string, vendor: string): ServerField[] {
  const out: ServerField[] = [];
  for (const line of fs.readFileSync(path.join(RECORDERS, file), 'utf8').split('\n')) {
    const m = /\b(?:VF|VendorField|sel|adv)\("(\w+)", "([^"]+)"(.*)$/.exec(line);
    if (!m) continue;
    const options = [...m[3].matchAll(/\("([^"]*)", "([^"]*)"\)/g)].map((o) => [o[1], o[2]] as [string, string]);
    out.push({ vendor, key: m[1], label: m[2], options, file });
  }
  return out;
}

const FIELDS: ServerField[] = [
  ...serverFields('registry.py', 'hikvision'), // _NETWORK_FIELDS: Hikvision's, and the base of Provision-ISR's
  ...serverFields('provision_isr.py', 'provision_isr'),
  ...serverFields('frigate.py', 'frigate'),
];

type NF = typeof import('../src/i18n/nvr-fields');
let nf: NF;
test.beforeAll(async () => {
  nf = await import('../src/i18n/nvr-fields');
});

test('the backend catalogue was read (the parser still finds the three files\' fields)', () => {
  const by = (f: string) => FIELDS.filter((x) => x.file === f).length;
  expect(by('registry.py')).toBe(5);
  expect(by('provision_isr.py')).toBeGreaterThanOrEqual(18);
  expect(by('frigate.py')).toBeGreaterThanOrEqual(10);
  // the field that started this row (PROVISION-TEST-CLARITY-2590)
  expect(FIELDS.some((f) => f.key === 'tls_legacy' && f.vendor === 'provision_isr')).toBe(true);
  expect(FIELDS.flatMap((f) => f.options).length).toBeGreaterThanOrEqual(25);
});

test('every catalogue field has its Hebrew (the server\'s, word for word) and its English', () => {
  const problems: string[] = [];
  for (const f of FIELDS) {
    const k = nf.fieldKey(f.vendor, f.key);
    const where = `${f.file} ${f.vendor}.${f.key}`;
    if (!k) {
      problems.push(`${where}: no catalogue key (add field.${f.key} or field.${f.vendor}.${f.key} to src/i18n/nvr-fields.ts)`);
      continue;
    }
    const he = nf.NF_TABLES.he[k];
    const en = nf.NF_TABLES.en[k];
    if (!he) problems.push(`${where}: no Hebrew`);
    else if (he !== f.label) problems.push(`${where}: Hebrew "${he}" is not the server's "${f.label}"`);
    if (!en || !en.trim()) problems.push(`${where}: no English`);
    else if (HEB.test(en)) problems.push(`${where}: English carries Hebrew letters`);
  }
  expect(problems).toEqual([]);
});

test('every choice with Hebrew has its Hebrew and English; technical names stay as the server sends them', () => {
  const problems: string[] = [];
  for (const f of FIELDS) {
    for (const [value, label] of f.options) {
      const where = `${f.file} ${f.key}=${value || '(automatic)'}`;
      const k = nf.optionKey(f.key, value);
      if (!HEB.test(label)) {
        // HTTP, Basic, Digest, /chID=… : a technical name, the same in every language
        if (k) problems.push(`${where}: "${label}" is a technical name, it needs no catalogue key`);
        if (nf.optionLabel(f.key, value, label, 'en') !== label) problems.push(`${where}: a technical name changed in English`);
        continue;
      }
      if (!k) {
        problems.push(`${where}: no catalogue key (add opt.${f.key}.${value || '_'})`);
        continue;
      }
      const he = nf.NF_TABLES.he[k];
      const en = nf.NF_TABLES.en[k];
      if (he !== label) problems.push(`${where}: Hebrew "${he}" is not the server's "${label}"`);
      if (!en || !en.trim()) problems.push(`${where}: no English`);
      else if (HEB.test(en)) problems.push(`${where}: English carries Hebrew letters`);
    }
  }
  expect(problems).toEqual([]);
});

test('the vendor names: the word one ("no NVR") is translated, the brands are not', () => {
  const registry = fs.readFileSync(path.join(RECORDERS, 'registry.py'), 'utf8');
  expect(registry).toContain(`VendorSpec(NO_NVR, "${nf.NF_TABLES.he['vendor.none']}"`);
  expect(nf.NF_TABLES.en['vendor.none']).toBe('No NVR');
  expect(nf.vendorLabel('none', 'ללא NVR', 'en')).toBe('No NVR');
  expect(nf.vendorLabel('none', 'ללא NVR', 'he')).toBe('ללא NVR');
  for (const brand of ['Hikvision', 'Provision-ISR', 'Frigate']) expect(nf.vendorLabel(brand.toLowerCase(), brand, 'en')).toBe(brand);
});

test('the catalogue keeps no key the server no longer has', () => {
  const fieldKeys = new Set(FIELDS.map((f) => nf.fieldKey(f.vendor, f.key)));
  const optKeys = new Set(FIELDS.flatMap((f) => f.options.map(([v]) => nf.optionKey(f.key, v))));
  const stale = nf.NF_KEYS.filter((k) => (k.startsWith('field.') && !fieldKeys.has(k)) || (k.startsWith('opt.') && !optKeys.has(k)));
  expect(stale).toEqual([]);
});

test('the two tables have the same keys, and no text has a placeholder', () => {
  expect(Object.keys(nf.NF_TABLES.en).sort()).toEqual([...nf.NF_KEYS].sort());
  for (const k of nf.NF_KEYS) {
    expect(nf.NF_TABLES.he[k], k).not.toMatch(/\{\w+\}/);
    expect(nf.NF_TABLES.en[k], k).not.toMatch(/\{\w+\}/);
  }
});

test('the labels follow the interface language; a field or a choice the catalogue lacks keeps the server\'s text', () => {
  const tlsLegacy = FIELDS.find((f) => f.key === 'tls_legacy')!;
  expect(nf.fieldLabel('provision_isr', tlsLegacy, 'he')).toBe(tlsLegacy.label);
  expect(nf.fieldLabel('provision_isr', tlsLegacy, 'en')).toBe('TLS compatibility for an older device (pinned certificate only)');
  // Frigate's own wording of a shared field wins over the shared one
  expect(nf.fieldLabel('frigate', { key: 'http_port', label: '' }, 'en')).toBe('HTTPS port (authenticated)');
  expect(nf.fieldLabel('hikvision', { key: 'http_port', label: '' }, 'en')).toBe('HTTP port');
  expect(nf.optionLabel('auth', '', 'אוטומטי', 'en')).toBe('Automatic');
  // a newer server's field: its own (Hebrew) label rather than a key name
  expect(nf.fieldLabel('provision_isr', { key: 'brand_new', label: 'שדה חדש' }, 'en')).toBe('שדה חדש');
  expect(nf.optionLabel('scheme', 'quic', 'QUIC', 'en')).toBe('QUIC');
});

test('the form reads every label, choice and vendor name through the catalogue', () => {
  const form = fs.readFileSync(path.join(ROOT, 'frontend', 'src', 'components', 'nvr-connection-form.ts'), 'utf8');
  expect(form, 'no server label rendered as it came').not.toMatch(/\$\{f\.label\}|\$\{x\.label\}|\$\{lab\}/);
  expect(form).toContain('optionLabel(key, val, lab)');
  expect(form).toContain('vendorLabel(x.id, x.label)');
});
