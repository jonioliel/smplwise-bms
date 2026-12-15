// BULK-REBOOT-2631 (owner request 11.12): the words and states of "אתחול כל המצלמות" / "אתחול המקליט" (recorder-reboot-panel.ts),
// pure so the unit spec reads them without a browser. Honest wording: a camera the recorder accepted the command for is "נשלחה" (sent),
// never "אותחלה" (rebooted); a lost answer is "לא ידוע", never "נכשלה".
import type { BulkRebootItem, BulkRebootJob, BulkRebootResult, RecorderRebootState } from '../api/recorder-reboot';
import { tr } from '../i18n/msg/components';

export type Tone = 'ok' | 'warn' | 'err' | 'muted';

/** Why "אתחול כל המצלמות" cannot start now (the server's closed list), in plain words; '' = it can. */
export function cameraReasonText(reason: string | null | undefined): string {
  switch (reason) {
    case null:
    case undefined:
      return '';
    case 'no_channel_reboot':
      return tr('מקליטי Provision אינם מאפשרים לאתחל מצלמה דרך המקליט.');
    case 'not_supported':
      return tr('אתחול מצלמות אינו נתמך עבור סוג המקליט הזה.');
    case 'no_permission':
      return tr('נדרשת הרשאה לאתחול מצלמות (מנהל מערכת).');
    case 'writes_off':
      return tr('שינויים ב־NVR כבויים בהגדרות החיבור של המקליט.');
    case 'job_running':
      return tr('אתחול המצלמות כבר מתבצע.');
    case 'recorder_rebooting':
      return tr('המקליט מופעל מחדש עכשיו. אפשר לאתחל מצלמות בעוד כמה דקות.');
    case 'no_cameras':
      return tr('אין במקליט מצלמות פעילות לאתחול.');
    default:
      return tr('לא זמין כרגע.');
  }
}

/** Why "אתחול המקליט" cannot be pressed now; '' = it can. */
export function recorderReasonText(reason: string | null | undefined, holdS = 0): string {
  switch (reason) {
    case null:
    case undefined:
      return '';
    case 'not_supported':
      return tr('הפעלה מחדש של המקליט אינה נתמכת עבור סוג המקליט הזה.');
    case 'no_permission':
      return tr('נדרשת הרשאה להפעלה מחדש של המקליט (מנהל מערכת).');
    case 'writes_off':
      return tr('שינויים ב־NVR כבויים בהגדרות החיבור של המקליט.');
    case 'job_running':
      return tr('ממתין לסיום אתחול המצלמות.');
    case 'cooldown':
      return tr('המקליט קיבל פקודת הפעלה מחדש לפני רגע. אפשר שוב בעוד {n} דק׳.', { n: Math.max(1, Math.ceil(holdS / 60)) });
    default:
      return tr('לא זמין כרגע.');
  }
}

/** The minutes the whole job takes to send (the last camera starts after (count - 1) pauses), rounded up; at least 1. */
export function sendMinutes(count: number, staggerS: number): number {
  return Math.max(1, Math.ceil((Math.max(0, count - 1) * staggerS) / 60));
}

/** The confirmation's lines: how many cameras, the downtime, the recordings, the pace, the cooldown, the audit. */
export function cameraConfirmLines(st: RecorderRebootState, recorderName: string): string[] {
  const c = st.cameras;
  const lines = [
    recorderName
      ? tr('פקודת אתחול תישלח ל־{n} מצלמות של {name}.', { n: c.count, name: recorderName })
      : tr('פקודת אתחול תישלח ל־{n} מצלמות של המקליט.', { n: c.count }),
    tr('כל מצלמה לא תשדר ולא תקליט כ־{n} דקות עד שתחזור.', { n: Math.max(1, Math.round(c.down_s / 60)) }),
    tr('הפקודות נשלחות בהדרגה: עד {n} בו־זמנית, {s} שנ׳ בין שליחה לשליחה (כ־{m} דק׳ בסך הכול).', {
      n: st.defaults.concurrency, s: st.defaults.stagger_s, m: sendMinutes(c.count, st.defaults.stagger_s),
    }),
  ];
  if (c.cooling > 0) lines.push(tr('{n} מצלמות קיבלו פקודת אתחול לפני פחות מ־5 דקות, והפעם לא תישלח פקודה נוספת.', { n: c.cooling }));
  lines.push(tr('ההתראות על מצלמות לא זמינות מושהות לזמן האתחול. הפעולה נרשמת באודיט עם שם המשתמש.'));
  return lines;
}

/** One camera's result word. */
export function resultText(result: BulkRebootResult): string {
  switch (result) {
    case 'queued':
      return tr('ממתינה');
    case 'sending':
      return tr('נשלחת…');
    case 'sent':
      return tr('נשלחה');
    case 'refused':
      return tr('המקליט דחה');
    case 'not_sent':
      return tr('לא נשלחה');
    case 'timeout':
      return tr('אין תשובה');
    case 'unknown':
      return tr('לא ידוע');
  }
}

export function resultTone(result: BulkRebootResult): Tone {
  return result === 'sent' ? 'ok' : result === 'refused' ? 'err' : result === 'queued' || result === 'sending' ? 'muted' : 'warn';
}

/** Why a camera was not sent / refused, in plain words ('' when there is nothing to add). */
export function reasonText(item: Pick<BulkRebootItem, 'result' | 'reason'>): string {
  if (item.result === 'not_sent') {
    switch (item.reason) {
      case 'stopped':
        return tr('נעצר');
      case 'forbidden':
        return tr('אין הרשאה');
      case 'writes_off':
        return tr('שינויים כובו');
      case 'not_found':
        return tr('המצלמה הוסרה');
      case 'cooldown':
        return tr('קיבלה פקודה לפני פחות מ־5 דק׳');
      case 'recorder_unreachable':
        return tr('המקליט לא זמין');
      case 'not_configured':
        return tr('המקליט לא מוגדר');
      default:
        return '';
    }
  }
  if (item.result === 'refused') return item.reason === 'nvr_not_supported' ? tr('אין תמיכה בערוץ') : item.reason === 'source_forbidden' ? tr('הרשאות במקליט') : '';
  return '';
}

/** After a send: what the recorder's health reading says about the camera since ('' = no fresh reading). */
export function backText(item: Pick<BulkRebootItem, 'result' | 'connected'>): string {
  if (item.result !== 'sent' && item.result !== 'timeout' && item.result !== 'unknown') return '';
  return item.connected === true ? tr('חזרה') : item.connected === false ? tr('עוד לא חזרה') : '';
}

export function isRunning(job: BulkRebootJob | null | undefined): boolean {
  return !!job && job.state === 'running';
}

/** The job's headline. */
export function jobStateText(job: BulkRebootJob): string {
  const done = job.total - job.counts.queued - job.counts.sending;
  switch (job.state) {
    case 'running':
      return tr('שולח פקודות אתחול… {done} מתוך {total}', { done, total: job.total });
    case 'done':
      return tr('אתחול המצלמות הסתיים');
    case 'stopped':
      return tr('אתחול המצלמות נעצר');
    case 'halted':
      return tr('אתחול המצלמות נעצר: שינויים ב־NVR כובו');
    case 'interrupted':
      return tr('אתחול המצלמות הופסק באמצע');
  }
}

export function jobTone(job: BulkRebootJob): Tone {
  if (job.state === 'running') return 'muted';
  const c = job.counts;
  if (c.refused > 0) return 'err';
  return c.not_sent + c.timeout + c.unknown > 0 || job.state !== 'done' ? 'warn' : 'ok';
}

/** The counts line ("נשלחו 12 מתוך 16 · המקליט דחה 1 · לא נשלחו 2 · לא ידוע 1"); zero parts are left out. */
export function jobCountsText(job: BulkRebootJob): string {
  const c = job.counts;
  const parts = [tr('נשלחו {n} מתוך {total}', { n: c.sent, total: job.total })];
  if (c.refused) parts.push(tr('המקליט דחה {n}', { n: c.refused }));
  if (c.not_sent) parts.push(tr('לא נשלחו {n}', { n: c.not_sent }));
  if (c.timeout + c.unknown) parts.push(tr('לא ידוע {n}', { n: c.timeout + c.unknown }));
  return parts.join(' · ');
}

/** The cameras worth a chip: every one while the list is open, otherwise only those that were not simply sent (the rest is a count). */
export function shownItems(job: BulkRebootJob, all: boolean): BulkRebootItem[] {
  return all ? job.items : job.items.filter((i) => i.result !== 'sent');
}

/** Provision's recorder reboot follows the vendor's guide and was not executed on a real unit yet: say so. */
export function unverifiedRecorderText(st: RecorderRebootState): string {
  return st.vendor === 'provision_isr' && st.recorder.supported && !st.recorder.verified_on_device
    ? tr('פקודת ההפעלה מחדש של Provision לפי מדריך היצרן; טרם נבדקה על מקליט אמיתי.')
    : '';
}
