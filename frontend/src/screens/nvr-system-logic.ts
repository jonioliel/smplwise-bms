/**
 * FIX-VD4-2572: the pure words of the recorder's system section (הגדרות › חיבורים › NVR) for the answers FIX-VIDEO3-2571 added - no
 * DOM, no network, so the unit spec runs it in Node.
 *
 * - A recent-changes row the housekeeping pass settled from one read: `no_effect` ("the recorder still holds the previous value") was
 *   shown as "failed"; a settings change whose answer was lost stays `unknown` (amber, "check on site"), never "failed".
 * - A reboot / disk check pressed again while the previous one may still be running is held by the server (429 `rate_limited`,
 *   `details.scope` recorder | disk, `retry_after_s`): nothing was sent and nothing failed - an amber line with the wait, never red.
 */
import { ApiError } from '../api/client';
import type { NvrChange } from '../api/nvr';
import { tr } from '../i18n/msg/system-b';

/** The status word of one row of "recent changes on the NVR". */
export function nvrChangeWord(c: Pick<NvrChange, 'status'>): string {
  switch (c.status) {
    case 'applied':
      return tr('בוצע');
    case 'unchanged':
      return tr('ללא שינוי');
    case 'rolled_back':
      return tr('הוחזר');
    case 'unknown':
      return tr('לא ידוע · לבדוק במקום');
    case 'no_effect':
      return tr('לא נקלט · ה־NVR מחזיק את הערך הקודם');
    default:
      return tr('נכשל');
  }
}

/** Seconds until a held reboot / disk check may be pressed again (the server's cool-down), or null when `err` is not that hold. */
export function commandHold(err: unknown): number | null {
  if (!(err instanceof ApiError) || err.status !== 429 || err.code !== 'rate_limited') return null;
  const d = (err.body.details ?? {}) as { scope?: unknown; retry_after_s?: unknown };
  if (d.scope !== 'recorder' && d.scope !== 'disk') return null;
  return typeof d.retry_after_s === 'number' && d.retry_after_s > 0 ? Math.ceil(d.retry_after_s) : null;
}

/** The amber line of a held command: what was pressed, that nothing was sent, and how long to wait. */
export function holdText(label: string, seconds: number): string {
  const minutes = Math.max(1, Math.ceil(seconds / 60));
  return tr('{label}: הפקודה הקודמת עדיין עשויה להתבצע, ולכן לא נשלחה פקודה נוספת. אפשר ללחוץ שוב בעוד כ־{minutes} דק׳, אחרי שבודקים את מצב ה־NVR.', { label, minutes });
}
