import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { SERVICE_GRANT_STATES, doorsPaused, serviceGrantCommands, serviceGrantState, type BridgeKeyStatus } from '../src/api/bridge-key';
import { BKT_DEV_MARKED, BKT_KEYS, BKT_TABLES, bkt, bktCode } from '../src/i18n/bridge-key';

// CR-WISKEY-HMAC-ROTATION-295: the "Bridge key" card - every column has every key with the same placeholders, Arabic and Russian
// stay dev-marked, no home-system branding, and the card never asks for, shows or stores key material.

test('every column has every key with the same placeholders', () => {
  for (const lang of ['en', 'ar', 'ru'] as const) {
    for (const k of BKT_KEYS) {
      const v = BKT_TABLES[lang][k];
      expect(v, `${lang}.${k}`).toBeTruthy();
      expect((v ?? '').match(/\{\w+\}/g) ?? [], `${lang}.${k}`).toEqual(BKT_TABLES.he[k]?.match(/\{\w+\}/g) ?? []);
    }
  }
  expect([...BKT_DEV_MARKED]).toEqual(['ar', 'ru']);
  expect(bkt('reminderDays', { n: 90 }, 'en')).toBe('Every 90 days');
  expect(bktCode('bl_', 'rotation_not_permitted', 'en')).toBe('Needs the owner’s activation permit');
  expect(bktCode('st_', 'something_new', 'en')).toBe('something_new');
});

test('no home-system branding in any column', () => {
  for (const lang of ['he', 'en', 'ar', 'ru'] as const) {
    for (const v of Object.values(BKT_TABLES[lang])) {
      expect(v ?? '').not.toMatch(/Home Assistant|\bHA\b|Ingress|Companion/i);
    }
  }
});

test('the card has no field for key material and keeps nothing in browser storage', () => {
  const src = readFileSync(new URL('../src/components/sw-bridge-key-card.ts', import.meta.url), 'utf8');
  expect(src).not.toMatch(/<input/);
  expect(src).not.toMatch(/localStorage|sessionStorage|indexedDB/);
  expect(src).not.toMatch(/material|secret|value_enc/);
  const api = readFileSync(new URL('../src/api/bridge-key.ts', import.meta.url), 'utf8');
  expect(api).toContain("{ mode, confirm: true }");
  expect(api).not.toMatch(/material|value_enc/);
});

// F3B K-01: one plain line while remote door opening is paused by the rotation; no hint paragraph, no home-system name.
const base = { enabled: true, rotation: null, last: null } as Pick<BridgeKeyStatus, 'enabled' | 'rotation' | 'last' | 'door_commands_paused'>;
const rot = (state: string) => ({ state }) as unknown as BridgeKeyStatus['rotation'];

test('doors paused: the server flag wins, otherwise the same rule as the server', () => {
  expect(doorsPaused(base)).toBe(false);
  expect(doorsPaused({ ...base, rotation: rot('switching') })).toBe(true);
  expect(doorsPaused({ ...base, rotation: rot('prepared') })).toBe(true);
  expect(doorsPaused({ ...base, last: rot('needs_repair') })).toBe(true);
  expect(doorsPaused({ ...base, last: rot('verified') })).toBe(false);
  expect(doorsPaused({ ...base, last: rot('rolled_back') })).toBe(false);
  expect(doorsPaused({ ...base, enabled: false, rotation: rot('switching'), last: rot('needs_repair') })).toBe(false);
  expect(doorsPaused({ ...base, door_commands_paused: true })).toBe(true);
  expect(doorsPaused({ ...base, rotation: rot('switching'), door_commands_paused: false })).toBe(false);
});

test('the doors-paused line exists in all four languages and the card shows it in one note', () => {
  expect(bkt('doorsPaused', undefined, 'en')).toBe('Doors paused during key rotation');
  for (const lang of ['he', 'en', 'ar', 'ru'] as const) expect((BKT_TABLES[lang].doorsPaused ?? '').length, lang).toBeGreaterThan(8);
  const src = readFileSync(new URL('../src/components/sw-bridge-key-card.ts', import.meta.url), 'utf8');
  expect(src.match(/data-bridge-key-doors-paused/g)?.length).toBe(1);
  expect(src).toContain("bkt('doorsPaused')");
});

// WXH-LEFTOVERS-2405: the owner contacts, the watchdog lines, the hand-over row and the Settings banner.
test('the watchdog codes have words in every column; an unknown code falls back to itself', () => {
  for (const code of ['overlap_overdue', 'needs_repair', 'verify_failed', 'generation_mismatch']) {
    for (const lang of ['he', 'en', 'ar', 'ru'] as const) expect(bktCode('wd_', code, lang), `${lang}.${code}`).not.toBe(code);
  }
  expect(bktCode('wd_', 'something_new', 'en')).toBe('something_new');
  expect(bkt('wd_generation_mismatch', { a: 2, b: 3 }, 'en')).toBe('The bridge reports key generation 3, Arx has generation 2. Re-pairing is recommended.');
  expect(bkt('ownerReach', { n: 2 }, 'en')).toBe('A bridge-key notice reaches 2 system administrators');
});

test('the card edits the owner contacts with a select (no free text) and shows each watchdog line once', () => {
  const src = readFileSync(new URL('../src/components/sw-bridge-key-card.ts', import.meta.url), 'utf8');
  expect(src).toContain('data-bridge-key-owners');
  expect(src).toContain('data-bridge-key-owner-add');
  expect(src).toContain('setOwnerContacts(');
  expect(src.match(/data-bridge-key-watchdog=/g)?.length).toBe(1);
  expect(src).not.toMatch(/<input|<textarea/);
  const api = readFileSync(new URL('../src/api/bridge-key.ts', import.meta.url), 'utf8');
  expect(api).toContain("'system/bridge-key/owner-contacts', { user_ids: userIds }");
  expect(api).toContain("get<NoticeBanner>('system/bridge-key/notice')");
});

test('the banner is local, read only, and drawn only in the Settings area', () => {
  const src = readFileSync(new URL('../src/components/sw-bridge-key-banner.ts', import.meta.url), 'utf8');
  expect(src).toContain('onRemote()');
  expect(src).toContain("can('system.configure')");
  expect(src).not.toMatch(/\b(post|put|del)\(/);
  expect(src).not.toMatch(/localStorage|sessionStorage|indexedDB|material|secret/);
  const app = readFileSync(new URL('../src/shell/sw-app.ts', import.meta.url), 'utf8');
  // REVIEW-2610-LOWS moved the line into renderBridgeKeyNotice(), whose first guard is the Settings area (RELEASE-2620 gate 2620r1)
  const start = app.indexOf('private renderBridgeKeyNotice(');
  expect(start).toBeGreaterThan(0);
  const body = app.slice(start, app.indexOf('\n  }\n', start));
  expect(body).toContain('<sw-bridge-key-banner>');
  expect(body).toContain("area !== 'system'");
  expect(app.match(/<sw-bridge-key-banner>/g)?.length).toBe(1);
  expect(app.match(/this\.renderBridgeKeyNotice\(/g)?.length).toBe(1);
});

// WXH4-EMERGENCY-REVOKE-2407: the emergency revocation, its confirm dialog and the reveal with a fresh re-authentication.
const REV_KEYS = ['stateRevoked', 'rvTitle', 'rvButton', 'rvDlgTitle', 'rvDlg1', 'rvDlg2', 'rvDlg3', 'rvDlg4', 'rvWiskeyWarn', 'rvWiskeyAck', 'rvConfirm',
  'rvRevoked', 'rvAuto', 'rvManual', 'rvRepaired', 'rvReveal', 'rvStepUp', 'rvStepUpNone', 'rvCodeLabel', 'rvSteps', 'bl_bridge_revoked'] as const;

test('the revocation words exist in Hebrew and English (and the dev-marked columns), naming the revoker and the time', () => {
  for (const k of REV_KEYS) {
    expect(BKT_TABLES.he[k], `he.${k}`).toBeTruthy();
    expect(BKT_TABLES.en[k], `en.${k}`).toBeTruthy();
  }
  expect(bkt('rvRevoked', { t: '07/11/26 10:00', name: 'Dana' }, 'en')).toBe('The bridge key was revoked at 07/11/26 10:00 by Dana. Every operation through the bridge is stopped until the re-pair.');
  expect(bkt('rvRevoked', { t: 'x', name: 'דנה' }, 'he')).toContain('בידי דנה');
  expect(bktCode('bl_', 'bridge_revoked', 'en')).toBe('Revoked in an emergency, waiting for the re-pair');
  expect(bkt('rvWiskeyWarn', undefined, 'en')).toContain('WisKey');
  expect(bkt('rvWiskeyWarn')).toContain('WisKey');
});

test('the confirm dialog warns about WisKey and waits for the acknowledgement; the button never waits for an owner contact', () => {
  const src = readFileSync(new URL('../src/components/sw-bridge-key-revoke.ts', import.meta.url), 'utf8');
  expect(src).toContain("bkt('rvWiskeyWarn')");
  expect(src).toContain('?disabled=${this.busy || (wiskey && !this.ack)}');
  expect(src).toContain('revokeBridgeKey(!!rev?.wiskey_present && this.ack)');
  const open = src.split('\n').find((l) => l.includes('data-bridge-key-revoke-open')) ?? '';
  expect(open).toContain('?disabled=${this.busy}');
  expect(open).not.toMatch(/owner|contacts/);
  const card = readFileSync(new URL('../src/components/sw-bridge-key-card.ts', import.meta.url), 'utf8');
  expect(card.match(/<sw-bridge-key-revoke /g)?.length).toBe(1);
  expect(card).toContain("s.revocation?.state === 'revoked'");
});

test('the new code is shown only after the re-authentication, held in memory only, and never put in storage or the address', () => {
  const src = readFileSync(new URL('../src/components/sw-bridge-key-revoke.ts', import.meta.url), 'utf8');
  expect(src).not.toMatch(/localStorage|sessionStorage|indexedDB|location\.|history\.|console\./);
  expect(src).toContain('autocomplete="one-time-code"');
  expect(src).toContain('revealNewCode(this.otp.trim())');
  expect(src).toContain('this.shown = null; // the revealed code never outlives the element');
  expect(src.match(/shown\.pairing_code/g)?.length).toBe(2); // shown once, copied once
  const api = readFileSync(new URL('../src/api/bridge-key.ts', import.meta.url), 'utf8');
  expect(api).toContain("post<RevealResult>('system/bridge-key/revoke/reveal', { code })");
  expect(api).toContain("{ confirm: true, wiskey_acknowledged: wiskeyAcknowledged }");
  expect(api).not.toMatch(/material|value_enc/);
});

test('no home-system branding in the revocation words', () => {
  for (const lang of ['he', 'en', 'ar', 'ru'] as const) {
    for (const k of REV_KEYS) expect(BKT_TABLES[lang][k] ?? '', `${lang}.${k}`).not.toMatch(/Home Assistant|\bHA\b|Ingress|Companion/i);
  }
});

// WISKEY-R8-2520: the read-only "service approval from WisKey" block - what WisKey reported, never an assumed grant, no grant action.
const CMDS = ['users/update', 'users/temporary_cancel', 'users/create', 'users/pin_generate'];

test('service grant: only a known state is shown; anything else is unknown, never a grant', () => {
  for (const s of SERVICE_GRANT_STATES) expect(serviceGrantState({ state: s, commands: s === 'active' ? CMDS : [] })).toBe(s);
  expect(serviceGrantState({ state: 'active', commands: [] })).toBe('unknown'); // active without actions is not an answer we read
  expect(serviceGrantState({ state: 'granted' })).toBe('unknown');
  expect(serviceGrantState(null)).toBe('unknown');
  expect(serviceGrantState({} as never)).toBe('unknown');
  expect(serviceGrantCommands({ state: 'active', commands: [...CMDS, 'cards/add'] })).toEqual(['users/create', 'users/update', 'users/pin_generate', 'users/temporary_cancel']);
  expect(serviceGrantCommands({ state: 'refused', commands: CMDS })).toEqual([]);
});

test('service grant: every state has its badge word and its plain sentence in all four languages, no home-system name', () => {
  for (const lang of ['he', 'en', 'ar', 'ru'] as const) {
    for (const s of SERVICE_GRANT_STATES) {
      expect(bkt(`sg_${s}`, undefined, lang).length, `${lang}.sg_${s}`).toBeGreaterThan(1);
      expect(bkt(`sgText_${s}`, undefined, lang).length, `${lang}.sgText_${s}`).toBeGreaterThan(10);
    }
    for (const k of BKT_KEYS.filter((x) => x.startsWith('sg'))) expect(BKT_TABLES[lang][k] ?? '', `${lang}.${k}`).not.toMatch(/Home Assistant|HA|Ingress|Companion/i);
  }
  expect(bkt('sgCode', undefined, 'en')).toBe('The code WisKey returned:'); // the code itself is set apart (<bdi dir=ltr>) by the card
});

test('service grant: the card and the API only READ it - no grant, preview, commit or revoke call anywhere', () => {
  const api = readFileSync(new URL('../src/api/bridge-key.ts', import.meta.url), 'utf8');
  const card = readFileSync(new URL('../src/components/sw-bridge-key-card.ts', import.meta.url), 'utf8');
  expect(api).toContain("get<BridgeKeyServiceGrant>('system/bridge-key/service-grant')");
  expect(api).not.toMatch(/(post|put|del)<[^>]*>\('system\/bridge-key\/service-grant/);
  for (const src of [api, card]) expect(src).not.toMatch(/service_grants\/(read|preview|commit|revoke)_v3|grant_id|authority_ref/);
  expect(card).toContain("targetHref({ tab: 'tools', tool: null })"); // the pointer to WisKey's own screen, from the deep-link helpers
});
