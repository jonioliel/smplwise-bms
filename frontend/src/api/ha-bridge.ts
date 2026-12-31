/** ENTRY-SLIM-2860: the state and the pairing of the bridge, for the settings screen. api/ha.ts exports the same names. */
import { get, post } from './client';
import { ltrIsolate } from '../i18n/bidi';
import { dayTimeText } from './day-format';
import { tr } from '../i18n/msg/api-devices';
import type { HaIntegrationStatus, HaStatus } from './ha';

export const haStatus = () => get<HaStatus>('ha/status');
/** BRIDGE-STALE-DISCOVERY-2383: `announced` = a regenerated code was sent to the existing bridge through Arx's own discovery message;
 *  `announce_path` = a new code reaches the bridge by itself here (absent on an older server). */
export interface BridgePairing { pairing_code: string | null; key_set?: boolean; addon_host: string; addon_url: string; paired_at: string | null; announced?: boolean; announce_path?: boolean }
export const bridgePairing = (regenerate = false) => get<BridgePairing>(`ha/bridge/pairing${regenerate ? '?regenerate=true' : ''}`);
/** BRIDGE-STALE-DISCOVERY-2383: the regenerate row and its result tell the truth for each case. */
export function regenHint(announcePath: boolean | undefined): string {
  if (announcePath === true) return tr('מבטל את הצימוד הקיים; הקוד החדש נשלח לגשר הקיים אוטומטית, והגשר מחליף אותו רק אחרי ש־Arx מאשר אותו');
  if (announcePath === false) return tr('מבטל את הצימוד הקיים; בהתקנה הזו הקוד לא נשלח אוטומטית - מזינים אותו בגשר בתשתית המערכת');
  return tr('מבטל את הצימוד הקיים; יש להגדיר מחדש את האינטגרציה');
}

export function regenMessage(announced: boolean | undefined): string {
  return announced
    ? tr('נוצר קוד צימוד חדש והוא נשלח לגשר הקיים. בתוך דקה הצימוד אמור לחזור ל"מצומד".')
    : tr('נוצר קוד צימוד חדש. הוא לא נשלח לגשר אוטומטית: בתשתית המערכת מחקו את SMPLWISE Bridge והוסיפו אותה שוב עם הכתובת והקוד שמוצגים כאן.');
}
export const installBridge = () => post<HaIntegrationStatus>('ha/bridge/install');

export function fmtTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return ltrIsolate(dayTimeText(d, { seconds: true }));
}
