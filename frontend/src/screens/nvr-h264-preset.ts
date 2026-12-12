/**
 * NVR-H264-BULK-2341 / H265-FIRST-2640: the pure logic of the one-click encoding layouts in the bulk encoding dialog (nvr-encoding-batch)
 * and of the per-recorder switch "אפשר שינויי הגדרות ב־NVR" (components/nvr-writes-switch). No DOM and no network, so the unit spec runs
 * it in Node.
 *
 * H265-FIRST-2640 (owner 12.12): three layouts, offered side by side with no single one pushed - every layout plays (H.265 as it is on
 * every device that decodes it, the H.264 safety net elsewhere) and the installer decides:
 *  - "ראשי H.265 · משני H.264": `role_settings` {main: H.265, sub: H.264} (one preview, one confirmation, one batch);
 *  - "הכול H.265": `{codec: 'H.265'}`;
 *  - "הכול H.264": `{codec: 'H.264'}` (the NVR-H264-BULK-2341 preset).
 * A layout adds no write path: it only chooses the streams (all cameras or the cameras already ticked; main, sub or both) and the target
 * codec (every other field "ללא שינוי"), then runs the EXISTING preview -> confirmation -> start of CR-020 phase D. The server plans every
 * stream against its device (the profile the codec needs, a resolution it does not offer moved to the closest, the rest kept), lists the
 * streams it cannot change with the reason, and the undo-all of the result puts back the values captured before.
 */
import type { EncodingSettings } from '../api/nvr-batch';
import type { EncStream } from './nvr-encoding-logic';
import { tr } from '../i18n/msg/media';

export type PresetScope = 'all' | 'selected';
export type PresetRole = 'both' | 'main' | 'sub';
export type PresetLayout = 'h265_h264' | 'h265' | 'h264';

export const PRESET_TITLE = tr('פריסת קידוד לכל הזרמים');
/** Shown while no layout is chosen: the three are equal, the installer decides. */
export const PRESET_INTRO = tr('שלוש פריסות, כולן נתמכות: בחרו את מה שמתאים לאתר. H.265 מוצג כמו שהוא בכל מכשיר שמפענח אותו (מומלץ Chrome, או Safari במכשירי Apple); במכשיר אחר מוצג זרם חלופי או תרגום ל־H.264.');
export const PRESET_FLOW = tr('לפני השינוי תוצג תצוגה מקדימה לכל זרם, ואחריו אפשר להחזיר לערכים הקודמים.');

interface PresetDef {
  id: PresetLayout;
  label: string;
  /** the short note under the layout (what it saves, where it plays) */
  note: string;
  /** what the preview receives: `settings` for every stream, `role_settings` per role (absent: `settings` for both) */
  settings: EncodingSettings;
  roleSettings?: { main: EncodingSettings; sub: EncodingSettings };
}

export const PRESETS: readonly PresetDef[] = [
  {
    id: 'h265_h264', label: tr('ראשי H.265 · משני H.264'),
    note: tr('ההקלטה בזרם הראשי חסכונית בנפח; הזרם המשני (קיר המצלמות) מנגן בכל דפדפן.'),
    settings: { codec: 'H.264' }, roleSettings: { main: { codec: 'H.265' }, sub: { codec: 'H.264' } },
  },
  {
    id: 'h265', label: tr('הכול H.265'),
    note: tr('הכי חסכוני בנפח ההקלטה. במכשיר שלא מפענח H.265 מוצג תרגום ל־H.264 בשרת הווידאו, עד מכסת התרגומים, ומעבר לה תמונה מתעדכנת.'),
    settings: { codec: 'H.265' },
  },
  {
    id: 'h264', label: tr('הכול H.264'),
    note: tr('מנגן בכל דפדפן ובלי תרגום; נפח ההקלטה עשוי לגדול.'),
    settings: { codec: 'H.264' },
  },
];

export const presetOf = (id: string | null | undefined): PresetDef | null => PRESETS.find((p) => p.id === id) ?? null;

/** The preview's body part of a layout: `{settings}` or `{settings, role_settings}`. */
export function presetRequest(id: PresetLayout): { settings: EncodingSettings; role_settings?: { main: EncodingSettings; sub: EncodingSettings } } {
  const p = presetOf(id) as PresetDef;
  return p.roleSettings ? { settings: { ...p.settings }, role_settings: { main: { ...p.roleSettings.main }, sub: { ...p.roleSettings.sub } } } : { settings: { ...p.settings } };
}

export const LAYOUT_ITEMS: { id: PresetLayout; label: string }[] = PRESETS.map((p) => ({ id: p.id, label: p.label }));

export const SCOPE_ITEMS: { id: PresetScope; label: string }[] = [
  { id: 'all', label: tr('כל המצלמות') },
  { id: 'selected', label: tr('המצלמות שנבחרו') },
];
export const ROLE_ITEMS: { id: PresetRole; label: string }[] = [
  { id: 'both', label: tr('ראשי ומשני') },
  { id: 'main', label: tr('ראשי') },
  { id: 'sub', label: tr('משני') },
];

const roleOk = (r: EncStream, role: PresetRole): boolean => role === 'both' || r.role === role;

/**
 * The streams the layout sends to the preview: every SELECTABLE stream of the scope's cameras with the chosen role. "המצלמות שנבחרו" = the
 * cameras that have at least one ticked stream (their other stream joins when the role says so). Streams already on the target codec are
 * kept: the server answers them as "כבר מוגדרים", so the person sees the whole picture.
 */
export function presetStreams(rows: EncStream[], selected: Set<string>, scope: PresetScope, role: PresetRole): EncStream[] {
  const cams = scope === 'selected' ? new Set(rows.filter((r) => selected.has(r.key)).map((r) => r.cameraId)) : null;
  return rows.filter((r) => r.selectable && roleOk(r, role) && (cams === null || cams.has(r.cameraId)));
}

/** The streams of the scope that cannot be chosen at all (and so never reach the preview), with how many are off because the
 * recorder's switch is off - the hint then points at the connection settings. */
export function presetBlocked(rows: EncStream[], selected: Set<string>, scope: PresetScope, role: PresetRole, writesOffReason: string): { total: number; writesOff: number } {
  const cams = scope === 'selected' ? new Set(rows.filter((r) => selected.has(r.key)).map((r) => r.cameraId)) : null;
  const out = rows.filter((r) => !r.selectable && roleOk(r, role) && (cams === null || cams.has(r.cameraId)));
  return { total: out.length, writesOff: out.filter((r) => r.reason === writesOffReason).length };
}

/** The keys to tick when the preset runs (the checklist then shows what was sent). */
export const presetKeys = (streams: EncStream[]): Set<string> => new Set(streams.map((r) => r.key));

/** The layout button's label: "החל על N זרמים" ("החל פריסה" while nothing is in scope or no layout is chosen). */
export function presetButtonLabel(n: number): string {
  if (n <= 0) return tr('החל פריסה');
  return n === 1 ? tr('החל על זרם אחד') : tr('החל על {n} זרמים', { n });
}

/** The line under the preset when it cannot run. */
export function presetEmptyLine(scope: PresetScope, blocked: { total: number; writesOff: number }, selectedCount: number): string {
  if (scope === 'selected' && selectedCount === 0) return tr('יש לסמן קודם מצלמה אחת לפחות ברשימה.');
  if (blocked.writesOff > 0) return tr('שינויי הגדרות ב־NVR כבויים. אפשר להפעיל אותם בהגדרות החיבור של ה־NVR.');
  return tr('אין זרמים שאפשר לשנות.');
}

/** The result's undo-all button (nvr-camera-batch): for a bulk ENCODING change it re-applies the values captured before the change -
 * "החזר לערכים הקודמים" (owner wording); the multi-camera SVC batch keeps its "בטל את מה שנשמר". */
export const undoLabel = (mode: string | null | undefined): string => (mode === 'encoding' ? tr('החזר לערכים הקודמים') : tr('בטל את מה שנשמר'));

// ------------------------------------------------------------------------------------------------ the switch (components/nvr-writes-switch)

export const WRITES_LABEL = tr('אפשר שינויי הגדרות ב־NVR');
export const WRITES_CONFIRM_HEADING = tr('להפעיל שינויי הגדרות ב־NVR?');
/** The dialog's three points (owner request): what Arx will write, that it is recorded, that it can be turned off at any time. */
export const WRITES_CONFIRM_POINTS: readonly string[] = [
  tr('Arx יכתוב הגדרות קידוד (קודק, רזולוציה, קצב, איכות) ישירות ל־NVR, רק אחרי תצוגה מקדימה ואישור שלכם.'),
  tr('כל הפעלה, כיבוי ושינוי נרשמים ביומן: מי ומתי.'),
  tr('אפשר לכבות בכל רגע; הכיבוי חל מיד וחוסם כל כתיבה ל־NVR הזה.'),
];
export const WRITES_CONFIRM_ACTION = tr('הפעל');

/** The switch's status line: on / off, the vendor default when never switched, who changed it last and when. */
export function writesStatusLine(s: { enabled: boolean; explicit: boolean; last_change: { at: string; by: string | null } | null }, fmt: (iso: string) => string): string {
  const head = s.enabled ? tr('פעיל') : tr('כבוי');
  if (!s.explicit || !s.last_change) return tr('{head} (ברירת המחדל)', { head });
  return `${head} · ${s.last_change.by ?? tr('מערכת')} · ${fmt(s.last_change.at)}`;
}
