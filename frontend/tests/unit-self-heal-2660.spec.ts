import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { HoldReason, SelfHealCamera, SelfHealEvent, SelfHealState, SelfHealSummary } from '../src/api/self-heal';
import {
  cameraLine, confirmLines, draftChanges, escalationText, eventView, holdText, numError, quietError, recorderNotes, stateLine, stateTone, statusText, summaryText,
  ticketText,
} from '../src/components/self-heal-logic';
import { en } from '../src/i18n/lang/en/i18n/msg/components';

// SELF-HEAL-2660 (ideas page 12.12, idea 3): "מצלמה שנפלה חוזרת לבד" - why the system waits, why it handed a camera over, what happened
// with the ticket, each history line, the camera's own line in its drawer, the switch's status line, the counts, the recorders it cannot
// act on, the field checks, the turn-on confirmation, and where the panel and the drawer line are drawn. Node-only; the server side is
// smplwise_vms/backend/tests/test_self_heal_2660.py.

const SRC = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src');
const read = (f: string) => readFileSync(path.join(SRC, f), 'utf8');

const HOLDS: HoldReason[] = ['not_supported', 'writes_off', 'mass_outage', 'recorder_busy', 'recently_rebooted', 'quiet_hours', 'in_use', 'site_cap', 'recorder_offline', 'no_reading',
  'few_readings', 'send_backoff', 'escalated_recently'];

const cam = (over: Partial<SelfHealCamera> = {}): SelfHealCamera => ({
  camera_id: 'c1', enabled: true, excluded: false, supported: true, writes_enabled: true, state: 'none', hold_reason: null, offline_since: null, attempts: 0,
  attempts_24h: 0, attempts_per_day: 2, offline_min: 10, verify_after: null, escalated_at: null, can_edit: true, ...over,
});

const ev = (over: Partial<SelfHealEvent>): SelfHealEvent => ({
  id: 'e1', at: '2026-12-13T08:00:00Z', camera_id: 'c1', camera_name: 'כניסה', recorder_id: 'nvr-1', kind: 'reboot', result: null, reason: null, attempt: 1,
  ticket_number: null, detail: null, ...over,
});

const ZERO: SelfHealSummary = { watching: 0, rebooting: 0, escalated: 0, attempts_24h: 0, recovered_24h: 0, escalated_24h: 0 };

test.describe('why the system waits', () => {
  test('every hold reason has its own plain words; none = empty', () => {
    const texts = HOLDS.map((r) => holdText(r));
    expect(new Set(texts).size).toBe(HOLDS.length);
    expect(texts.every((t) => t.length > 0)).toBe(true);
    expect(holdText(null)).toBe('');
    expect(holdText('something_new')).toBe('ממתין לפני אתחול');
    expect(holdText('mass_outage')).toContain('רשת או חשמל');
  });

  test('handing over: the reason and the ticket outcome', () => {
    expect(escalationText('attempts', 2)).toBe('לא חזרה אחרי 2 אתחולים');
    expect(escalationText('attempts', 1)).toBe('לא חזרה אחרי אתחול אחד');
    expect(escalationText('daily_cap', 0)).toContain('24');
    expect(escalationText('refused', 1)).toContain('דחה');
    expect(escalationText(null, 1)).toBe('');
    expect(escalationText('mass_outage', 0)).toBe('כמה מצלמות במקליט נפלו יחד · לא אותחלו');
    expect(ticketText('mass', null)).toBe('התראה אחת למקליט, בלי קריאת שירות');
    expect(stateLine('escalated', 'mass_outage', 0, 2, 10).text).toContain('בלי אתחול');
    expect(ticketText('created', 41)).toBe('נפתחה קריאת שירות #41');
    expect(ticketText('absorbed', 7)).toBe('נוסף לקריאה הפתוחה #7');
    expect(ticketText('tickets_off', null)).toContain('התראה בלבד');
    expect(ticketText('no_department', null)).toContain('מחלקה');
    expect(ticketText('failed', null)).toContain('לא נפתחה');
    expect(ticketText(null, null)).toBe('');
  });
});

test.describe('the history lines ("מה המערכת ניסתה לבד")', () => {
  test('a restart says "sent", never "restarted"; a refused one is red, a lost answer is unknown', () => {
    const sent = eventView(ev({ kind: 'reboot', result: 'sent', attempt: 1 }));
    expect(sent.title).toBe('אתחול אוטומטי · ניסיון 1');
    expect(sent.detail).toBe('נשלחה');
    expect(sent.tone).toBe('ok');
    expect(sent.detail).not.toContain('אותחלה');
    expect(eventView(ev({ result: 'refused' })).tone).toBe('err');
    expect(eventView(ev({ result: 'timeout' })).detail).toBe('אין תשובה');
    expect(eventView(ev({ result: 'unknown' })).detail).toBe('לא ידוע');
    expect(eventView(ev({ result: 'not_sent', reason: 'recorder_unreachable' })).detail).toBe('לא נשלחה · המקליט לא זמין');
  });

  test('recovered, not recovered, handed over, waiting', () => {
    expect(eventView(ev({ kind: 'recovered', attempt: 2 }))).toEqual({ title: 'המצלמה חזרה', detail: 'אחרי 2 אתחולים', tone: 'ok' });
    expect(eventView(ev({ kind: 'recovered', attempt: 1 })).detail).toBe('אחרי אתחול אחד');
    expect(eventView(ev({ kind: 'recovered', attempt: 0 })).detail).toBe('חזרה לבד, בלי אתחול');
    expect(eventView(ev({ kind: 'not_recovered', attempt: 1 })).tone).toBe('warn');
    const esc = eventView(ev({ kind: 'escalated', reason: 'attempts', attempt: 2, detail: 'created', ticket_number: 12 }));
    expect(esc).toEqual({ title: 'הועבר לטיפול', detail: 'לא חזרה אחרי 2 אתחולים · נפתחה קריאת שירות #12', tone: 'err' });
    const held = eventView(ev({ kind: 'held', reason: 'quiet_hours' }));
    expect(held.tone).toBe('muted');
    expect(held.title).toBe('ממתין לפני אתחול');
    expect(held.detail).toBe(holdText('quiet_hours'));
  });
});

test.describe("the camera's own line (settings drawer)", () => {
  test('off, not supported, left out and writes off come before the state', () => {
    expect(cameraLine(cam({ enabled: false, state: 'escalated' })).text).toBe('האתחול האוטומטי כבוי באתר');
    expect(cameraLine(cam({ supported: false })).text).toContain('לא נתמך');
    expect(cameraLine(cam({ excluded: true, state: 'offline' })).text).toBe('המצלמה הוצאה מהאתחול האוטומטי');
    expect(cameraLine(cam({ writes_enabled: false }))).toEqual({ text: 'שינויים במקליט כבויים · המערכת רק עוקבת', tone: 'warn' });
  });

  test('each state in words, with the installer\'s numbers', () => {
    expect(cameraLine(cam()).text).toBe('פעיל · מצלמה שמנותקת יותר מ־10 דק׳ תאותחל אוטומטית');
    expect(cameraLine(cam({ state: 'offline', offline_min: 15 })).text).toBe('מנותקת · תאותחל אם לא תחזור תוך 15 דק׳');
    expect(cameraLine(cam({ state: 'offline', hold_reason: 'in_use' })).text).toBe(`מנותקת · ממתין: ${holdText('in_use')}`);
    expect(cameraLine(cam({ state: 'rebooting', attempts: 1, attempts_per_day: 3 })).text).toBe('נשלח אתחול (1 מתוך 3) · בודק אם חזרה');
    expect(cameraLine(cam({ state: 'escalated' })).tone).toBe('err');
    expect(stateLine('none', null, 0, 2, 10).tone).toBe('ok');
    expect(stateTone('offline', 'quiet_hours')).toBe('muted');
    expect(stateTone('offline', null)).toBe('warn');
    expect(stateTone('rebooting', null)).toBe('warn');
    expect(stateTone('escalated', null)).toBe('err');
  });
});

test.describe('the card', () => {
  const base = { values: { enabled: false } as SelfHealState['values'], enabled_by: null, enabled_at: null };

  test('the status line says what off means and who turned it on', () => {
    expect(statusText(base, () => '')).toBe('כבוי · המערכת לא שולחת פקודות למצלמות');
    expect(statusText({ values: { enabled: true } as SelfHealState['values'], enabled_by: 'dana', enabled_at: '2026-12-13T08:00:00Z' }, () => '13.12 10:00'))
      .toBe('פעיל · הופעל על ידי dana ב־13.12 10:00');
  });

  test('the counts: empty when nothing happened; now + the last 24 hours', () => {
    expect(summaryText(ZERO)).toBe('');
    expect(summaryText({ ...ZERO, watching: 2, escalated: 1 })).toBe('2 מנותקות במעקב · מצלמה אחת הועברה לטיפול'); // COUNT-NOUNS-2670: "1 הועבר" took the masculine
    expect(summaryText({ ...ZERO, attempts_24h: 3, recovered_24h: 2 })).toBe('ב־24 שעות: 3 אתחולים · 2 מצלמות חזרו · 0 מצלמות הועברו לטיפול');
  });

  test('the recorders it cannot act on, named only when there are several', () => {
    const r = (id: string, supported: boolean, writes: boolean) => ({ id, name: `מקליט ${id}`, vendor: supported ? 'hikvision' : 'provision_isr', supported, writes_enabled: writes });
    expect(recorderNotes({ recorders: [r('a', true, true)] })).toEqual([]);
    expect(recorderNotes({ recorders: [r('a', false, true)] })[0].text).toBe('המקליט הזה לא מאפשר לאתחל מצלמה · לא נתמך');
    const two = recorderNotes({ recorders: [r('a', true, false), r('b', false, true), r('c', true, true)] });
    expect(two.map((n) => n.id)).toEqual(['a', 'b']);
    expect(two[0].text.startsWith('מקליט a: ')).toBe(true);
  });

  test('field checks match the server (whole numbers inside the range; quiet start ≠ end)', () => {
    const rg = { default: 10, min: 5, max: 240 };
    expect(numError(10, rg)).toBe('');
    expect(numError(4, rg)).toBe('מספר שלם בין 5 ל־240');
    expect(numError(241, rg)).not.toBe('');
    expect(numError(7.5, rg)).not.toBe('');
    expect(numError(Number.NaN, rg)).not.toBe('');
    expect(quietError(false, '08:00', '08:00')).toBe('');
    expect(quietError(true, '22:00', '07:00')).toBe('');
    expect(quietError(true, '08:00', '08:00')).toBe('שעת ההתחלה והסיום זהות');
    expect(quietError(true, '', '07:00')).toBe('שעה בצורה HH:MM');
  });

  test('the turn-on question says how many are offline now, what happens, the limits, when it never acts, the ticket, the audit, and what is not verified', () => {
    const v = { offline_min: 10, verify_min: 10, attempts_per_day: 2, site_per_hour: 4 };
    const on = confirmLines(v, true, 3, 30);
    expect(on).toHaveLength(7);
    expect(on[0]).toBe('3 מצלמות מנותקות כרגע. כל אחת נבדקת לבד לפי הכללים שלמטה.');
    expect(confirmLines(v, true, 1, 30)[0]).toBe('מצלמה אחת מנותקת כרגע. גם היא נבדקת לפי הכללים שלמטה.');
    expect(confirmLines(v, true, 0, 30)[0]).toBe('כרגע אין מצלמות מנותקות.');
    expect(on[3]).toBe('כשכמה מצלמות נפלו יחד אין אתחול: אחרי 30 דק׳ נשלחת התראה אחת לבדיקה. לא מאתחלים גם כשהמקליט לא זמין, בשעות שקטות, או בזמן צפייה בהקלטה או ייצוא.');
    expect(on[1]).toContain('10 דק׳');
    expect(on[1]).toContain('בשלוש בדיקות לפחות');
    expect(on[2]).toContain('עד 2 אתחולים');
    expect(on[2]).toContain('4 באתר');
    expect(on[4]).toContain('קריאת שירות');
    expect(on[5]).toContain('אודיט');
    expect(on[6]).toContain('עדיין לא נבדק על מקליט אמיתי');
    expect(confirmLines(v, false, 0, 30)[4]).not.toContain('קריאת');
  });

  test('the draft goes to the server as added / removed cameras, never as the whole list', () => {
    expect(draftChanges({ offline_min: 15 }, ['a'])).toEqual({ offline_min: 15 });
    expect(draftChanges({ excluded: ['a', 'c'] }, ['a', 'b'])).toEqual({ exclude_add: ['c'], exclude_remove: ['b'] });
    expect(draftChanges({ excluded: ['a'] }, ['a'])).toEqual({});
    expect('excluded' in draftChanges({ excluded: [] }, ['a'])).toBe(false);
  });

  test('a repeat hand-over and the new waits have their own words', () => {
    expect(holdText('few_readings')).toBe('ממתין לבדיקות נוספות של המקליט');
    expect(holdText('send_backoff')).toContain('לא נשלחה');
    expect(stateLine('escalated', 'escalated_recently', 0, 2, 10).text).toBe('נפלה שוב · כבר הועברה לטיפול ב־24 השעות האחרונות');
    expect(eventView({ kind: 'escalated', result: null, reason: 'daily_cap', attempt: 0, ticket_number: null, detail: 'repeat' }).detail)
      .toContain('בלי התראה נוספת');
  });
});

test.describe('English and placement', () => {
  test('every text of the three files has its English, with the same placeholders', () => {
    const table = en as Record<string, string>;
    for (const f of ['components/self-heal-logic.ts', 'components/self-heal-panel.ts', 'components/self-heal-camera.ts']) {
      for (const m of read(f).matchAll(/tr\('((?:[^'\\]|\\.)*)'/g)) {
        const key = m[1].replace(/\\'/g, "'");
        expect(table[key], `${f}: ${key}`).toBeTruthy();
        expect((table[key].match(/\{\w+\}/g) ?? []).sort(), key).toEqual((key.match(/\{\w+\}/g) ?? []).sort());
        expect(/[\u0590-\u05ff]/.test(table[key]), key).toBe(false);
      }
    }
  });

  test('the panel sits in Settings › health after the picture check; the line sits under the manual restart', () => {
    const diag = read('screens/system-diagnostics-health-view.ts'); // SETTINGS-SPLIT-2640: the health tab's rows live in its view
    expect(diag.indexOf('<self-heal-panel>')).toBeGreaterThan(diag.indexOf('<camera-image-health-settings>'));
    expect(read('screens/system-diagnostics-health.ts')).toContain("import '../components/self-heal-panel'");
    const live = read('screens/live-camera.ts');
    expect(live).toContain("import '../components/self-heal-camera'");
    expect(live.indexOf('<self-heal-camera')).toBeGreaterThan(live.indexOf('data-acc-reboot'));
  });

  test('the switch is the shared switch, controlled; turning on asks first, focus on cancel; no inner scrolling', () => {
    const panel = read('components/self-heal-panel.ts');
    expect(panel).toContain('<sw-toggle controlled');
    expect(panel).toContain('focusCancel: true');
    expect(panel).toContain('confirm: true');
    expect(panel).not.toMatch(/overflow(-[xy])?:\s*(auto|scroll)/);
    expect(panel).not.toContain('role="switch"');
    expect(read('components/self-heal-camera.ts')).toContain('controlled');
  });
});
