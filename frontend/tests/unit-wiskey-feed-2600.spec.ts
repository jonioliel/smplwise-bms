import { test, expect } from '@playwright/test';
import {
  feedChanges, feedTone, feedUrlOk, intervalChoices, licenseNote, licenseOk, offeredRows, readyRows, type FeedView, type PackageRow, type PackageView,
} from '../src/api/wiskey-package';
import { WP_KEYS, WP_TABLES, wpt, wptOf } from '../src/i18n/wiskey-package';
import { en as EN_PACK } from '../src/i18n/lang/en/i18n/wiskey-package';

// WISKEY-FEED-2600: the pure rules of the "updates source" panel (src/api/wiskey-package.ts) and its words (src/i18n/wiskey-package.ts).
// Node only: no page, no server.

const view = (o: Partial<FeedView> = {}): FeedView => ({
  state: 'ok', url: 'https://feed.example.test/wiskey', license_set: true, license_unreadable: false, license_last4: 'WXYZ', channel: 'stable',
  channel_effective: 'stable', lab_site: false, interval_h: 12, auto_download: true, auto_install: false, running: false,
  last_check_at: '2026-12-08T10:00:00Z', last_ok_at: '2026-12-08T10:00:00Z', next_check_at: '2026-12-08T22:00:00Z', last_code: 'up_to_date',
  last_http_status: null, last_error: null, index: { sequence: 3, generated_at: '2026-12-08T09:00:00Z', expires_at: '2026-12-15T09:00:00Z' },
  entries: [], limits: { interval_max_h: 168, interval_default_h: 12, max_zip_bytes: 41943040 },
  url_default: false,
  one_click: { state: 'up_to_date', action: null, installed_version: '2.0.1', target_version: null, restart_needed: false, problem_code: null }, ...o,
});

const row = (version: string, o: Partial<PackageRow> = {}): PackageRow => ({
  version, channel: 'stable', built_at: '2026-12-08T10:00:00Z', accepted_at: '2026-12-08T11:00:00Z', source: 'feed', git_tag: `v${version}`,
  key_id: 'test', zip_sha256: 'a'.repeat(64), size: 1000, files: 5, ha_min: '2026.11.0', arx_min: '2.0.0', bridge_min: '0.1.0', rollback_safe_to: '',
  migrations: 'none', changelog_he: '', changelog_en: '', acceptance: { suite: 's', passed: 1, failed: 0, not_run: 0 }, installed: false, refused: null, ...o,
});

test('the state pill: ok, a passing failure is a warning, a refusal is danger, the rest is neutral', () => {
  expect(feedTone(view())).toBe('ok');
  expect(feedTone(view({ state: 'error', last_code: 'feed_offline' }))).toBe('warn');
  expect(feedTone(view({ state: 'error', last_code: 'feed_unavailable' }))).toBe('warn');
  expect(feedTone(view({ state: 'error', last_code: 'license_invalid' }))).toBe('danger');
  expect(feedTone(view({ state: 'error', last_code: 'index_signature_bad' }))).toBe('danger');
  for (const state of ['running', 'never', 'off', 'not_configured']) expect(feedTone(view({ state }))).toBe('info');
});

test('the address rule is the server\'s: https, a host, no user, query or fragment', () => {
  for (const ok of ['https://feed.example.test', 'https://feed.example.test/wiskey', 'https://feed.example.test:8443/a/b/', '  https://x.test/p  ']) {
    expect(feedUrlOk(ok), ok).toBe(true);
  }
  for (const bad of ['', 'http://feed.example.test', 'ftp://x.test', 'https://u:p@x.test', 'https://u@x.test', 'https://x.test/?a=1', 'https://x.test/#f',
    'https://x.test/a b', 'feed.example.test', `https://x.test/${'a'.repeat(600)}`, 'https://x.test/\u0007']) {
    expect(feedUrlOk(bad), bad).toBe(false);
  }
});

test('the license format: an RFC 6750 token of 8-512 characters', () => {
  expect(licenseOk('abcd-1234')).toBe(true);
  expect(licenseOk('A.b_c~d+e/f=g-h')).toBe(true);
  for (const bad of ['', 'short', 'has space 123', 'x'.repeat(513), 'tab\there123', 'quote"123456']) expect(licenseOk(bad), bad).toBe(false);
});

test('ready rows are the downloaded packages that wait for the install click', () => {
  const pv = { packages: [row('2.0.3'), row('2.0.2', { installed: true }), row('2.0.1', { source: 'upload' }), row('2.0.0', { refused: 'downgrade' })] } as PackageView;
  expect(readyRows(pv).map((p) => p.version)).toEqual(['2.0.3']);
  expect(readyRows(null)).toEqual([]);
});

test('offered rows: available versions get a download button, refused / not-for-this-site ones a reason', () => {
  const e = (version: string, status: string) => ({ version, channel: 'stable', size: 1, min_arx: '2.0.0', rollback_safe_to: '', status, rejected_code: null });
  const v = view({ entries: [e('3', 'available'), e('2', 'rejected'), e('1', 'downloaded'), e('0', 'older'), e('4', 'needs_newer_arx'), e('5', 'too_large'),
    e('6', 'wrong_channel'), e('7', 'installed'), e('8', 'conflict')] });
  const { offered, blocked } = offeredRows(v);
  expect(offered.map((x) => x.version)).toEqual(['3']);
  expect(blocked.map((x) => x.version)).toEqual(['2', '4', '5', '6', '8']);
});

test('the interval choices keep an unusual stored value', () => {
  expect(intervalChoices(12)).toEqual([0, 1, 6, 12, 24, 48, 168]);
  expect(intervalChoices(3)).toEqual([0, 1, 3, 6, 12, 24, 48, 168]);
});

test('the change set carries only what changed, and a typed license always (it is write-only)', () => {
  const v = view();
  const same = { url: v.url ?? '', license: '', channel: 'stable' as const, interval_h: 12, auto_download: true, auto_install: false };
  expect(feedChanges(v, same)).toEqual({});
  expect(feedChanges(v, { ...same, url: ' https://other.test/x ', license: 'new-license-1', interval_h: 0, auto_install: true })).toEqual({
    url: 'https://other.test/x', license: 'new-license-1', interval_h: 0, auto_install: true });
  expect(feedChanges(view({ url: null }), { ...same, url: '' })).toEqual({});
  expect(feedChanges(v, { ...same, channel: 'lab', auto_download: false })).toEqual({ channel: 'lab', auto_download: false });
});

test('every word of the panel has Hebrew and English, and every closed code of the server has a Hebrew text', () => {
  expect(WP_KEYS.filter((k) => /^(fs|fe|fd|st)_/.test(k)).length).toBeGreaterThan(35);
  const en = EN_PACK as Record<string, string>;
  for (const k of WP_KEYS) {
    expect(WP_TABLES.he[k], `he.${k}`).toBeTruthy();
    expect(en[k], `en.${k}`).toBeTruthy();
  }
  expect(Object.keys(en).sort()).toEqual([...WP_KEYS].sort());
  for (const state of ['running', 'not_configured', 'off', 'never', 'ok', 'error']) expect(wptOf('fs_', state, 'he'), state).not.toBeNull();
  // services/wiskey_feed.ERROR_CODES (tests/test_wiskey_feed_2600.py holds the same list against the server)
  for (const code of ['not_configured', 'license_unreadable', 'license_invalid', 'license_forbidden', 'channel_not_found', 'feed_unavailable',
    'feed_offline', 'feed_bad_answer', 'redirect_refused', 'index_invalid', 'index_too_large', 'index_signature_bad', 'index_unknown_key',
    'index_wrong_channel', 'index_expired', 'index_replayed', 'entry_url_invalid', 'package_missing', 'download_failed', 'size_mismatch',
    'hash_mismatch', 'package_refused', 'version_conflict', 'store_failed', 'busy', 'not_offered', 'too_large', 'wrong_channel']) {
    expect(wptOf('fe_', code, 'he'), code).not.toBeNull();
  }
  for (const code of ['up_to_date', 'available', 'downloaded', 'installed']) expect(wptOf('fd_', code, 'he'), code).not.toBeNull();
  // no platform name on the face (the platform is "תשתית המערכת")
  for (const k of WP_KEYS) expect(`${WP_TABLES.he[k]} ${en[k]}`, k).not.toMatch(/Home Assistant/);
});

test('review fix 09.12: the stored license line shows the last 4 only when the server gives them (a license of 16 or more)', () => {
  expect(licenseNote(view())).toBe('fLicenseSet');
  expect(licenseNote(view({ license_last4: null }))).toBe('fLicenseSetShort');
  expect(licenseNote(view({ license_set: false, license_last4: null }))).toBe('fLicenseUnset');
  expect(licenseNote(view({ license_set: false, license_unreadable: true, license_last4: null }))).toBe('fLicenseUnreadable');
  expect(wpt(licenseNote(view({ license_last4: null })), { last4: '' }, 'en')).toBe('Set. Leaving the field empty keeps it.');
  expect(wpt('fUrlHint', undefined, 'en')).toMatch(/deletes the stored download key/);
});
