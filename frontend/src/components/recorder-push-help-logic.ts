// RECORDER-PUSH-HELP-2600: the pure half of recorder-push-help (no element, no request): the three setup steps of a recorder that sends
// its alarms only by push, and the status lines read from GET /recorders/{id}/push-setup. Node-tested in
// tests/unit-recorder-push-help-2600.spec.ts. Owner rule: the platform is "the home system", never named.
import type { RecorderPushSetup } from '../api/recorders';
import { tr } from '../i18n/msg/components';

/** The add-on's push listener port (config.yaml `18091/tcp`); the server's own value replaces it once read. */
export const PUSH_PORT = 18091;
/** The heartbeat the owner sets on the recorder; the server's `heartbeat_s` replaces it once read. */
export const PUSH_HEARTBEAT_S = 30;

interface PushHelpStep {
  n: 1 | 2 | 3;
  title: string;
  text: string;
}

/** The three steps, in the owner's words (09.12). `setup`: the values the administrator read, else the defaults. */
export function pushHelpSteps(setup: Pick<RecorderPushSetup, 'listen_port' | 'heartbeat_s'> | null): PushHelpStep[] {
  const port = setup?.listen_port ?? PUSH_PORT;
  const n = setup?.heartbeat_s ?? PUSH_HEARTBEAT_S;
  return [
    { n: 1, title: tr('פותחים את פורט הדחיפה במערכת הבית'),
      text: tr('במערכת הבית: הגדרות › תוספים › Arx › תצורה › רשת. ליד {port} מקלידים {port}, שומרים ומפעילים מחדש רק את Arx, לא את כל מערכת הבית.', { port }) },
    { n: 2, title: tr('בוחרים דחיפה ב־Arx'),
      text: tr('במסך המקליט: „אירועים” › „דחיפה מהמכשיר” ושומרים. אחר כך „יעד דחיפת התראות” › „הצג”, ומעתיקים את הכתובת, הפורט והנתיב.') },
    { n: 3, title: tr('מגדירים את המקליט'),
      text: tr('במקליט, בעמוד שרת ההתראות (Alarm Server / Alarm Host): מדביקים את הכתובת, הפורט והנתיב, ומפעילים פעימת חיים כל {n} שניות.', { n }) },
  ];
}

export interface PushHelpStatus {
  /** The step the line belongs to. */
  step: 1 | 2 | 3;
  code: 'port_mapped' | 'port_not_mapped' | 'port_unknown' | 'listening' | 'not_listening' | 'mode_push' | 'mode_poll' | 'received' | 'nothing_received';
  tone: 'ok' | 'warn' | 'info';
  text: string;
}

/** What the server reports now, per step - only what GET /push-setup says (never a guess): the add-on's port mapping and whether the
 * listener runs (step 1), the events mode (step 2), whether the recorder's messages arrive (step 3). Pure (unit-tested). */
export function pushHelpStatus(v: RecorderPushSetup): PushHelpStatus[] {
  const out: PushHelpStatus[] = [];
  if (v.port_mapping === 'mapped') out.push({ step: 1, code: 'port_mapped', tone: 'ok', text: tr('הפורט פתוח במערכת הבית ({port})', { port: v.mapped_port ?? v.listen_port }) });
  else if (v.port_mapping === 'not_mapped') out.push({ step: 1, code: 'port_not_mapped', tone: 'warn', text: tr('הפורט {port} עדיין לא פתוח במערכת הבית', { port: v.listen_port }) });
  else out.push({ step: 1, code: 'port_unknown', tone: 'info', text: tr('לא ידוע אם הפורט פתוח במערכת הבית') });
  out.push(v.listening
    ? { step: 1, code: 'listening', tone: 'ok', text: tr('Arx מאזין לדחיפות') }
    : { step: 1, code: 'not_listening', tone: 'warn', text: tr('Arx עוד לא מאזין לדחיפות') });
  out.push(v.event_mode === 'push'
    ? { step: 2, code: 'mode_push', tone: 'ok', text: tr('„אירועים” מוגדר ל„דחיפה מהמכשיר”') }
    : { step: 2, code: 'mode_poll', tone: 'warn', text: tr('„אירועים” עדיין לא מוגדר ל„דחיפה מהמכשיר”') });
  if (v.received) {
    out.push(v.received.messages
      ? { step: 3, code: 'received', tone: 'ok', text: tr('התקבלו {n} הודעות מהמקליט', { n: v.received.messages }) }
      : { step: 3, code: 'nothing_received', tone: 'warn', text: tr('עוד לא התקבלה הודעה מהמקליט') });
  }
  return out;
}
