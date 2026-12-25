/**
 * BACKUP-NOT-INCLUDED-2820: what a backup does not have, in the words of the screen. The keys are the codes of the server
 * (services/backup_left_out.py CODES, the same order); tests/test_backup_left_out_2820.py there fails when one has no sentence here.
 */
import { tr } from './msg/api-system';

/** What a person would look for after a restore. */
export const LOST: Record<string, string> = {
  tickets: tr('קריאות שירות'),
  maintenance_files: tr('קבצים של משימות תחזוקה'),
  calendars: tr('יומנים ופגישות'),
  notices: tr('הודעות ולוחות מודעות'),
  rules: tr('תרחישים וכללים'),
  schedules: tr('היסטוריה וגרסאות של לוחות זמנים ואוטומציות'),
  elevators: tr('מעליות'),
  generator: tr('גנרטור'),
  temperature: tr('יחידות טמפרטורה'),
  door_windows: tr('חלונות זמן לדלתות'),
  visitors: tr('מבקרים והרשאות כניסה זמניות'),
  intercom: tr('שיחות והודעות של עמדות הכניסה'),
  incidents: tr('אירועי חירום ונהלים'),
  shift_history: tr('אירועי משמרת ומסירות משמרת'),
  saved_videos: tr('קטעי וידאו שנשמרו'),
  walls: tr('מסכי קיר ונגנים'),
  preferences: tr('העדפות אישיות של המשתמשים'),
  home_mapping: tr('שיוך של חדרים וחיישנים לקומות'),
  emergency_contacts: tr('אנשי קשר לחירום'),
  event_history: tr('היסטוריית אירועים'),
  alerts: tr('התראות שנשלחו'),
  audit: tr('יומן הפעולות'),
  bill_numbers: tr('מספרי חשבון שכבר נוצלו'),
  meter_readings: tr('קריאות מלאות של מונים (הסיכומים היומיים נכללים)'),
};

/** What is set up again on a new computer. */
export const AGAIN: Record<string, string> = {
  connections: tr('סיסמאות וחיבורים (מקליטים, דואר, וואטסאפ)'),
  phones: tr('צימוד של טלפונים'),
  sign_in: tr('אישור כניסה נוסף וגישה מרחוק'),
  alarm_codes: tr('קודים של מערכת האזעקה'),
  access_control: tr('החיבור לבקרת הכניסה'),
};

/** `now`: a backup made today; `archive`: the one about to be restored; `restored`: the one that was. */
export type LeftOutWhen = 'now' | 'archive' | 'restored';

/** The names of the codes (null: the archive does not say, so all of them), in the order above. A code of a newer server is left out. */
export function leftOutNames(codes: readonly string[] | null): { lost: string[]; again: string[] } {
  const pick = (m: Record<string, string>) => Object.entries(m).filter(([c]) => codes === null || codes.includes(c)).map(([, s]) => s);
  return { lost: pick(LOST), again: pick(AGAIN) };
}

/** One line: the first two by name, and how many more. '' when there is nothing to say. */
export function leftOutLine(codes: readonly string[] | null, when: LeftOutWhen): string {
  const { lost, again } = leftOutNames(codes);
  const all = [...lost, ...again].map((s) => s.replace(/ \(.*\)$/, ''));
  if (!all.length) return '';
  const names = all.length > 3 ? `${all.slice(0, 2).join(', ')} ${tr('ועוד {n}', { n: all.length - 2 })}` : all.join(', ');
  if (codes === null) return tr('הגיבוי לא מפרט מה חסר בו. בדרך כלל חסרים: {names}', { names });
  return when === 'now' ? tr('לא נכלל בגיבוי: {names}', { names }) : when === 'archive' ? tr('לא נמצא בגיבוי הזה: {names}', { names }) : tr('לא היה בגיבוי ולכן לא חזר: {names}', { names });
}

export const LEFT_OUT_TEXT = {
  lost: tr('לא נכלל בגיבוי'),
  again: tr('מגדירים מחדש במחשב חדש'),
  stays: tr('מה שכבר יש במערכת הזו מהרשימה לא מוחלף.'),
};
