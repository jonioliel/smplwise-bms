import { test, expect } from '@playwright/test';
import { bundleOffer, type Bundle } from '../src/api/wiskey-package';
import { WP_KEYS, WP_TABLES, wpt, wptOf } from '../src/i18n/wiskey-package';
import { en as EN_PACK } from '../src/i18n/lang/en/i18n/wiskey-package';

// WISKEY-BUNDLE-2631: the pure rule of the "included WisKey" line (src/api/wiskey-package.ts bundleOffer) and its words. Node only: no
// page, no server. The server decides the state (services/wiskey_package.bundle_view); the card only words it.

// services/wiskey_package.BUNDLE_STATES (tests/test_wiskey_bundle_2631.py checks the server side)
const STATES = ['none', 'included_newer', 'included_same', 'included_older', 'included_blocked', 'invalid'];
// services/wiskey_package_verify.scan_bundle_slot finding codes
const SLOT_CODES = ['bundle_unreadable', 'bundle_unexpected_entry', 'bundle_multiple_packages', 'bundle_checksums_without_package',
  'bundle_checksums_missing', 'bundle_checksums_invalid', 'bundle_checksum_mismatch', 'bundle_not_stable'];

const b = (o: Partial<Bundle> = {}): Bundle => ({
  state: 'none', file: null, version: null, channel: null, installed_version: null, codes: [], blocked: null, auto_install: false, ...o,
});

test('the card offers the install only for a valid newer package (or WisKey absent) and shows nothing for an empty slot', () => {
  expect(bundleOffer(b())).toBe('none');
  expect(bundleOffer(null)).toBe('none');
  expect(bundleOffer(undefined)).toBe('none');
  expect(bundleOffer(b({ state: 'included_newer', version: '2.1.0' }))).toBe('offer');
  expect(bundleOffer(b({ state: 'included_newer', version: '2.1.0', installed_version: '2.0.9' }))).toBe('offer');
  expect(bundleOffer(b({ state: 'included_same', version: '2.1.0', installed_version: '2.1.0' }))).toBe('quiet');
  expect(bundleOffer(b({ state: 'included_older', version: '2.0.5', installed_version: '2.1.0' }))).toBe('quiet');
  expect(bundleOffer(b({ state: 'included_blocked', version: '2.1.0', blocked: 'ha_config_not_mapped' }))).toBe('blocked');
  expect(bundleOffer(b({ state: 'invalid', codes: ['bundle_checksum_mismatch'] }))).toBe('invalid');
  expect(bundleOffer(b({ state: 'included_newer', version: null })), 'no version, no offer').toBe('none');
  expect(bundleOffer(b({ state: 'a_future_state', version: '2.1.0' })), 'an unknown state shows nothing').toBe('none');
  expect(STATES.map((state) => bundleOffer(b({ state, version: '2.1.0' })))).toEqual(['none', 'offer', 'quiet', 'quiet', 'blocked', 'invalid']);
});

test('the line, the switch, the refusal and every slot finding have Hebrew and English words', () => {
  const en = EN_PACK as Record<string, string>;
  expect(wptOf('bl_', 'included_newer', 'he', { version: '2.1.0' })).toBe('WisKey 2.1.0 כלולה בגרסה');
  expect(wptOf('bl_', 'included_newer', 'en', { version: '2.1.0' })).toBe('WisKey 2.1.0 is included in this version');
  expect(wpt('blInstall', undefined, 'he')).toBe('התקן');
  expect(wptOf('bl_', 'included_blocked', 'he', { version: '2.1.0' })).not.toMatch(/[{}]/);
  for (const k of ['blInstalledNow', 'blInstall', 'blAuto', 'blAutoHint', 'blAutoOnQ', 'blAutoOnText', 'blAutoOffQ', 'blAutoOffText', 'blInvalid',
    'code_bundle_invalid', 'bl_included_newer', 'bl_included_blocked'] as const) {
    expect(WP_TABLES.he[k], `he.${k}`).toBeTruthy();
    expect(en[k], `en.${k}`).toBeTruthy();
    expect(en[k], `en.${k}`).not.toMatch(/[֐-׿]/);
  }
  for (const code of SLOT_CODES) {
    expect(wptOf('f_', code, 'he'), code).not.toBeNull();
    expect(en[`f_${code}`], code).toBeTruthy();
  }
  expect(wptOf('code_', 'bundle_invalid', 'he')).toBe('חבילת WisKey הכלולה בגרסה נדחתה בבדיקה ולא תותקן');
  for (const k of WP_KEYS) {
    expect(`${WP_TABLES.he[k]} ${en[k]}`, k).not.toMatch(/Home Assistant/);
    expect(en[k], `en.${k}`).not.toMatch(/licen[cs]e/i);
  }
});
