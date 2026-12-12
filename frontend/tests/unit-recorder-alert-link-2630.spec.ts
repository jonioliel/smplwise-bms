import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  HEALTH_TAB_HREF, PUSH_HELP_PARAM, pushHelpHref, pushHelpOfCheck, pushHelpOfNotification, pushHelpParam, summaryItemHref, validRecorderId,
} from '../src/components/recorder-alert-link-logic';
import { en } from '../src/i18n/lang/en/i18n/msg/components';

// RECORDER-ALERT-LINK-2630 (owner): the alert "no events from the recorder" (health summary item `nvr_push`, the bell's `system.health`
// row) gets "איך מגדירים?" that opens the push-setup steps (recorder-push-help) of ITS recorder. Node-only: the pure logic and where the
// hosts use it. The browser half: tests/evidence-recorder-alert-link-2630.spec.ts; the server half:
// smplwise_vms/backend/tests/test_recorder_alert_link_2630.py.

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f: string) => readFileSync(path.join(ROOT, f), 'utf8');

test.describe('the link', () => {
  test('the steps of a recorder are the health tab with push_help=<id>, the same address the server writes', () => {
    expect(HEALTH_TAB_HREF).toBe('#/system/diagnostics?tab=health');
    expect(pushHelpHref('nvr-1')).toBe('#/system/diagnostics?tab=health&push_help=nvr-1');
    expect(pushHelpHref('rec:2')).toBe('#/system/diagnostics?tab=health&push_help=rec%3A2');
    const server = read('../smplwise_vms/backend/smplwise/services/health_levels.py');
    expect(server).toContain(`PUSH_HELP_PARAM = "${PUSH_HELP_PARAM}"`);
    expect(server).toContain(`PUSH_HELP_BASE = "${HEALTH_TAB_HREF}"`);
  });

  test('the health tab reads the recorder back; a value that is not a recorder id is ignored', () => {
    const q = (s: string) => new URLSearchParams(s);
    expect(pushHelpParam(q('tab=health&push_help=nvr-1'))).toBe('nvr-1');
    expect(pushHelpParam(q('tab=health&push_help=rec%3A2'))).toBe('rec:2');
    for (const bad of ['tab=health', 'push_help=', 'push_help=..%2F..%2Fsettings', 'push_help=%3Cimg%3E', `push_help=${'a'.repeat(65)}`]) {
      expect(pushHelpParam(q(bad)), bad).toBeNull();
    }
    expect(validRecorderId('nvr-1')).toBe(true);
    expect(validRecorderId(7)).toBe(false);
    expect(validRecorderId('-x')).toBe(false);
  });

  test('the overview: nvr_push opens the steps of its recorder; an older server opens the health tab; others as before', () => {
    expect(summaryItemHref({ id: 'nvr_push', recorder_id: 'nvr-2' })).toBe('#/system/diagnostics?tab=health&push_help=nvr-2');
    expect(summaryItemHref({ id: 'nvr_push' })).toBe(HEALTH_TAB_HREF);
    expect(summaryItemHref({ id: 'nvr_api' })).toBe('#/system/diagnostics');
    expect(summaryItemHref({ id: 'video_service', recorder_id: 'nvr-2' })).toBe('#/system/diagnostics');
  });
});

test.describe('who the steps are for', () => {
  test('a notification row: only the server\'s push_help names a recorder', () => {
    expect(pushHelpOfNotification({ push_help: { recorder_id: 'nvr-2', name: 'מקליט חניון' } })).toEqual({ id: 'nvr-2', name: 'מקליט חניון' });
    expect(pushHelpOfNotification({ push_help: null })).toBeNull();
    expect(pushHelpOfNotification({})).toBeNull();
    expect(pushHelpOfNotification({ push_help: { recorder_id: '../x', name: 'x' } })).toBeNull();
  });

  test('the alarm-channel card: its meta names the recorder (an older server: none - the first recorder, as before)', () => {
    expect(pushHelpOfCheck({ push_help: true, recorder_id: 'nvr-1', recorder_name: 'NVR' })).toEqual({ id: 'nvr-1', name: 'NVR' });
    expect(pushHelpOfCheck({ push_help: true, recorder_id: 'nvr-1' })).toEqual({ id: 'nvr-1', name: '' });
    expect(pushHelpOfCheck({ push_help: true })).toBeNull();
  });
});

test.describe('where it opens', () => {
  test('the notification detail draws "איך מגדירים?" for the row that names a recorder, and the centre opens the steps in place', () => {
    const detail = read('src/components/notify-detail.ts');
    expect(detail).toContain("'push_help'");
    expect(detail).toMatch(/pushHelpOfNotification\(n\)\s*\?\s*html`<button[^`]*data-detail-act="push_help"[^`]*aria-haspopup="dialog"/);
    const center = read('src/components/notify-center.ts');
    expect(center).toContain("action === 'push_help'");
    expect(center).toContain('await loadPushHelp()');
    expect(center).toMatch(/<recorder-push-help open recorder-id=\$\{this\.pushHelp\.id\} name=\$\{this\.pushHelp\.name\}/);
    // the inner dialog's bubbling `close` must not reach the shell's `@close` on the centre (it closed the centre with the steps)
    expect(center).toMatch(/data-center-push-help=\$\{this\.pushHelp\.id\} @close=\$\{\(e: Event\) => \{[^}]*?e\.stopPropagation\(\);/);
    // the dialog stays its own chunk: the centre (entry chunk) never imports it statically
    expect(center).not.toMatch(/import\s+['"]\.\/recorder-push-help['"]/);
    expect(center).not.toMatch(/from\s+['"]\.\/recorder-push-help['"]/);
  });

  test('the health tab honours push_help=<id> once, and the card passes its recorder', () => {
    const diag = read('src/screens/system-diagnostics.ts');
    const health = read('src/screens/system-diagnostics-health-view.ts'); // SETTINGS-SPLIT-2640: the health tab's rows
    expect(diag).toContain('pushHelpParam(params)');
    expect(diag).toContain("replaceRoute('/system/diagnostics', new URLSearchParams({ tab: 'health' }))");
    expect(health).toContain('h.openPushHelp(pushHelpOfCheck(c.meta))');
    expect(health).toMatch(/<recorder-push-help open recorder-id=\$\{t\?\.id \?\? nothing\}/);
    expect(read('src/screens/live-overview.ts')).toContain('link: summaryItemHref(it)');
  });

  test('no banner change: the banner logic does not know the link', () => {
    const banner = read('src/shell/health-banner-logic.ts');
    expect(banner).not.toContain('push_help');
    expect(banner).not.toContain('recorder-alert-link');
  });
});

test('English: the button reuses the push help\'s own words', () => {
  expect(en['איך מגדירים?']).toBe('How do I set it up?');
  expect(en['ההסבר לא נטען']).toBe('The help did not load');
  expect(en['רעננו את הדף ונסו שוב']).toBe('Reload the page and try again');
});
