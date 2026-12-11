// NVR-PUSH-AUTOCONF-2620: the pure half of recorder-push-apply (no element, no request): why "הגדר את המקליט אוטומטית" cannot run now,
// and the lines after it ran. Node-tested in tests/unit-recorder-push-apply-2620.spec.ts. Owner rule: the platform is "the home system".
import type { RecorderPushApplied, RecorderPushSetup } from '../api/recorders';
import { tr } from '../i18n/msg/components';

export type PushApplyReason = RecorderPushSetup['auto_configure']['reasons'][number];

/** Where the writes switch lives (Settings › connection to the NVR); a host that shows the switch beside the button scrolls to it instead. */
export const WRITES_SWITCH_HREF = '#/system/setup';

/** The reasons that stop it now: the server's list, without `writes_off` once the switch beside it was turned on (`writesOn`). */
export function applyBlockers(setup: Pick<RecorderPushSetup, 'auto_configure'>, writesOn: boolean | null = null): PushApplyReason[] {
  const all = setup.auto_configure?.reasons ?? (setup.auto_configure?.reason ? [setup.auto_configure.reason] : []);
  if (writesOn === true) return all.filter((r) => r !== 'writes_off');
  if (writesOn === false && !all.includes('writes_off')) return ['writes_off', ...all];
  return all;
}

/** The plain words of a reason (what to do instead). */
export function blockText(reason: PushApplyReason, setup: Pick<RecorderPushSetup, 'listen_port' | 'host_max' | 'path_max'>): string {
  switch (reason) {
    case 'writes_off':
      return tr('שינויי הגדרות במקליט כבויים. הפעילו את „אפשר שינויי הגדרות ב־NVR” בהגדרות החיבור.');
    case 'host_unknown':
      return tr('כתובת השרת לא זוהתה. הזינו אותה בהגדרות המתקדמות של החיבור.');
    case 'host_unfit':
      return tr('המקליט מקבל רק כתובת IPv4 של עד {n} תווים. הזינו אותה בהגדרות המתקדמות של החיבור.', { n: setup.host_max });
    case 'port_not_mapped':
      return tr('פורט הדחיפה {port} עדיין לא פתוח במערכת הבית (שלב 1 ב„איך מגדירים?”).', { port: setup.listen_port });
    case 'port_unknown':
      return tr('לא ידוע איזה פורט פתוח במערכת הבית. הזינו אותו בהגדרות המתקדמות של החיבור.');
    case 'path_too_long':
      return tr('הנתיב ארוך מ־{n} תווים ולא ייכנס לשדה של המקליט.', { n: setup.path_max });
  }
}

interface PushApplyLine {
  code: 'applied' | 'mismatch' | 'mode_poll' | 'path_not_kept' | 'received' | 'waiting';
  tone: 'ok' | 'warn' | 'info';
  text: string;
}

/** The lines after a run: the outcome, what is still missing (the events mode, a form without the url field in token mode), and the
 * messages received - from the newest read (`setup`, after "בדוק שוב") when there is one, else from the run's own answer. */
export function applyResultLines(result: RecorderPushApplied, setup: Pick<RecorderPushSetup, 'event_mode' | 'received'> | null = null): PushApplyLine[] {
  if (!result.applied) {
    return [{ code: 'mismatch', tone: 'warn', text: tr('המקליט קיבל את הבקשה, אבל הערכים שנקראו ממנו בחזרה שונים. בדקו את עמוד שרת ההתראות במקליט, או הגדירו אותו ידנית.') }];
  }
  const out: PushApplyLine[] = [{ code: 'applied', tone: 'ok', text: tr('המקליט הוגדר. ממתין להודעה ראשונה…') }];
  const mode = setup?.event_mode ?? result.event_mode;
  if (mode !== 'push') out.push({ code: 'mode_poll', tone: 'warn', text: tr('בחרו בעריכת החיבור „אירועים: דחיפה מהמכשיר”, אחרת Arx לא מקבל את הדחיפות.') });
  if (result.auth !== 'address' && !result.readback.path_supported) {
    out.push({ code: 'path_not_kept', tone: 'warn', text: tr('המקליט לא שומר את הנתיב, ולכן Arx לא יזהה את הדחיפות שלו. בחרו בהגדרות המתקדמות של החיבור „אימות דחיפות: לפי כתובת המכשיר”.') });
  }
  const received = setup ? setup.received : result.received;
  const n = received?.messages ?? 0;
  out.push(n
    ? { code: 'received', tone: 'ok', text: tr('התקבלו {n} הודעות מהמקליט', { n }) }
    : { code: 'waiting', tone: 'info', text: tr('עוד לא התקבלה הודעה מהמקליט') });
  return out;
}
