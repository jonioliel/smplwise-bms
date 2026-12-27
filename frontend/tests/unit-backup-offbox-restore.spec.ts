import { test, expect } from '@playwright/test';
import { OBR_KEYS, OBR_TABLES, obr, obrError } from '../src/i18n/backup-offbox-restore';
import { localSafetyOn, restoreChoices, restoreReady, safetyBody, scopeFromSetting } from '../src/api/backup-offbox';

// OFFBOX-RESTORE-2300: the words of "restore from an off-box copy" exist in Hebrew and English with the same placeholders, every
// refusal code the server can answer has words, and the destructive button needs the typed word.

test('every key has English words with the same {placeholders}', () => {
  const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(',');
  for (const k of OBR_KEYS) {
    expect(OBR_TABLES.en[k], `en.${k}`).toBeTruthy();
    expect(ph(OBR_TABLES.en[k]), `en.${k}`).toBe(ph(OBR_TABLES.he[k]));
  }
});

test('no home-system branding in any column', () => {
  for (const lang of ['he', 'en'] as const) {
    for (const k of OBR_KEYS) expect(OBR_TABLES[lang][k], `${lang}.${k}`).not.toMatch(/Home Assistant|\bHA\b|Ingress|Supervisor/i);
  }
});

test('server refusal codes have words; unknown ones fall back', () => {
  for (const code of ['key_missing', 'key_mismatch', 'sealed_damaged', 'sealed_invalid', 'archive_invalid', 'schema_newer', 'disk_insufficient',
    'object_missing', 'stage_missing', 'stage_changed', 'safety_failed', 'destination_unavailable', 'push_running']) {
    expect(obrError(code, 'en'), code).not.toBe(obr('err_other', undefined, 'en'));
    expect(obrError(code, 'he'), code).not.toBe(obr('err_other', undefined, 'he'));
  }
  expect(obrError('something_new', 'en')).toBe('The action was refused.');
  expect(obr('done', { name: 'a.zip.swxb', n: 3, files: 2, safety: 's.zip' }, 'en')).toBe('Restored from a.zip.swxb: 3 tables, 2 files. Safety backup: s.zip. Refresh the screen.');
});

test('the restore button needs exactly the typed word and no request in flight', () => {
  expect(restoreReady('RESTORE', false)).toBe(true);
  expect(restoreReady('restore', false)).toBe(false);
  expect(restoreReady('', false)).toBe(false);
  expect(restoreReady('RESTORE', true)).toBe(false);
});

// OFFBOX-OWN-COPIES-2820: a shared folder never chooses another site's copy in advance, and never hides this installation's behind them.
test('the copies offered for a restore: own first, another installation keeps the last place', () => {
  const list = (...owners: ('this' | 'other' | 'unknown' | undefined)[]) => owners.map((owner, i) => ({ name: `c${i}`, bytes: 1, stamp: null, ...(owner ? { owner } : {}) }));
  const names = (r: ReturnType<typeof restoreChoices>) => r.shown.map((c) => c.name).join(' ');
  const shared = restoreChoices(list('other', 'other', 'other', 'other', 'other', 'other', 'this', 'unknown'));
  expect([shared.pick, shared.newest, names(shared)]).toEqual(['c6', 'c0', 'c6 c7 c0 c1 c2']);
  expect(names(restoreChoices(list('this', 'this', 'this', 'this', 'this', 'this', 'other', 'other')))).toBe('c0 c1 c2 c3 c6');
  expect(names(restoreChoices(list('this', 'this', 'this', 'this', 'this', 'this')))).toBe('c0 c1 c2 c3 c4');
  expect(restoreChoices(list('other', 'other')).pick).toBe('c0'); // a replaced computer that has not sent yet
  expect(restoreChoices(list(undefined, undefined)).pick).toBe('c0');
  expect(restoreChoices([])).toEqual({ shown: [], pick: '', newest: '' });
});

// Owner decisions 2026-10-30: the restore defaults are settings with defaults, and the safety backup takes an optional password.
test('the off-box restore scope defaults to project + access unless the setting says project', () => {
  expect(scopeFromSetting(undefined)).toBe('project+access');
  expect(scopeFromSetting('')).toBe('project+access');
  expect(scopeFromSetting('nonsense')).toBe('project+access');
  expect(scopeFromSetting('project+access')).toBe('project+access');
  expect(scopeFromSetting('project')).toBe('project');
});

test('the safety backup before a local restore is on unless the setting says off', () => {
  expect(localSafetyOn(undefined)).toBe(true);
  expect(localSafetyOn('on')).toBe(true);
  expect(localSafetyOn('maybe')).toBe(true);
  expect(localSafetyOn('off')).toBe(false);
});

test('the safety password is sent only when typed, under its own field', () => {
  expect(safetyBody('')).toEqual({});
  expect(safetyBody('a long enough password')).toEqual({ safety_backup_password: 'a long enough password' });
});

test('a refused safety password has its own words, naming the minimum', () => {
  for (const lang of ['he', 'en'] as const) {
    expect(obrError('safety_password_weak', lang)).not.toBe(obr('err_other', undefined, lang));
    expect(obrError('safety_password_too_long', lang)).not.toBe(obr('err_other', undefined, lang));
  }
  expect(obr('err_safety_password_weak', { n: 12 }, 'en')).toContain('12');
  expect(obr('err_safety_password_weak', { n: 12 }, 'he')).toContain('12');
});
