import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { RecorderPushSetup } from '../src/api/recorders';
import { PUSH_HEARTBEAT_S, PUSH_PORT, pushHelpStatus, pushHelpSteps } from '../src/components/recorder-push-help-logic';
import { en } from '../src/i18n/lang/en/i18n/msg/components';

// RECORDER-PUSH-HELP-2600 (owner 09.12): "איך מגדירים?" next to the recorder's no-events alert and in its settings - the three steps,
// the server's status lines, and where the dialog is opened. Node-only; the values come from GET /recorders/{id}/push-setup
// (backend tests/test_provision_push_only_2590.py, SEC-2590-FIXES finding 6: system administrators only, every read audited).

const SRC = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src');
const read = (f: string) => readFileSync(path.join(SRC, f), 'utf8');

const base: RecorderPushSetup = {
  recorder_id: 'nvr-1', event_mode: 'push', push_only: true,
  host: '192.0.2.40', host_source: 'supervisor', host_fits: true, host_max: 15,
  port: 18091, port_source: 'mapping', port_fits: true,
  path: `/${'a'.repeat(32)}/SendAlarmStatus`, path_length: 49, path_fits: true, path_max: 60,
  auth: 'token', heartbeat_s: 30, listen_port: 18091, port_mapping: 'mapped', mapped_port: 18091, listening: true,
  received: { messages: 4, invalid: 0, unknown: 0, unknown_paths: 0, timeouts: 0, last_message_age_s: 12 },
  writes_enabled: true, auto_configure: { ready: true, reason: null, reasons: [] },
};

test.describe('the three steps', () => {
  test('default values: port 18091 and a 30 second heartbeat, in the owner\'s order', () => {
    const steps = pushHelpSteps(null);
    expect(steps.map((s) => s.n)).toEqual([1, 2, 3]);
    expect(PUSH_PORT).toBe(18091);
    expect(PUSH_HEARTBEAT_S).toBe(30);
    expect(steps[0].text).toContain('הגדרות ‹ תוספים ‹ Arx ‹ תצורה ‹ רשת');
    expect(steps[0].text).toContain('ליד 18091 מקלידים 18091');
    expect(steps[0].text).toContain('רק את Arx');
    expect(steps[1].text).toContain('„דחיפה מהמכשיר”');
    expect(steps[1].text).toContain('„יעד דחיפת התראות” ‹ „הצג”');
    expect(steps[2].text).toContain('כל 30 שניות');
  });

  test('the server\'s port and heartbeat replace the defaults', () => {
    const steps = pushHelpSteps({ listen_port: 18092, heartbeat_s: 20 });
    expect(steps[0].text).toContain('ליד 18092 מקלידים 18092');
    expect(steps[2].text).toContain('כל 20 שניות');
  });

  test('owner rule: the platform is never named - "the home system" only', () => {
    const texts = pushHelpSteps(null).map((s) => `${s.title} ${s.text}`).join(' ');
    expect(texts).toContain('מערכת הבית');
    expect(texts).not.toMatch(/Home Assistant|HA\b|Supervisor/i);
    const logic = read('components/recorder-push-help-logic.ts') + read('components/recorder-push-help.ts');
    const english = Object.entries(en).filter(([he]) => logic.includes(`'${he}'`)).map(([, e]) => e).join(' ');
    expect(english).toContain('home system');
    expect(english).not.toMatch(/Home Assistant|Supervisor/i);
  });
});

test.describe('the status lines (only what the server says)', () => {
  test('a working setup: port open, listening, push mode, messages received', () => {
    expect(pushHelpStatus(base).map((l) => [l.step, l.code, l.tone])).toEqual([
      [1, 'port_mapped', 'ok'], [1, 'listening', 'ok'], [2, 'mode_push', 'ok'], [3, 'received', 'ok'],
    ]);
    expect(pushHelpStatus(base)[0].text).toContain('18091');
  });

  test('nothing done yet: port closed, not listening, poll mode, nothing received', () => {
    const v = { ...base, port_mapping: 'not_mapped' as const, mapped_port: null, listening: false, event_mode: 'poll' as const, received: { ...base.received!, messages: 0 } };
    expect(pushHelpStatus(v).map((l) => [l.code, l.tone])).toEqual([
      ['port_not_mapped', 'warn'], ['not_listening', 'warn'], ['mode_poll', 'warn'], ['nothing_received', 'warn'],
    ]);
  });

  test('an unknown mapping is said as unknown; no received block, no line', () => {
    const lines = pushHelpStatus({ ...base, port_mapping: 'unknown', received: null });
    expect(lines.map((l) => [l.code, l.tone])).toEqual([['port_unknown', 'info'], ['listening', 'ok'], ['mode_push', 'ok']]);
  });

  test('every new text has its English', () => {
    const src = read('components/recorder-push-help-logic.ts') + read('components/recorder-push-help.ts');
    const keys = [...src.matchAll(/tr\('([^']+)'/g)].map((m) => m[1]);
    expect(keys.length).toBeGreaterThan(15);
    for (const k of keys) expect(en[k as keyof typeof en], k).toBeTruthy();
    expect(en['איך מגדירים?']).toBeTruthy();
  });
});

test.describe('where it opens, and what it may read', () => {
  test('the dialog reads push-setup only on a press, never on open, and sends a non-administrator to the administrator', () => {
    const el = read('components/recorder-push-help.ts');
    expect(el).toContain('recorderPushSetup(this.recorderId)');
    expect(el).not.toMatch(/connectedCallback|firstUpdated|willUpdate/);
    expect(el).toMatch(/data-push-help-show[^>]*@click=\$\{\(\) => void this\.load\(\)\}/);
    expect(el).toContain('systemAdminOf(session.me)');
    expect(el).toContain('פנה למנהל המערכת');
    expect(el).toContain('maskedPath(v.path)');
  });

  test('three hosts open it lazily: the health card\'s alarm row, the push target, the events field', () => {
    for (const f of ['components/recorder-health-panel.ts', 'components/nvr-push-setup.ts', 'components/nvr-connection-form.ts']) {
      const s = read(f);
      // REVIEW-2600C M2: through the one shared loader (components/recorder-push-help-lazy.ts), which settles and has a failed state
      expect(s, f).toContain("import { loadPushHelp, pushHelpFailedPanel } from './recorder-push-help-lazy';");
      expect(s, f).not.toMatch(/^import '\.\/recorder-push-help';/m);
      expect(s, f).toContain("tr('איך מגדירים?')");
    }
    expect(read('components/recorder-health-panel.ts')).toMatch(/ev\.pushOnly \|\| c\.events\?\.error === 'push_silent'/);
    expect(read('components/nvr-push-setup.ts')).toContain('.setup=${v}'); // the values already read are handed over: no second audited read
    expect(read('components/nvr-connection-form.ts')).toMatch(/key === 'event_mode' && d\.vendor === 'provision_isr' && this\.context !== 'add'/);
    expect(read('components/recorder-push-help-lazy.ts')).toContain("import('./recorder-push-help')");
    // RECORDER-ALERT-LINK-2630: the item's link moved into summaryItemHref (the health tab, with the steps of its recorder open)
    expect(read('screens/live-overview.ts')).toContain('link: summaryItemHref(it)');
    expect(read('components/recorder-alert-link-logic.ts')).toContain("export const HEALTH_TAB_HREF = '#/system/diagnostics?tab=health'");
  });
});
