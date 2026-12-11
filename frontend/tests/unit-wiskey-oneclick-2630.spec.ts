import { test, expect } from '@playwright/test';
import { feedChanges, oneClickButton, oneClickTone, type FeedView, type OneClick } from '../src/api/wiskey-package';
import { WP_KEYS, WP_TABLES, wpt, wptOf } from '../src/i18n/wiskey-package';
import { en as EN_PACK } from '../src/i18n/lang/en/i18n/wiskey-package';

// WISKEY-ONECLICK-2630: the pure rules of the one-click line (src/api/wiskey-package.ts) and its words. Node only: no page, no server.
// The server decides the state (services/wiskey_feed.one_click_view); the screen only words it.

// services/wiskey_feed.ONE_CLICK_STATES (tests/test_wiskey_oneclick_2630.py holds the same list against the catalogues)
const STATES = ['working', 'needs_source', 'needs_key', 'no_target', 'restart_needed', 'not_installed', 'update_available', 'up_to_date',
  'not_checked', 'problem'];

const one = (o: Partial<OneClick> = {}): OneClick => ({
  state: 'not_installed', action: 'install', installed_version: null, target_version: null, restart_needed: false, problem_code: null, ...o,
});

test('only "installed and up to date" is green; a pending restart and a passing failure warn; a refusal is danger', () => {
  expect(oneClickTone(one({ state: 'up_to_date' }))).toBe('ok');
  expect(oneClickTone(one({ state: 'restart_needed' }))).toBe('warn');
  expect(oneClickTone(one({ state: 'no_target' }))).toBe('warn');
  expect(oneClickTone(one({ state: 'problem', problem_code: 'feed_offline' }))).toBe('warn');
  expect(oneClickTone(one({ state: 'problem', problem_code: 'download_failed' }))).toBe('warn');
  for (const code of ['license_invalid', 'hash_mismatch', 'package_refused', 'install_refused', 'needs_newer_arx', 'no_package']) {
    expect(oneClickTone(one({ state: 'problem', problem_code: code })), code).toBe('danger');
  }
  for (const state of ['working', 'needs_source', 'needs_key', 'not_installed', 'update_available', 'not_checked']) {
    expect(oneClickTone(one({ state })), state).toBe('info');
  }
});

test('the one button: install, update to a version, check and update, try again - or none when the server offers no action', () => {
  expect(oneClickButton(one())).toBe('ocInstall');
  expect(oneClickButton(one({ state: 'update_available', action: 'update', installed_version: '2.0.0', target_version: '2.0.1' }))).toBe('ocUpdateTo');
  expect(oneClickButton(one({ state: 'not_checked', action: 'update', installed_version: '2.0.0' }))).toBe('ocUpdate');
  expect(oneClickButton(one({ state: 'problem', action: 'install', problem_code: 'feed_offline' }))).toBe('ocRetry');
  for (const state of ['working', 'needs_source', 'needs_key', 'no_target', 'restart_needed', 'up_to_date']) {
    expect(oneClickButton(one({ state, action: null })), state).toBeNull();
  }
  expect(wpt('ocUpdateTo', { version: '2.0.1' }, 'he')).toBe('עדכון ל־2.0.1');
  expect(wpt('ocUpdateTo', { version: '2.0.1' }, 'en')).toBe('Update to 2.0.1');
});

test('every state of the server has Hebrew and English words, with the versions filled in', () => {
  const en = EN_PACK as Record<string, string>;
  for (const state of STATES) {
    for (const lang of ['he', 'en'] as const) {
      const text = wptOf('oc_', state, lang, { installed: '2.0.0', version: '2.0.1' });
      expect(text, `${lang}.${state}`).toBeTruthy();
      expect(text, `${lang}.${state}`).not.toMatch(/[{}]/);
    }
    expect(en[`oc_${state}`], state).toBeTruthy();
  }
  expect(wptOf('oc_', 'restart_needed', 'he', { installed: '2.0.1', version: '' })).toBe(
    'WisKey 2.0.1 הותקן. הוא ייטען אחרי הפעלה מחדש של תשתית המערכת');
  expect(wptOf('oc_', 'update_available', 'en', { installed: '2.0.0', version: '2.0.1' })).toBe('2.0.0 is installed. Version 2.0.1 is available');
  for (const code of ['no_package', 'needs_newer_arx', 'install_refused']) {
    expect(wptOf('fe_', code, 'he'), code).not.toBeNull();
    expect(en[`fe_${code}`], code).toBeTruthy();
  }
  expect(wptOf('oc_', 'not_a_state', 'he')).toBeNull();
});

test('the site key is a download key, not a licence, and no platform name is on the face', () => {
  const en = EN_PACK as Record<string, string>;
  for (const k of WP_KEYS) {
    expect(WP_TABLES.he[k], `he.${k}`).not.toMatch(/רישיון/);
    expect(en[k], `en.${k}`).not.toMatch(/licen[cs]e/i);
    expect(`${WP_TABLES.he[k]} ${en[k]}`, k).not.toMatch(/Home Assistant/);
  }
  expect(wpt('fLicense', undefined, 'he')).toBe('מפתח ההורדה של האתר');
});

test('the built-in address shows as an empty field: leaving it empty changes nothing, typing one sends it', () => {
  const v = { url: 'https://downloads.example.test/wiskey', url_default: true, channel: 'stable', interval_h: 12, auto_download: true,
    auto_install: false } as FeedView;
  const form = { url: '', license: '', channel: 'stable' as const, interval_h: 12, auto_download: true, auto_install: false };
  expect(feedChanges(v, form)).toEqual({});
  expect(feedChanges(v, { ...form, url: 'https://other.example.test/x' })).toEqual({ url: 'https://other.example.test/x' });
  expect(feedChanges({ ...v, url_default: false } as FeedView, form)).toEqual({ url: '' });
});
