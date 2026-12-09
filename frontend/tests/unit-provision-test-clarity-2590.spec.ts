import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  FIELD_PLACEHOLDER, PROMINENT_REASONS, REASON_TEXT, TEST_TEXT, TLS_COMPAT_BUTTON, TLS_COMPAT_OFFER, VENDOR_AUTH_BOX, VENDOR_AUTH_LINE,
  reasonText, testLineText, tlsDetail, type TestAnswer,
} from '../src/components/nvr-connection-test-text';

// PROVISION-TEST-CLARITY-2590: the NVR connection test says WHY it failed and what to do next (NMC site, 08.12: HTTPS chosen while
// the NVR's HTTPS did not connect answered only "לא ניתן להתחבר"; the vendor's AuthVersion digest showed "שם משתמש או סיסמה שגויים").
// Node only (no page, no server): the words module, cross-checked with the backend's reasons and the English catalogue.

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..', '..');
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const FORM = read('frontend/src/components/nvr-connection-form.ts');
const PROBE = read('smplwise_vms/backend/smplwise/services/connection_probe.py');
const ROUTER = read('smplwise_vms/backend/smplwise/routers/nvr_connection.py');
const EN = read('frontend/src/i18n/lang/en/i18n/msg/components.ts');

/** The words of a Python tuple constant `NAME = ("a", "b", ...)` in a backend module. */
function pyTuple(src: string, name: string): string[] {
  const m = new RegExp(`^${name} = \\(([\\s\\S]*?)\\)\\n`, 'm').exec(src);
  if (!m) throw new Error(`${name} not found`);
  return [...m[1].matchAll(/"([a-z0-9_]+)"/g)].map((x) => x[1]);
}

/** The Hebrew sentences of routers/nvr_connection.REASON_MESSAGES. */
function routerMessages(): Record<string, string> {
  const block = /REASON_MESSAGES: dict\[str, str\] = \{([\s\S]*?)\n\}/.exec(ROUTER)?.[1] ?? '';
  return Object.fromEntries([...block.matchAll(/"([a-z_]+)": "([^"]+)"/g)].map((m) => [m[1], m[2]]));
}

const fail = (code: string, extra: Partial<TestAnswer> = {}): TestAnswer => ({ ok: false, code, ...extra });

test('every backend reason has its sentence, and the same sentence as the server save refusal', () => {
  const reasons = pyTuple(PROBE, 'REASONS');
  expect(reasons.length).toBeGreaterThanOrEqual(15);
  expect(Object.keys(REASON_TEXT).sort()).toEqual([...reasons].sort());
  const server = routerMessages();
  for (const r of reasons) expect(REASON_TEXT[r], r).toBe(server[r]);
});

test('the NMC HTTPS case: a closed HTTPS port says so and names the two ways out', () => {
  const line = testLineText(fail('source_unavailable', { reason: 'https_port_closed' }));
  expect(line).toBe('פורט ה־HTTPS של ה־NVR סגור. הפעילו HTTPS ב־NVR או עברו ל־HTTP.');
  expect(line).not.toBe(TEST_TEXT.source_unavailable);
});

test('connection failures are told apart (name / host / port / TLS / timeout)', () => {
  const lines = ['name_not_resolved', 'host_unreachable', 'port_closed', 'https_port_closed', 'tls_handshake_failed', 'tls_protocol_too_old',
    'tls_legacy_renegotiation', 'tls_weak_crypto', 'connect_timeout'].map((reason) => testLineText(fail('source_unavailable', { reason })));
  expect(new Set(lines).size).toBe(lines.length);
  expect(testLineText(fail('source_unavailable', { reason: 'tls_weak_crypto' }))).toContain('תאימות ה־TLS');
  expect(testLineText(fail('source_unavailable', { reason: 'tls_protocol_too_old' }))).toContain('TLS 1.2');
});

test('the vendor AuthVersion case: its own short line, a box with the device steps naming the exact field', () => {
  expect(PROMINENT_REASONS.has('vendor_auth_unsupported')).toBe(true);
  expect(testLineText(fail('source_forbidden', { reason: 'vendor_auth_unsupported' }))).toBe(VENDOR_AUTH_LINE);
  expect(VENDOR_AUTH_LINE).not.toBe(TEST_TEXT.source_forbidden); // no longer "wrong username or password"
  expect(VENDOR_AUTH_BOX.steps.join(' ')).toContain('„שרת API > סוג הצפנה” ל־Base64');
  expect(REASON_TEXT.vendor_auth_unsupported).toContain('„שרת API > סוג הצפנה” ל־Base64');
  expect(VENDOR_AUTH_BOX.steps.some((s) => s.includes('HTTPS'))).toBe(true);
});

test('plain wrong credentials stay a credentials sentence', () => {
  expect(testLineText(fail('source_forbidden', { reason: 'credentials_refused' }))).toBe('ה־NVR דחה את שם המשתמש או הסיסמה. בדקו אותם ונסו שוב.');
  expect(testLineText(fail('source_forbidden'))).toBe(TEST_TEXT.source_forbidden); // an older server: the old line
});

test('an unknown reason (a newer server) falls back to the code line; the ok line is unchanged', () => {
  expect(reasonText('something_new')).toBeNull();
  expect(reasonText('__proto__')).toBeNull();
  expect(testLineText(fail('source_unavailable', { reason: 'something_new' }))).toBe(TEST_TEXT.source_unavailable);
  expect(testLineText({ ok: true, code: 'ok', model: 'NVR8', channels: 16 })).toBe('מחובר · NVR8 · 16 ערוצים');
});

test('the TLS token is shown only as a fixed OpenSSL word', () => {
  expect(tlsDetail({ tls_error: 'DH_KEY_TOO_SMALL' })).toBe('TLS: DH_KEY_TOO_SMALL');
  expect(tlsDetail({ tls_error: 'refused by 192.0.2.5' })).toBe('');
  expect(tlsDetail({})).toBe('');
});

test('the HTTPS port field shows 443 as its placeholder', () => {
  expect(FIELD_PLACEHOLDER.https_port).toBe('443');
  expect(FORM).toContain('placeholder=${FIELD_PLACEHOLDER[key] ?? \'\'}');
});

test('the form: the vendor-auth box is an alert without a close button; compat pins the certificate it read', () => {
  const box = FORM.slice(FORM.indexOf('private outcomeBox()'), FORM.indexOf('/** CR-025: what the last test learned'));
  expect(box).toContain('role="alert"');
  expect(box).not.toContain('dismiss');
  expect(FORM).toContain("!(boxed && w === 'vendor_auth_version')"); // its info warning is not shown twice
  const compat = FORM.slice(FORM.indexOf('private enableTlsCompat('), FORM.indexOf('private outcomeBox()'));
  expect(compat).toContain("tls_mode: 'pin'");
  expect(compat).toContain('tls_pin: sha256');
  expect(compat).toContain('tls_legacy: true');
  expect(FORM).toContain("'tls_legacy', 'suppress_tls_warning'].includes(f.key)"); // hidden over plain HTTP
  expect(FORM).toContain('err.body.details?.reason'); // a refused save names the cause too
  expect(FORM).toContain('reasonText(why)');
});

test('every new sentence has its English', () => {
  const texts = [...Object.values(REASON_TEXT), VENDOR_AUTH_BOX.heading, ...VENDOR_AUTH_BOX.steps, VENDOR_AUTH_LINE, TLS_COMPAT_OFFER, TLS_COMPAT_BUTTON];
  for (const he of texts) expect(EN.includes(`'${he.replace(/'/g, "\\'")}':`), he).toBe(true);
});
