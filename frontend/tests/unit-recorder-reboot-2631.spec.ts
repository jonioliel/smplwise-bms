import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { BulkRebootItem, BulkRebootJob, RecorderRebootState } from '../src/api/recorder-reboot';
import {
  backText, cameraConfirmLines, cameraReasonText, isRunning, jobCountsText, jobStateText, jobTone, reasonText, recorderReasonText, resultText,
  resultTone, sendMinutes, shownItems, unverifiedRecorderText,
} from '../src/components/recorder-reboot-logic';
import { en } from '../src/i18n/lang/en/i18n/msg/components';

// BULK-REBOOT-2631 (owner request 11.12): "אתחול כל המצלמות" / "אתחול המקליט" - why a button is disabled, the confirmation's lines (count,
// downtime, recordings, pace, cooldown), each camera's honest result word ("נשלחה", never "אותחלה"), the job's headline and counts, where
// the panel is drawn and what it sends. Node-only; the server side is smplwise_vms/backend/tests/test_bulk_reboot_2631.py.

const SRC = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src');
const read = (f: string) => readFileSync(path.join(SRC, f), 'utf8');

const state = (over: Partial<RecorderRebootState> = {}): RecorderRebootState => ({
  recorder_id: 'nvr-1', vendor: 'hikvision', writes_enabled: true,
  cameras: { supported: true, evidence: 'legacy', verified_on_device: false, reason: null, permitted: true, can_start: true, count: 16, cooling: 0, down_s: 120 },
  recorder: { supported: true, evidence: 'vendor_doc', verified_on_device: false, reason: null, permitted: true, can_reboot: true, hold_s: 0, down_s: 300 },
  defaults: { concurrency: 4, stagger_s: 3, concurrency_max: 8 }, rebooting_until: null, job: null, ...over,
});

const item = (channel: number, result: BulkRebootItem['result'], over: Partial<BulkRebootItem> = {}): BulkRebootItem => ({
  camera_id: `c${channel}`, channel, name: `מצלמה ${channel}`, result, reason: null, method: result === 'sent' ? 'GET' : null, sent_at: null, finished_at: null,
  connected: null, ...over,
});

const job = (items: BulkRebootItem[], st: BulkRebootJob['state'] = 'done'): BulkRebootJob => {
  const counts = { queued: 0, sending: 0, sent: 0, refused: 0, not_sent: 0, timeout: 0, unknown: 0 };
  for (const i of items) counts[i.result] += 1;
  return { id: 'j1', recorder_id: 'nvr-1', state: st, halt: st === 'halted' ? 'writes_off' : null, started_at: '2026-12-12T08:00:00Z', finished_at: null,
    started_by: 'admin', concurrency: 4, stagger_s: 3, total: items.length, counts, camera_down_s: 120, items };
};

test.describe('why a button is disabled', () => {
  test('every camera reason has its own plain words; none = enabled', () => {
    const reasons = ['no_channel_reboot', 'not_supported', 'no_permission', 'writes_off', 'job_running', 'recorder_rebooting', 'no_cameras'];
    const texts = reasons.map((r) => cameraReasonText(r));
    expect(new Set(texts).size).toBe(reasons.length);
    expect(texts.every((t) => t.length > 0)).toBe(true);
    expect(cameraReasonText(null)).toBe('');
    expect(cameraReasonText('no_channel_reboot')).toContain('Provision');
    expect(cameraReasonText('something_new')).toBe('לא זמין כרגע.');
  });

  test('the recorder: the cooldown says when, in minutes', () => {
    expect(recorderReasonText(null)).toBe('');
    expect(recorderReasonText('cooldown', 250)).toContain('5 דק׳');
    expect(recorderReasonText('cooldown', 30)).toContain('1 דק׳');
    expect(recorderReasonText('job_running')).toContain('אתחול המצלמות');
    expect(recorderReasonText('writes_off')).toBe(cameraReasonText('writes_off'));
  });

  test('Provision\'s recorder reboot is said to be unverified on a real unit; Hikvision\'s is not flagged', () => {
    expect(unverifiedRecorderText(state({ vendor: 'provision_isr' }))).toContain('טרם נבדקה');
    expect(unverifiedRecorderText(state())).toBe('');
    expect(unverifiedRecorderText(state({ vendor: 'provision_isr', recorder: { ...state().recorder, verified_on_device: true } }))).toBe('');
  });
});

test.describe('the confirmation', () => {
  test('count, downtime, recordings, the pace and the audit; the recorder named with two or more', () => {
    const lines = cameraConfirmLines(state(), 'NVR ראשי');
    expect(lines[0]).toBe('פקודת אתחול תישלח ל־16 מצלמות של NVR ראשי.');
    expect(lines[1]).toContain('לא תשדר ולא תקליט כ־2 דקות');
    expect(lines[2]).toContain('עד 4 בו־זמנית, 3 שנ׳');
    expect(lines[2]).toContain('כ־1 דק׳');
    expect(lines.at(-1)).toContain('נרשמת באודיט');
    expect(cameraConfirmLines(state(), '')[0]).toBe('פקודת אתחול תישלח ל־16 מצלמות של המקליט.');
  });

  test('cameras in their cooldown are announced; the send time grows with the count', () => {
    const cooling = state({ cameras: { ...state().cameras, cooling: 3 } });
    expect(cameraConfirmLines(cooling, '').some((l) => l.includes('3 מצלמות קיבלו פקודת אתחול לפני פחות מ־5 דקות'))).toBe(true);
    expect(cameraConfirmLines(state(), '').some((l) => l.includes('קיבלו פקודת אתחול לפני'))).toBe(false);
    expect(sendMinutes(1, 3)).toBe(1);
    expect(sendMinutes(64, 3)).toBe(4);
    expect(sendMinutes(0, 3)).toBe(1);
  });
});

test.describe('each camera and the job', () => {
  test('honest words: sent is never "rebooted"; a lost answer is unknown, not failed', () => {
    expect(resultText('sent')).toBe('נשלחה');
    expect(resultText('unknown')).toBe('לא ידוע');
    expect(resultText('timeout')).toBe('אין תשובה');
    expect(resultText('refused')).toBe('המקליט דחה');
    const all: BulkRebootItem['result'][] = ['queued', 'sending', 'sent', 'refused', 'not_sent', 'timeout', 'unknown'];
    expect(all.map((r) => resultText(r)).join(' ')).not.toMatch(/אותחלה|נכשל/);
    expect(all.map(resultTone)).toEqual(['muted', 'muted', 'ok', 'err', 'warn', 'warn', 'warn']);
  });

  test('why not sent, and whether it came back (the health reading, only after a send)', () => {
    expect(reasonText({ result: 'not_sent', reason: 'cooldown' })).toBe('קיבלה פקודה לפני פחות מ־5 דק׳');
    expect(reasonText({ result: 'not_sent', reason: 'stopped' })).toBe('נעצר');
    expect(reasonText({ result: 'refused', reason: 'nvr_not_supported' })).toBe('אין תמיכה בערוץ');
    expect(reasonText({ result: 'sent', reason: null })).toBe('');
    expect(backText({ result: 'sent', connected: true })).toBe('חזרה');
    expect(backText({ result: 'sent', connected: false })).toBe('עוד לא חזרה');
    expect(backText({ result: 'not_sent', connected: true })).toBe('');
  });

  test('headline, tone and counts', () => {
    const running = job([item(1, 'sent'), item(2, 'sending'), item(3, 'queued')], 'running');
    expect(isRunning(running)).toBe(true);
    expect(jobStateText(running)).toBe('שולח פקודות אתחול… 1 מתוך 3');
    const mixed = job([item(1, 'sent'), item(2, 'refused', { reason: 'nvr_not_supported' }), item(3, 'not_sent', { reason: 'cooldown' }), item(4, 'timeout'), item(5, 'unknown')]);
    expect(isRunning(mixed)).toBe(false);
    expect(jobCountsText(mixed)).toBe('נשלחו 1 מתוך 5 · המקליט דחה 1 · לא נשלחו 1 · לא ידוע 2');
    expect(jobTone(mixed)).toBe('err');
    expect(jobTone(job([item(1, 'sent')]))).toBe('ok');
    expect(jobTone(job([item(1, 'sent'), item(2, 'not_sent')], 'stopped'))).toBe('warn');
    expect(jobStateText(job([item(1, 'sent')], 'halted'))).toContain('כובו');
  });

  test('only the exceptions get a chip until the list is opened', () => {
    const j = job([item(1, 'sent'), item(2, 'sent'), item(3, 'unknown')]);
    expect(shownItems(j, false).map((i) => i.channel)).toEqual([3]);
    expect(shownItems(j, true).map((i) => i.channel)).toEqual([1, 2, 3]);
  });
});

test.describe('where it is drawn and what it sends', () => {
  test('the NVR system card draws the panel for the selected recorder, for Hikvision and for the Provision branch', () => {
    const screen = read('screens/system-setup.ts');
    expect(screen).toContain("import '../components/recorder-reboot-panel';");
    expect(screen).toMatch(/<recorder-reboot-panel recorder-id=\$\{this\.sysRecorder\} recorder-name=\$\{this\.recorderName\(this\.sysRecorder\)\}/);
    expect(screen.match(/\$\{this\.rebootSection\(\)\}/g)?.length).toBe(2);
    expect(screen).not.toContain('rebootNvr(');
  });

  test('the routes, the body, the typed word; never a retry, a poll only while the job runs', () => {
    const api = read('api/recorder-reboot.ts');
    expect(api).toContain("post<BulkRebootJob>(`recorders/${enc(recorderId)}/reboot-cameras`, { confirm: true, expected_count: expectedCount })");
    expect(api).toContain("post<RecorderRebootDone>(`recorders/${enc(recorderId)}/reboot`, { confirm })");
    const el = read('components/recorder-reboot-panel.ts');
    expect(el).toContain("this.word.trim().toUpperCase() !== 'RESTART'");
    expect(el).toContain('focusCancel: true');
    expect(el).toContain('danger: true');
    expect(el).not.toMatch(/setInterval/);
    expect(el).toMatch(/if \(isRunning\(job\)\) \{\s+this\.timer = window\.setTimeout/);
    expect(el.match(/startCameraReboot\(/g)?.length).toBe(1); // one call, from the confirmed press only
  });

  test('every new text has its English; the platform is never named', () => {
    const src = read('components/recorder-reboot-panel.ts') + read('components/recorder-reboot-logic.ts');
    const keys = [...new Set([...src.matchAll(/tr\('([^']+)'/g)].map((m) => m[1]))];
    expect(keys.length).toBeGreaterThan(50);
    for (const k of keys) expect(en[k as keyof typeof en], k).toBeTruthy();
    expect(en['אתחול כל המצלמות' as keyof typeof en]).toBe('Reboot all cameras');
    expect(en['נשלחה' as keyof typeof en]).toBe('Sent');
    const english = keys.map((k) => en[k as keyof typeof en]).join(' ');
    expect(`${keys.join(' ')} ${english}`).not.toMatch(/Home Assistant|Supervisor|HA\b/i);
    for (const k of ['נשלחה', 'לא ידוע', 'אין תשובה', 'אתחול המצלמות הסתיים']) expect(en[k as keyof typeof en], k).not.toMatch(/rebooted|failed/i); // honest: sent, not "rebooted"
  });
});
