import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { RecorderPushApplied, RecorderPushSetup } from '../src/api/recorders';
import { WRITES_SWITCH_HREF, applyBlockers, applyResultLines, blockText, type PushApplyReason } from '../src/components/recorder-push-apply-logic';
import { en } from '../src/i18n/lang/en/i18n/msg/components';

// NVR-PUSH-AUTOCONF-2620 (owner 10.12): "הגדר את המקליט אוטומטית" - the states of the button (ready, blocked and why, the writes switch
// turned on beside it), the lines after a run (applied and waiting, the events mode, a form that cannot keep the path, a read-back that
// differs) and where it is drawn. Node-only; the server side is smplwise_vms/backend/tests/test_nvr_push_autoconf_2620.py.

const SRC = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src');
const read = (f: string) => readFileSync(path.join(SRC, f), 'utf8');

const setup: RecorderPushSetup = {
  recorder_id: 'nvr-1', event_mode: 'poll', push_only: true,
  host: '192.0.2.40', host_source: 'supervisor', host_fits: true, host_max: 15,
  port: 28091, port_source: 'mapping', port_fits: true,
  path: `/${'a'.repeat(32)}/SendAlarmStatus`, path_length: 49, path_fits: true, path_max: 60,
  auth: 'token', heartbeat_s: 30, listen_port: 18091, port_mapping: 'mapped', mapped_port: 28091, listening: false, received: null,
  writes_enabled: false, auto_configure: { ready: false, reason: 'writes_off', reasons: ['writes_off'] },
};

const applied: RecorderPushApplied = {
  recorder_id: 'nvr-1', applied: true, reason: null,
  readback: { address_configured: true, address_matches: true, port: 28091, port_matches: true, heartbeat_enabled: true, heartbeat_s: 30,
    enabled: true, path_supported: true, path_matches: true },
  previous: { configured: false, port: null }, heartbeat_s: 30, auth: 'token', advertise_source: 'supervisor', port_source: 'mapping',
  event_mode: 'push', event_mode_action: 'none', listening: true,
  received: { messages: 0, invalid: 0, unknown: 0, unknown_paths: 0, timeouts: 0, last_message_age_s: null },
};

const ALL: PushApplyReason[] = ['writes_off', 'host_unknown', 'host_unfit', 'port_not_mapped', 'port_unknown', 'path_too_long'];

test.describe('the button: ready or blocked, and why', () => {
  test('the server\'s reasons, worst first; none = ready', () => {
    expect(applyBlockers(setup)).toEqual(['writes_off']);
    expect(applyBlockers({ auto_configure: { ready: true, reason: null, reasons: [] } })).toEqual([]);
    expect(applyBlockers({ auto_configure: { ready: false, reason: 'writes_off', reasons: ['writes_off', 'port_not_mapped'] } })).toEqual(['writes_off', 'port_not_mapped']);
  });

  test('the writes switch turned on beside the panel drops writes_off only; turned off adds it', () => {
    const two = { auto_configure: { ready: false, reason: 'writes_off' as const, reasons: ['writes_off', 'host_unknown'] as PushApplyReason[] } };
    expect(applyBlockers(two, true)).toEqual(['host_unknown']);
    expect(applyBlockers(setup, true)).toEqual([]);
    expect(applyBlockers({ auto_configure: { ready: true, reason: null, reasons: [] } }, false)).toEqual(['writes_off']);
    expect(applyBlockers(two, false)).toEqual(['writes_off', 'host_unknown']);
  });

  test('every reason is said in plain words, with the form\'s limits', () => {
    const texts = ALL.map((r) => blockText(r, setup));
    expect(new Set(texts).size).toBe(ALL.length);
    expect(texts[0]).toContain('„אפשר שינויי הגדרות ב־NVR”');
    expect(texts[2]).toContain('15');
    expect(texts[3]).toContain('18091');
    expect(texts[5]).toContain('60');
    expect(WRITES_SWITCH_HREF).toBe('#/system/setup');
  });
});

test.describe('after a run', () => {
  test('applied: the waiting line, then the messages received', () => {
    expect(applyResultLines(applied).map((l) => [l.code, l.tone])).toEqual([['applied', 'ok'], ['waiting', 'info']]);
    expect(applyResultLines(applied)[0].text).toBe('המקליט הוגדר. ממתין להודעה ראשונה…');
    const later = { ...setup, event_mode: 'push' as const, received: { ...applied.received!, messages: 3 } };
    const lines = applyResultLines(applied, later);
    expect(lines.map((l) => l.code)).toEqual(['applied', 'received']);
    expect(lines[1].text).toContain('3');
  });

  test('the events mode still "poll" is said (Arx does not change it)', () => {
    const r = { ...applied, event_mode: 'poll' as const, event_mode_action: 'set_push' as const, listening: false, received: null };
    expect(applyResultLines(r).map((l) => [l.code, l.tone])).toEqual([['applied', 'ok'], ['mode_poll', 'warn'], ['waiting', 'info']]);
  });

  test('a form without the url field in token mode is a warning; address mode is fine', () => {
    const noUrl = { ...applied, readback: { ...applied.readback, path_supported: false, path_matches: null } };
    expect(applyResultLines(noUrl).map((l) => l.code)).toContain('path_not_kept');
    expect(applyResultLines({ ...noUrl, auth: 'address' }).map((l) => l.code)).not.toContain('path_not_kept');
  });

  test('a read-back that differs: one warning, nothing about waiting', () => {
    const lines = applyResultLines({ ...applied, applied: false, reason: 'readback_mismatch' });
    expect(lines.map((l) => [l.code, l.tone])).toEqual([['mismatch', 'warn']]);
    expect(lines[0].text).toContain('ידנית');
  });
});

test.describe('where it is drawn and what it sends', () => {
  test('both hosts draw it once the values were read, and re-read on "בדוק שוב"', () => {
    const panel = read('components/nvr-push-setup.ts');
    const help = read('components/recorder-push-help.ts');
    for (const src of [panel, help]) {
      expect(src).toContain("import './recorder-push-apply';");
      expect(src).toMatch(/<recorder-push-apply recorder-id=\$\{this\.recorderId\} \.setup=\$\{v\} @push-recheck=\$\{\(\) => void this\.load\(\)\}/);
    }
    expect(help).toContain('@push-writes-goto');
  });

  test('a system administrator only; confirmed inline; POST with confirm: true', () => {
    const el = read('components/recorder-push-apply.ts');
    expect(el).toContain('if (!v || !systemAdminOf(session.me)) return nothing;');
    expect(el).toContain('data-push-apply-confirm');
    expect(el).not.toContain('<sw-dialog');
    expect(el).not.toMatch(/setInterval|setTimeout/);
    const api = read('api/recorders.ts');
    expect(api).toContain("post<RecorderPushApplied>(`recorders/${enc(id)}/push-setup/apply`, { confirm: true })");
  });

  test('every new text has its English; the platform is never named', () => {
    const src = read('components/recorder-push-apply.ts') + read('components/recorder-push-apply-logic.ts');
    const keys = [...new Set([...src.matchAll(/tr\('([^']+)'/g)].map((m) => m[1]))];
    expect(keys.length).toBeGreaterThan(15);
    for (const k of keys) expect(en[k as keyof typeof en], k).toBeTruthy();
    expect(en['הגדר את המקליט אוטומטית' as keyof typeof en]).toBe('Configure the recorder automatically');
    const english = keys.map((k) => en[k as keyof typeof en]).join(' ');
    expect(`${keys.join(' ')} ${english}`).not.toMatch(/Home Assistant|Supervisor|HA\b/i);
  });
});
