import { test, expect } from '@playwright/test';
import {
  BEHALF_CHANNELS, BEHALF_RESULTS, behalfBody, behalfBuildings, behalfIsFormer, behalfIsPurged, behalfMissing, behalfMore, behalfOutcome, behalfSearchBody, behalfSource,
  type BehalfDraft,
} from '../src/tenants/privacy-behalf-logic';
import { settingWarning } from '../src/tenants/logic';

// TENANTS-PRIVACY-ON-BEHALF (docs/changes/TENANTS-PRIVACY-ON-BEHALF.md): the pure logic of "a request on behalf of a resident" in the
// privacy tab - which buildings offer it, the picker's search body (a body, five at most), what is still missing before it can be
// recorded (round 2, review M2: how the request reached the management, and the manager's word that the resident asked), the body the
// server gets, the record's answer in the screen's words, and who a request came from. Node only:
//   npx playwright test -c playwright.unit.config.ts tests/unit-tenants-privacy-behalf.spec.ts
// Invented data only.

const draft = (o: Partial<BehalfDraft> = {}): BehalfDraft => ({ buildingId: 'b1', cardId: 'c1', kind: 'copy', channel: 'phone', confirmed: true, busy: false, ...o });

test.describe('TENANTS-PRIVACY-ON-BEHALF pure logic', () => {
  test('only the buildings this user manages offer a request on behalf, in the summary\'s order', () => {
    const b = (id: string, can_manage: boolean) => ({ id, name: `בניין ${id}`, can_manage });
    expect(behalfBuildings([b('a', false), b('b', true), b('c', true)]).map((x) => x.id)).toEqual(['b', 'c']);
    expect(behalfBuildings([b('a', false)])).toEqual([]);
    expect(behalfBuildings(null)).toEqual([]);
  });

  test('the search is a short body (never an address): the trimmed text, five residents at most', () => {
    expect(BEHALF_RESULTS).toBe(5);
    expect(behalfSearchBody('  דנה  ')).toEqual({ q: 'דנה', offset: 0, limit: 5 });
    expect(behalfSearchBody('   ')).toEqual({ offset: 0, limit: 5 });
    expect(behalfSearchBody('א'.repeat(200)).q).toHaveLength(80);
    expect(behalfMore(9, 5)).toBe(true);
    expect(behalfMore(5, 5)).toBe(false);
  });

  test('nothing is recorded before a building, a resident, a kind and the confirmation that the resident asked', () => {
    expect(behalfMissing(draft())).toBe('');
    expect(behalfMissing(draft({ buildingId: '' }))).toBe('building');
    expect(behalfMissing(draft({ cardId: '' }))).toBe('resident');
    expect(behalfMissing(draft({ kind: '' }))).toBe('kind');
    expect(behalfMissing(draft({ channel: '' }))).toBe('channel'); // how it reached the management: chosen, never assumed
    expect(behalfMissing(draft({ channel: '', confirmed: false }))).toBe('channel');
    expect(behalfMissing(draft({ confirmed: false }))).toBe('confirm');
    expect(behalfMissing(draft({ busy: true }))).toBe('busy'); // a second press while the first is on its way
    expect(behalfMissing(draft({ kind: 'erase' }))).toBe(''); // an erasure is only a request: another manager carries it out
  });

  test('the body: the card, the kind, how it came and the manager\'s word - only once nothing is missing (review M2)', () => {
    expect(BEHALF_CHANNELS).toEqual(['in_person', 'phone', 'written']); // the server's closed list
    expect(behalfBody(draft({ cardId: 'c7', kind: 'erase', channel: 'written' }))).toEqual({ card_id: 'c7', kind: 'erase', attested: true, channel: 'written' });
    for (const channel of BEHALF_CHANNELS) expect(behalfBody(draft({ channel }))?.channel).toBe(channel);
    expect(behalfBody(draft({ confirmed: false }))).toBeNull(); // no word, no body: `attested` is never sent unconfirmed
    expect(behalfBody(draft({ channel: '' }))).toBeNull();
    expect(behalfBody(draft({ busy: true }))).toBeNull();
    expect(behalfBody(draft({ cardId: '' }))).toBeNull();
  });

  test('the answer: a new request, or the open one of that kind - from the app or recorded earlier', () => {
    expect(behalfOutcome({ existing: false, request: { via: 'management' } })).toBe('recorded');
    expect(behalfOutcome({ existing: true, request: { via: 'app' } })).toBe('open_app');
    expect(behalfOutcome({ existing: true, request: { via: 'management' } })).toBe('open_management');
  });

  test('the settings warn when the resident\'s wait or notice is switched off (owner M1)', () => {
    expect(settingWarning('privacy.behalf_erase_wait_days', 0)).toBe('w.privacy.behalf_erase_wait_days');
    expect(settingWarning('privacy.behalf_erase_wait_days', 1)).toBe('');
    expect(settingWarning('privacy.behalf_erase_wait_days', 7)).toBe('');
    expect(settingWarning('privacy.behalf_notice', false)).toBe('w.privacy.behalf_notice');
    expect(settingWarning('privacy.behalf_notice', true)).toBe('');
    expect(settingWarning('privacy.phones_masked', 'shown')).toBe(''); // other keys warn nothing here
    expect(settingWarning('retention.former_resident_days', 0)).toBe('');
  });

  test('a row says where the request came from: the app, or a manager on the resident\'s behalf by name', () => {
    expect(behalfSource({ via: 'app', asked_by_name: '' })).toEqual({ by: 'app' });
    expect(behalfSource({ via: 'app', asked_by_name: 'נועה' })).toEqual({ by: 'app' }); // the app's own request never names a user
    expect(behalfSource({ via: 'management', asked_by_name: ' נועה כהן ' })).toEqual({ by: 'management', name: 'נועה כהן' });
    expect(behalfSource({ via: 'management', asked_by_name: '' })).toEqual({ by: 'management', name: '' }); // a user no longer known
  });
});

// TENANTS-FORMER-RESIDENT-UI-2730 (docs/changes/TENANTS-FORMER-RESIDENT-UI-2730.md): the picker's second scope - a resident who left.
test.describe('TENANTS-FORMER-RESIDENT-UI-2730 pure logic', () => {
  test('the former scope searches the removed cards (a body with status "former"); the current scope is unchanged', () => {
    expect(behalfSearchBody('דנה', 'former')).toEqual({ q: 'דנה', status: 'former', offset: 0, limit: 5 });
    expect(behalfSearchBody('', 'former')).toEqual({ status: 'former', offset: 0, limit: 5 });
    expect(behalfSearchBody('דנה', 'current')).toEqual({ q: 'דנה', offset: 0, limit: 5 });
    expect(behalfSearchBody('דנה')).toEqual({ q: 'דנה', offset: 0, limit: 5 }); // the default status is left out, as before
  });

  test('a row is a former resident when its card was removed; a purged one (no name left) has nothing to copy', () => {
    expect(behalfIsFormer({ removed: true, name: 'רות' })).toBe(true);
    expect(behalfIsFormer({ removed: false, name: 'רות' })).toBe(false); // moved out by date, card still live: the usual rules
    expect(behalfIsPurged({ removed: true, name: '' })).toBe(true);
    expect(behalfIsPurged({ removed: true, name: 'רות' })).toBe(false);
    expect(behalfIsPurged({ removed: false, name: '' })).toBe(false);
  });

  test('a copy of a purged card is never offered: only an erasure of what is left', () => {
    expect(behalfMissing(draft({ purged: true, kind: 'copy' }))).toBe('kind');
    expect(behalfBody(draft({ purged: true, kind: 'copy' }))).toBeNull();
    expect(behalfMissing(draft({ purged: true, kind: 'erase' }))).toBe('');
    expect(behalfBody(draft({ purged: true, kind: 'erase' }))).toEqual({ card_id: 'c1', kind: 'erase', attested: true, channel: 'phone' });
    expect(behalfMissing(draft({ purged: false, kind: 'copy' }))).toBe('');
  });
});
