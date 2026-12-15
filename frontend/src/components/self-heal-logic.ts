// SELF-HEAL-2660 (ideas page 12.12, idea 3): the words of "מצלמה שנפלה חוזרת לבד" (self-heal-panel.ts, self-heal-camera.ts), pure so the
// unit spec reads them without a browser. Honest wording, as in the manual restart: the recorder "accepted" a restart command ("נשלחה"),
// it never "restarted" the camera; a lost answer is "לא ידוע". What the system did by itself is said as such ("המערכת ...").
import type { CameraState, HoldReason, SelfHealCamera, SelfHealChanges, SelfHealEvent, SelfHealRange, SelfHealState, SelfHealSummary, SelfHealValues } from '../api/self-heal';
import { reasonText, resultText } from './recorder-reboot-logic';
import { tr } from '../i18n/msg/components';

export type Tone = 'ok' | 'warn' | 'err' | 'muted';

/** Why the system is waiting instead of restarting a camera that is down (the server's closed list). */
export function holdText(reason: HoldReason | string | null | undefined): string {
  switch (reason) {
    case null:
    case undefined:
      return '';
    case 'not_supported':
      return tr('המקליט הזה לא מאפשר לאתחל מצלמה');
    case 'writes_off':
      return tr('שינויים במקליט כבויים בהגדרות החיבור');
    case 'mass_outage':
      return tr('כמה מצלמות נפלו יחד · כנראה תקלת רשת או חשמל, לא מאתחלים');
    case 'recorder_busy':
      return tr('המקליט עצמו מופעל מחדש');
    case 'recently_rebooted':
      return tr('המצלמה קיבלה פקודת אתחול לפני זמן קצר');
    case 'quiet_hours':
      return tr('שעות שקטות · ינסה כשיסתיימו');
    case 'in_use':
      return tr('מישהו צופה בהקלטה שלה או מייצא ממנה');
    case 'site_cap':
      return tr('הגיע לתקרת האתחולים לשעה באתר');
    case 'recorder_offline':
      return tr('המקליט לא זמין · לא שופטים מצלמה כשהמקליט עצמו לא עונה');
    case 'no_reading':
      return tr('אין קריאה עדכנית מהמקליט');
    case 'few_readings':
      return tr('ממתין לבדיקות נוספות של המקליט');
    case 'send_backoff':
      return tr('הפקודה למקליט לא נשלחה · ממתין לפני ניסיון נוסף');
    case 'escalated_recently':
      return tr('כבר הועברה לטיפול ב־24 השעות האחרונות');
    default:
      return tr('ממתין לפני אתחול');
  }
}

/** Why the system stopped trying and handed the camera to a person. */
export function escalationText(reason: string | null | undefined, attempts: number): string {
  switch (reason) {
    case 'attempts':
      return attempts === 1 ? tr('לא חזרה אחרי אתחול אחד') : tr('לא חזרה אחרי {n} אתחולים', { n: attempts });
    case 'daily_cap':
      return tr('נוצלו האתחולים המותרים ב־24 השעות האחרונות');
    case 'refused':
      return tr('המקליט דחה את פקודת האתחול');
    case 'mass_outage':
      return tr('כמה מצלמות במקליט נפלו יחד · לא אותחלו');
    default:
      return '';
  }
}

/** What happened with the service ticket when the system handed the camera over. */
export function ticketText(outcome: string | null | undefined, number: number | null | undefined): string {
  switch (outcome) {
    case 'created':
      return number ? tr('נפתחה קריאת שירות #{n}', { n: number }) : tr('נפתחה קריאת שירות');
    case 'absorbed':
      return number ? tr('נוסף לקריאה הפתוחה #{n}', { n: number }) : tr('נוסף לקריאה הפתוחה');
    case 'tickets_off':
      return tr('מודול הקריאות כבוי · נשלחה התראה בלבד');
    case 'no_department':
      return tr('לא נבחרה מחלקה · נשלחה התראה בלבד');
    case 'failed':
      return tr('הקריאה לא נפתחה · נשלחה התראה');
    case 'repeat':
      return tr('כבר הועברה לטיפול ב־24 השעות האחרונות · בלי התראה נוספת');
    case 'mass':
      return tr('התראה אחת למקליט, בלי קריאת שירות');
    default:
      return '';
  }
}

interface EventView {
  title: string;
  detail: string;
  tone: Tone;
}

/** One line of "מה המערכת ניסתה לבד". */
export function eventView(ev: Pick<SelfHealEvent, 'kind' | 'result' | 'reason' | 'attempt' | 'ticket_number' | 'detail'>): EventView {
  const n = ev.attempt ?? 0;
  switch (ev.kind) {
    case 'reboot': {
      const result = (ev.result ?? 'unknown') as Parameters<typeof resultText>[0];
      const why = reasonText({ result, reason: ev.reason });
      const word = resultText(result);
      return {
        title: tr('אתחול אוטומטי · ניסיון {n}', { n }),
        detail: why ? `${word} · ${why}` : word,
        tone: result === 'sent' ? 'ok' : result === 'refused' ? 'err' : result === 'sending' ? 'muted' : 'warn',
      };
    }
    case 'not_recovered':
      return { title: tr('לא חזרה אחרי האתחול'), detail: tr('ניסיון {n}', { n }), tone: 'warn' };
    case 'recovered':
      return { title: tr('המצלמה חזרה'), detail: n > 1 ? tr('אחרי {n} אתחולים', { n }) : n === 1 ? tr('אחרי אתחול אחד') : tr('חזרה לבד, בלי אתחול'), tone: 'ok' };
    case 'escalated':
      return { title: tr('הועבר לטיפול'), detail: [escalationText(ev.reason, n), ticketText(ev.detail, ev.ticket_number)].filter(Boolean).join(' · '), tone: 'err' };
    case 'held':
      return { title: tr('ממתין לפני אתחול'), detail: holdText(ev.reason), tone: 'muted' };
    default:
      return { title: ev.kind, detail: '', tone: 'muted' };
  }
}

/** The camera's own line in its settings drawer. */
export function cameraLine(cam: SelfHealCamera): { text: string; tone: Tone } {
  if (!cam.enabled) return { text: tr('האתחול האוטומטי כבוי באתר'), tone: 'muted' };
  if (!cam.supported) return { text: tr('המקליט הזה לא מאפשר לאתחל מצלמה · לא נתמך'), tone: 'muted' };
  if (cam.excluded) return { text: tr('המצלמה הוצאה מהאתחול האוטומטי'), tone: 'muted' };
  if (!cam.writes_enabled) return { text: tr('שינויים במקליט כבויים · המערכת רק עוקבת'), tone: 'warn' };
  return stateLine(cam.state, cam.hold_reason, cam.attempts, cam.attempts_per_day, cam.offline_min);
}

export function stateLine(state: CameraState, hold: HoldReason | null, attempts: number, perDay: number, offlineMin: number): { text: string; tone: Tone } {
  switch (state) {
    case 'offline':
      return hold ? { text: tr('מנותקת · ממתין: {why}', { why: holdText(hold) }), tone: 'warn' } : { text: tr('מנותקת · תאותחל אם לא תחזור תוך {m} דק׳', { m: offlineMin }), tone: 'warn' };
    case 'rebooting':
      return { text: tr('נשלח אתחול ({n} מתוך {k}) · בודק אם חזרה', { n: attempts, k: perDay }), tone: 'warn' };
    case 'escalated':
      return hold === 'escalated_recently'
        ? { text: tr('נפלה שוב · כבר הועברה לטיפול ב־24 השעות האחרונות'), tone: 'err' }
        : hold === 'mass_outage'
          ? { text: tr('כמה מצלמות במקליט לא מחוברות · הועבר לבדיקה בלי אתחול'), tone: 'err' }
          : { text: tr('לא חזרה אחרי אתחול · הועבר לטיפול'), tone: 'err' };
    default:
      return { text: tr('פעיל · מצלמה שמנותקת יותר מ־{m} דק׳ תאותחל אוטומטית', { m: offlineMin }), tone: 'ok' };
  }
}

/** The short line under the switch: who turned it on, or what "off" means. */
export function statusText(st: Pick<SelfHealState, 'values' | 'enabled_by' | 'enabled_at'>, when: (iso: string) => string): string {
  if (!st.values.enabled) return tr('כבוי · המערכת לא שולחת פקודות למצלמות');
  return st.enabled_by && st.enabled_at ? tr('פעיל · הופעל על ידי {who} ב־{t}', { who: st.enabled_by, t: when(st.enabled_at) }) : tr('פעיל');
}

/** The counts line ('' when there is nothing to say). */
export function summaryText(s: SelfHealSummary): string {
  const now = [
    s.watching ? tr('{n} מנותקות במעקב', { n: s.watching }) : '',
    s.rebooting ? tr('{n} באתחול', { n: s.rebooting }) : '',
    s.escalated ? tr('{n} מצלמות הועברו לטיפול', { n: s.escalated }) : '',
  ].filter(Boolean);
  const day = s.attempts_24h || s.recovered_24h || s.escalated_24h
    ? tr('ב־24 שעות: {a} אתחולים · {r} מצלמות חזרו · {e} מצלמות הועברו לטיפול', { a: s.attempts_24h, r: s.recovered_24h, e: s.escalated_24h })
    : '';
  return [...now, day].filter(Boolean).join(' · ');
}

/** The recorders the system cannot act on, each with its reason (an empty list = every recorder can). */
export function recorderNotes(st: Pick<SelfHealState, 'recorders'>): { id: string; text: string }[] {
  const many = st.recorders.length > 1;
  return st.recorders.flatMap((r) => {
    const name = many ? `${r.name}: ` : '';
    if (!r.supported) return [{ id: r.id, text: name + tr('המקליט הזה לא מאפשר לאתחל מצלמה · לא נתמך') }];
    if (!r.writes_enabled) return [{ id: r.id, text: name + tr('שינויים במקליט כבויים · המערכת תעקוב ולא תאתחל עד שיופעלו') }];
    return [];
  });
}

/** A number field's problem ('' = fine): whole numbers inside the server's range. */
export function numError(value: number, range: SelfHealRange): string {
  if (!Number.isInteger(value) || value < range.min || value > range.max) return tr('מספר שלם בין {min} ל־{max}', { min: range.min, max: range.max });
  return '';
}

/** Quiet hours need a real window (start ≠ end); a window may cross midnight. */
export function quietError(enabled: boolean, start: string, end: string): string {
  if (!enabled) return '';
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(start) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(end)) return tr('שעה בצורה HH:MM');
  return start === end ? tr('שעת ההתחלה והסיום זהות') : '';
}

/** The lines of the "turn on" confirmation: how many cameras are offline right now (each is judged on its own by the rules below - a
 * camera already down at turn-on is never counted as part of a shared fault by its time alone), what a mass outage gets (no restart; one
 * notification after `massMin` minutes), and that the restart through the recorder of a disconnected camera is not yet verified on a
 * real recorder. */
export function confirmLines(v: Pick<SelfHealState['values'], 'offline_min' | 'verify_min' | 'attempts_per_day' | 'site_per_hour'>, ticketsOn: boolean,
  offlineNow: number, massMin: number): string[] {
  return [
    offlineNow === 0
      ? tr('כרגע אין מצלמות מנותקות.')
      : offlineNow === 1
        ? tr('מצלמה אחת מנותקת כרגע. גם היא נבדקת לפי הכללים שלמטה.')
        : tr('{n} מצלמות מנותקות כרגע. כל אחת נבדקת לבד לפי הכללים שלמטה.', { n: offlineNow }),
    tr('מצלמה שהמקליט מדווח שהיא מנותקת לפחות {m} דק׳, בשלוש בדיקות לפחות, תקבל פקודת אתחול דרך המקליט. לכמה דקות אין ממנה לייב והקלטה.', { m: v.offline_min }),
    tr('עד {k} אתחולים למצלמה ב־24 שעות, ועד {h} באתר בשעה. אחרי כל אתחול ממתינים {w} דק׳ לבדוק אם חזרה.', { k: v.attempts_per_day, h: v.site_per_hour, w: v.verify_min }),
    tr('כשכמה מצלמות נפלו יחד אין אתחול: אחרי {m} דק׳ נשלחת התראה אחת לבדיקה. לא מאתחלים גם כשהמקליט לא זמין, בשעות שקטות, או בזמן צפייה בהקלטה או ייצוא.', { m: massMin }),
    ticketsOn ? tr('אם לא עזר: נשלחת התראה ונפתחת קריאת שירות אחת למצלמה.') : tr('אם לא עזר: נשלחת התראה.'),
    tr('כל פקודה נרשמת ביומן השינויים ובאודיט. אפשר לכבות בכל רגע.'),
    tr('עדיין לא נבדק על מקליט אמיתי שהמקליט מעביר אתחול למצלמה שהוא מדווח שהיא מנותקת. אם המקליט ידחה את הפקודה, המצלמה תועבר לטיפול מיד.'),
  ];
}

/** The draft as the server takes it: the opted-out cameras as what was added and what was removed against the list the screen loaded
 * (a camera someone else left out meanwhile stays out). */
export function draftChanges(draft: Partial<SelfHealValues>, loaded: readonly string[]): SelfHealChanges {
  const { excluded, ...rest } = draft;
  const out: SelfHealChanges = { ...rest };
  if (excluded) {
    const add = excluded.filter((id) => !loaded.includes(id));
    const remove = loaded.filter((id) => !excluded.includes(id));
    if (add.length) out.exclude_add = add;
    if (remove.length) out.exclude_remove = remove;
  }
  return out;
}

/** The tone of a camera row's state chip. */
export function stateTone(state: CameraState, hold: HoldReason | null): Tone {
  return state === 'escalated' ? 'err' : state === 'rebooting' ? 'warn' : state === 'offline' ? (hold ? 'muted' : 'warn') : 'ok';
}
