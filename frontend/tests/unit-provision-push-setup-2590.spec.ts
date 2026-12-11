import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { RecorderPushSetup } from '../src/api/recorders';
import { eventsRow, maskedPath, pushOnly, pushSetupNotes } from '../src/components/nvr-push-setup-logic';

// PROVISION-V2-2590: the push target a Provision-ISR NVR is set to by hand (nvr-push-setup in the NVR connection settings), the
// connection-test warning of a push-only NVR and the health card's line. Node-only; the values come from
// GET /recorders/{id}/push-setup (backend tests/test_provision_push_only_2590.py).

const SRC = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src');
const read = (f: string) => readFileSync(path.join(SRC, f), 'utf8');

const base: RecorderPushSetup = {
  recorder_id: 'nvr-1', event_mode: 'push', push_only: true,
  host: '192.0.2.40', host_source: 'supervisor', host_fits: true, host_max: 15,
  port: 18091, port_source: 'mapping', port_fits: true,
  path: `/${'a'.repeat(32)}/SendAlarmStatus`, path_length: 49, path_fits: true, path_max: 60,
  auth: 'token', heartbeat_s: 30, listen_port: 18091, port_mapping: 'mapped', mapped_port: 18091, listening: true,
  received: { messages: 0, invalid: 0, unknown: 0, unknown_paths: 0, timeouts: 0, last_message_age_s: null },
  writes_enabled: true, auto_configure: { ready: true, reason: null, reasons: [] },
};

test.describe('the push target notes', () => {
  test('a complete, mapped target in push mode needs nothing more', () => {
    expect(pushSetupNotes(base)).toEqual([]);
  });

  test('an unmapped add-on port is a warning naming the port', () => {
    const notes = pushSetupNotes({ ...base, port_mapping: 'not_mapped', mapped_port: null, port_source: 'default' });
    expect(notes.map((n) => [n.code, n.tone])).toEqual([['port_not_mapped', 'warn']]);
    expect(notes[0].text).toContain('TCP 18091');
  });

  test('an unknown mapping is a reminder, not a warning', () => {
    expect(pushSetupNotes({ ...base, port_mapping: 'unknown' }).map((n) => [n.code, n.tone])).toEqual([['port_unknown', 'info']]);
  });

  test('a host name or a missing address does not fit the IPv4-only field', () => {
    expect(pushSetupNotes({ ...base, host: 'homeassistant.local', host_fits: false }).map((n) => n.code)).toEqual(['host_unfit']);
    expect(pushSetupNotes({ ...base, host: null, host_fits: false, host_source: 'unknown' }).map((n) => n.code)).toEqual(['host_missing']);
  });

  test('a path over the url limit is flagged', () => {
    expect(pushSetupNotes({ ...base, path_fits: false, path_length: 61 }).map((n) => n.code)).toEqual(['path_unfit']);
  });

  test('poll mode on a push-only NVR is a warning, on another NVR a reminder', () => {
    expect(pushSetupNotes({ ...base, event_mode: 'poll' }).map((n) => [n.code, n.tone])).toEqual([['mode_poll', 'warn']]);
    expect(pushSetupNotes({ ...base, event_mode: 'poll', push_only: null }).map((n) => [n.code, n.tone])).toEqual([['mode_poll', 'info']]);
  });

  test('the url path is masked until revealed: the token never shows by default', () => {
    expect(maskedPath(base.path)).toBe('/••••••/SendAlarmStatus');
    expect(maskedPath(base.path)).not.toContain('aaaa');
  });
});

test('the health card line is for a push-only Provision-ISR recorder only', () => {
  expect(pushOnly({ vendor: 'provision_isr', vendor_details: { provision_api: { events: 'push' } } })).toBe(true);
  expect(pushOnly({ vendor: 'provision_isr', vendor_details: { provision_api: { events: 'poll' } } })).toBe(false);
  expect(pushOnly({ vendor: 'provision_isr', vendor_details: null })).toBe(false);
  expect(pushOnly({ vendor: 'frigate', vendor_details: { provision_api: { events: 'push' } } })).toBe(false);
});

test('SEC-2590-FIXES: a silent push path is a fault row in the server words, a healthy push-only recorder keeps its line', () => {
  const pushApi = { provision_api: { events: 'push' } };
  const silent = { state: 'error' as const, text: 'No events are arriving from the recorder' };
  expect(eventsRow({ vendor: 'provision_isr', vendor_details: pushApi, events: silent })).toEqual({ state: 'error', text: silent.text, pushOnly: true });
  // the section alone (no fresh vendor reading) still shows the fault
  expect(eventsRow({ vendor: 'provision_isr', vendor_details: null, events: silent })).toEqual({ state: 'error', text: silent.text, pushOnly: false });
  expect(eventsRow({ vendor: 'provision_isr', vendor_details: pushApi, events: { state: 'ok' } })).toEqual({ state: 'ok', text: null, pushOnly: true });
  expect(eventsRow({ vendor: 'provision_isr', vendor_details: null, events: { state: 'ok' } })).toBeNull();
  expect(eventsRow({ vendor: 'hikvision', vendor_details: null })).toBeNull();
  const panel = read('components/recorder-health-panel.ts');
  expect(panel).toContain('eventsRow(c)');
});

test('the connection form knows the push-only warning and shows the push target for Provision-ISR in settings', () => {
  const form = read('components/nvr-connection-form.ts');
  expect(form).toMatch(/events_push_only: tr\(/);
  expect(form).toMatch(/v\.vendor === 'provision_isr' \? html`<nvr-push-setup recorder-id=/);
  const panel = read('components/nvr-push-setup.ts');
  expect(panel).toContain('recorderPushSetup(');
  expect(panel).not.toMatch(/connectedCallback\(\)\s*\{[^}]*load\(/s);
});
