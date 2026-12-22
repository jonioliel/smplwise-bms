import { test, expect } from '@playwright/test';
import type { StationCapabilities, StationCapsReply } from '../src/api/station-capabilities';
import { CAPABILITIES, blockedText, can, canCall, canDoor, canStill, capsNoteAt, capsRow, capsView, type Capability } from '../src/access-control/station-caps-logic';
import { heStationCapsText } from '../src/i18n/station-caps';

// STATION-AKUVOX-NO-ACCOUNT-2780: only the actions a station really supports are offered. Node only, made-up stations.
//   - a station Arx connects read only offers no door, call or announcement in ANY mode, and no note says its actions are "as before";
//   - a report that says nothing about a Hikvision station's actions (the server's `unknown_as_before`) keeps them, with its own words;
//   - the still is a frame of the station's video: it is offered when either of the two is supported, never when it is `unsupported`.
//   npx playwright test -c playwright.unit.config.ts tests/unit-station-akuvox-2780.spec.ts

type State = 'supported' | 'unsupported' | 'unknown';
const ACTIONS: Capability[] = ['audio_receive', 'talk', 'relays', 'writes_users', 'writes_cards', 'writes_pin', 'writes_qr', 'writes_schedules'];

function station(id: string, provider: 'akuvox' | 'hikvision', states: Partial<Record<Capability, State>> = {}, over: Partial<StationCapabilities> = {}): StationCapabilities {
  return {
    station_id: id,
    provider,
    provider_known: true,
    schema_known: true,
    model: null,
    firmware: null,
    checked_at: null,
    relay_count: null,
    event_types: null,
    capabilities: Object.fromEntries(CAPABILITIES.map((c) => [c, { state: states[c] ?? 'unknown', source: null, requires_call: null }])) as unknown as StationCapabilities['capabilities'],
    read_only: provider === 'akuvox',
    unknown_as_before: false,
    health_source: null,
    ...over,
  } as StationCapabilities;
}
const reply = (mode: StationCapsReply['mode'], stations: StationCapabilities[], fallback = false): StationCapsReply => ({ mode, reason: null, fetched_at: null, stale: false, fallback, stations });
const T = heStationCapsText;

test('a read-only station offers no action in any mode, and nothing says its actions are as before', () => {
  for (const v of [capsView(reply('unavailable', [station('ak', 'akuvox')], true)), capsView(reply('unavailable', [station('ak', 'akuvox')])), capsView(reply('not_reported', [station('ak', 'akuvox')])), capsView(reply('reported', [station('ak', 'akuvox', { video: 'supported' })]))]) {
    for (const c of ACTIONS) expect(can(v, 'ak', c).allowed, `${v.mode} ${c}`).toBe(false);
    expect(canCall(v, 'ak').allowed).toBe(false);
    expect(capsNoteAt(v, 'ak', T)).toBe('');
  }
  const row = capsRow(capsView(reply('unavailable', [station('ak', 'akuvox')], true)), 'ak', T);
  expect(row).toMatchObject({ status: 'not_read', readOnly: true, note: T.row.readOnlyUnread });
  expect(row.note).toContain('לקריאה בלבד');
  expect(row.note).not.toContain('כמו קודם');
  // its neighbour of another maker keeps the note and the actions
  const v = capsView(reply('unavailable', [station('ak', 'akuvox')], true));
  expect(capsNoteAt(v, 'hk', T)).toBe(T.unread.fallback);
  expect(capsRow(v, 'hk', T).note).toBe(T.unread.fallback);
  expect(canDoor(v, 'hk', 1).allowed).toBe(true);
});

test('a Hikvision station whose report says nothing about its actions keeps them, and the details say why', () => {
  const v = capsView(reply('reported', [station('hk', 'hikvision', { video: 'supported' }, { unknown_as_before: true }), station('strict', 'hikvision', { video: 'supported' })]));
  for (const c of ACTIONS) expect(can(v, 'hk', c), c).toEqual({ allowed: true, reason: 'actions_not_reported' });
  expect(canDoor(v, 'hk', 1).allowed && canDoor(v, 'hk', 2).allowed).toBe(true);
  expect(capsRow(v, 'hk', T)).toMatchObject({ status: 'chips', note: T.unread.actions });
  expect(capsNoteAt(v, 'hk', T)).toBe(''); // the cards stay quiet
  for (const c of ACTIONS) expect(can(v, 'strict', c), c).toEqual({ allowed: false, reason: 'unknown' });
  expect(capsRow(v, 'strict', T).note).toBe('');
});

test('what such a report does say still decides', () => {
  const v = capsView(reply('reported', [station('hk', 'hikvision', { talk: 'unsupported' }, { unknown_as_before: true, relay_count: 1 })]));
  expect(can(v, 'hk', 'talk')).toEqual({ allowed: false, reason: 'unsupported' });
  expect(canDoor(v, 'hk', 1).allowed).toBe(true);
  expect(canDoor(v, 'hk', 2)).toEqual({ allowed: false, reason: 'relay_missing' });
  // the flag never frees a station Arx connects read only
  const ro = capsView(reply('reported', [station('ak', 'akuvox', {}, { unknown_as_before: true })]));
  for (const c of ACTIONS) expect(can(ro, 'ak', c).allowed, c).toBe(false);
});

test('the still is offered when the station reports a picture or video', () => {
  const at = (states: Partial<Record<Capability, State>>) => canStill(capsView(reply('reported', [station('ak', 'akuvox', states)])), 'ak');
  expect(at({ video: 'supported' }).allowed).toBe(true); // R20K: WisKey's own still failed, its video works
  expect(at({ snapshot: 'supported' }).allowed).toBe(true); // a model with a still only
  expect(at({ video: 'supported', snapshot: 'unsupported' })).toEqual({ allowed: false, reason: 'unsupported' });
  expect(at({})).toEqual({ allowed: false, reason: 'unknown' });
  expect(canStill(capsView(reply('unavailable', [station('ak', 'akuvox')], true)), 'ak').allowed).toBe(true);
});

test('the new words are plain Hebrew with an English copy', async () => {
  const { en } = await import('../src/i18n/lang/en/i18n/station-caps');
  for (const [he, english] of [[T.unread.actions, en.unread.actions], [T.row.readOnlyUnread, en.row.readOnlyUnread], [T.reasons.actions_not_reported, en.reasons.actions_not_reported]]) {
    expect(he).toMatch(/[א-ת]/);
    expect(english).toMatch(/^[A-Z]/);
    for (const s of [he, english]) expect(s).not.toMatch(/Home Assistant|Add-on|_/i);
  }
  expect(blockedText('talk', { allowed: false, reason: 'actions_not_reported' }, T)).toContain('דיבור');
});
