/**
 * CR-020 S2 phase B: the pure logic of the stream editing on הגדרות › אבטחה › מצלמות - which controls a stream gets (and why one is
 * disabled), the editor's draft and its diff, the lock rules, the texts of the ONE confirmation, the Hebrew line of every error
 * code and the display of the change log. No DOM and no network, so the unit spec runs it in Node.
 *
 * Rules carried from the owner and the contract:
 *  - only a holder of `nvr.configure` sees edit controls (the list's / the detail's `can_write`); the server checks everything;
 *  - `writable` is null in the list and boolean only in the detail: a control is offered only after the detail was read;
 *  - a control that cannot act is disabled and its reason lives ONLY in the tooltip / aria-label (clean operator screens);
 *  - an unknown outcome (`source_unavailable` with `details.outcome = "unknown"`) is never retried by the screen: "הסטטוס נבדק".
 * Device strings (codec_raw, profile, channel names) are only ever rendered as text by the callers; nothing here builds HTML.
 */
import type { BitrateMode, CameraDetail, EncodingChanges, EncodingField, NvrCamera, StreamChange, StreamEncoding, StreamOptions } from '../api/nvr-settings';
import { DASH, ROLE_HE } from './nvr-cameras-logic';
import { tr } from '../i18n/msg/media';
import { ApiError, fieldsOf } from '../api/client';

export const FIELD_HE: Record<EncodingField, string> = {
  codec: tr('קידוד'), profile: tr('פרופיל'), resolution: tr('רזולוציה'), fps: 'FPS', bitrate_mode: tr('סוג קצב'), bitrate_kbps: tr('קצב'), quality: tr('איכות'), gop: 'GOP',
  svc: 'SVC', smart_codec: 'Smart codec', b_frames: 'B-frames',
};

/** The fields the editor can change in S2 (B-frames are `field_not_supported` on the server). */
export const EDIT_FIELDS: EncodingField[] = ['codec', 'profile', 'resolution', 'fps', 'bitrate_mode', 'bitrate_kbps', 'quality', 'gop', 'svc', 'smart_codec'];

// ------------------------------------------------------------------------------------------------ which controls a stream gets

export interface Ctx {
  /** The list's `can_write` (nvr.configure at installation scope). */
  canWrite: boolean;
  /** The list is the registry's last reading (the device could not be read): no etag, nothing can be written. */
  stale: boolean;
  /** null until the camera's detail was read (the first time `writable` and the options are known). */
  detail: CameraDetail | null | 'error';
}

export interface Control {
  /** Rendered at all (false: no permission, or the answer is not known yet - the cell stays plain text). */
  show: boolean;
  enabled: boolean;
  /** The tooltip / aria-label of a disabled control. Never a visible paragraph. */
  reason: string;
}

const NONE: Control = { show: false, enabled: false, reason: '' };

export const REASON_HE: Record<string, string> = {
  read_only: tr('השינוי אינו זמין'),
  not_supported: tr('ה־NVR אינו תומך בשינוי הזרם הזה'),
  capabilities_unreadable: tr('יכולות הזרם אינן ידועות'),
  proxied: tr('ה־NVR אינו מאפשר לשנות את הזרם הזה'),
  offline: tr('המצלמה אינה מקוונת'),
  stale: tr('ה־NVR אינו זמין'),
  detail_error: tr('ה־NVR אינו זמין'),
  no_options: tr('יכולות הזרם אינן ידועות'),
  // Provision-ISR (CR-025 NN2B): the NVR itself cannot write this stream (server support gate, 409 `nvr_not_supported`)
  device_refused: tr('ה־NVR אינו מעביר שינויים למצלמה הזו'),
  write_api_missing: tr('ה־NVR אינו תומך בשינוי הגדרות זרם'),
  no_caps: tr('יכולות הזרם אינן ידועות'),
  writes_disabled: tr('כתיבה ל־NVR הזה כבויה'),
};

/** `not_writable_reason` is a code of the server or - when the device's capability documents were refused - the device's own short status
 * (`notSupport`, `http_404`, `capabilities_invalid`): none of those is shown raw; any unknown code means "the capabilities are not known". */
export const reasonHe = (code: string | null | undefined): string => (!code ? REASON_HE.read_only : REASON_HE[code] ?? REASON_HE.no_options);

/** The control state of one stream for the SVC toggle (`kind: 'svc'`) or the editor's pencil (`kind: 'edit'`). */
export function control(kind: 'svc' | 'edit', cam: Pick<NvrCamera, 'camera_id' | 'online'>, s: StreamEncoding | null, ctx: Ctx): Control {
  if (!s || !ctx.canWrite || !cam.camera_id) return NONE;
  if (kind === 'svc' && s.svc === null) return NONE; // no SVC element on this stream: a dash, as in S1
  if (ctx.detail === null) return NONE; // not read yet: writable is null in the list, so no toggle yet
  if (ctx.stale) return { show: true, enabled: false, reason: REASON_HE.stale };
  if (ctx.detail === 'error') return { show: true, enabled: false, reason: REASON_HE.detail_error };
  if (ctx.detail.stale) return { show: true, enabled: false, reason: REASON_HE.stale };
  if (ctx.detail.can_write === false) return NONE; // a camera deny for this administrator: no edit controls at all
  const fresh = ctx.detail.camera.streams.find((x) => x.stream_ref === s.stream_ref) ?? s;
  if (fresh.writable === false) return { show: true, enabled: false, reason: reasonHe(fresh.not_writable_reason) };
  if (fresh.writable !== true) return NONE;
  if (cam.online === false) return { show: true, enabled: false, reason: REASON_HE.offline };
  const opts = ctx.detail.options?.[s.stream_ref];
  if (!opts) return { show: true, enabled: false, reason: REASON_HE.no_options };
  if (kind === 'svc' && !opts.svc) return { show: true, enabled: false, reason: REASON_HE.not_supported };
  if (s.etag === null) return { show: true, enabled: false, reason: REASON_HE.stale };
  return { show: true, enabled: true, reason: '' };
}

// ------------------------------------------------------------------------------------------------ the ONE confirmation

/** Display of a field's value in the confirmation, the change log and the editor (LTR values are wrapped by the caller). */
export function valueLabel(field: EncodingField | string, v: unknown): string {
  if (v === null || v === undefined || v === '') return DASH;
  if (typeof v === 'boolean') return v ? tr('פעיל') : tr('כבוי');
  if (field === 'fps') return v === 'full' || v === 0 ? tr('מלא') : String(v);
  if (field === 'resolution') return String(v).replace(/x/i, '×');
  if (field === 'bitrate_kbps') return `${v} kbps`;
  return String(v);
}

export interface Detail {
  field: EncodingField;
  label: string;
  from: string;
  to: string;
  /** Re-review R1: a value recorded as unconfirmed (it may be another administrator's) - marked in the dialog. */
  mark?: 'unconfirmed';
}

export interface ConfirmModel {
  heading: string;
  /** "camera · stream. The picture will cut for a few seconds." */
  lead: string;
  /** "שינוי אחד" / "3 שינויים" */
  count: string;
  confirmLabel: string;
  details: Detail[];
  /** CR-020 S2C: the camera names of a multi-camera change, listed (scrolling) under "פרטים" instead of the field list. */
  names?: string[];
  /** CR-020 S2C: a second, text button before "ביטול" (the SVC dialog's "החל גם על מצלמות נוספות"); the dialog then also fires `extra`. */
  extraLabel?: string;
  /** Re-review R1: the field list is shown open (one line per field: current value → value to be written), not under "פרטים". */
  expanded?: boolean;
  /** Re-review R1: a plain warning line above the list (unconfirmed values may belong to another administrator). */
  warning?: string;
  /** Re-review R1: the focus starts on "ביטול", not on the confirming button. */
  focusCancel?: boolean;
}

export const countLabel = (n: number): string => (n === 1 ? tr('שינוי אחד') : tr('{n} שינויים', { n }));

/** The value the stream holds for a field, in the same shape the request uses. */
function currentValue(s: StreamEncoding, f: EncodingField): unknown {
  if (f === 'fps') return s.fps_full ? 'full' : s.fps;
  return s[f as keyof StreamEncoding];
}

/** The ONE confirmation of every change (owner Q3 = A): the count, two buttons, the field-by-field list collapsed under "פרטים". */
export function confirmModel(camera: string, s: StreamEncoding, changes: EncodingChanges): ConfirmModel {
  const fields = (Object.keys(changes) as EncodingField[]).filter((f) => changes[f] !== undefined);
  const only = fields.length === 1 ? fields[0] : null;
  const lead = tr('{camera} · {role}. השידור ייקטע לכמה שניות.', { camera, role: ROLE_HE[s.role] });
  const details = fields.map((f) => ({ field: f, label: FIELD_HE[f], from: valueLabel(f, currentValue(s, f)), to: valueLabel(f, changes[f]) }));
  if (only === 'svc') {
    const on = changes.svc === true;
    return { heading: on ? tr('להפעיל SVC?') : tr('לכבות SVC?'), lead, count: countLabel(1), confirmLabel: on ? tr('הפעל') : tr('כבה'), details };
  }
  return { heading: tr('לשמור את השינויים?'), lead, count: countLabel(fields.length), confirmLabel: tr('שמור'), details };
}

// ------------------------------------------------------------------------------------------------ errors

export interface ErrorShape {
  status: number;
  code: string;
  user_message?: string;
  details?: Record<string, unknown>;
}

export interface ErrorLine {
  text: string;
  /** The row / the camera must be read again (stale, diverged, an unknown outcome). A read, never a repeat of the write. */
  reload: boolean;
}

/** An unknown outcome: the request was sent and the answer was lost. The write is NEVER repeated by the screen. */
export const isUnknownOutcome = (e: ErrorShape): boolean => e.code === 'source_unavailable' && e.details?.outcome === 'unknown';

const LINE: Record<string, string> = {
  stale: tr('הערכים השתנו ב־NVR. נטען מחדש.'),
  write_in_progress: tr('שינוי אחר של הזרם הזה מתבצע. נסו שוב בעוד רגע.'),
  batch_in_progress: tr('מתבצע שינוי מרובה'),
  nvr_busy: tr('ה־NVR עסוק. נסו שוב בעוד רגע.'),
  nvr_no_effect: tr('ה־NVR אישר את השינוי אבל לא שינה את ההגדרה.'),
  nvr_diverged: tr('ה־NVR שינה רק חלק מההגדרות. נטען מחדש.'),
  nvr_not_supported: tr('ה־NVR אינו תומך בשינוי הזה.'),
  nvr_rejected: tr('ה־NVR דחה את השינוי.'),
  capabilities_unreadable: tr('יכולות הזרם אינן ידועות, ולכן השינוי בוטל.'),
  confirm_required: tr('נדרש אישור.'),
  value_not_allowed: tr('הערך אינו נתמך במצלמה.'),
  field_locked: tr('השדה נעול כרגע.'),
  field_not_supported: tr('השדה אינו נתמך בזרם הזה.'),
  not_rollbackable: tr('אי אפשר לבטל את השינוי הזה.'),
  forbidden: tr('אין הרשאה לפעולה הזו.'),
  source_unavailable: tr('ה־NVR אינו זמין.'),
  source_forbidden: tr('ל־NVR אין הרשאה לשינוי הזה.'),
};

/** The first field an error names, read through the one field reader (ADR-019, ADR019-FAMILY3-2510: the canonical
 * `details.fields`, the legacy `details.field` second). */
function fieldOf(e: ErrorShape): string | undefined {
  return fieldsOf(new ApiError(e.status, { code: e.code, user_message: e.user_message ?? '', retryable: false, correlation_id: '', details: e.details ?? {} }))[0];
}

/** The one muted line under a row / in the editor for a failed write or undo. */
export function errorLine(e: ErrorShape): ErrorLine {
  if (isUnknownOutcome(e)) return { text: tr('הסטטוס נבדק'), reload: true };
  const reload = e.code === 'stale' || e.code === 'nvr_diverged' || e.code === 'nvr_partially_restored';
  // a value kept through a codec change that the new codec lacks: the server's own line names the field and the codec
  if (e.code === 'value_not_allowed' && typeof e.details?.codec === 'string' && e.user_message) return { text: e.user_message, reload };
  const field = e.code === 'value_not_allowed' ? fieldOf(e) : undefined;
  if (field && field in FIELD_HE) return { text: `${FIELD_HE[field as EncodingField]}: ${LINE.value_not_allowed}`, reload };
  const text = LINE[e.code] ?? (e.user_message || tr('השינוי לא נשמר.'));
  return { text, reload };
}

// ------------------------------------------------------------------------------------------------ the editor's draft

/** The editor's form values as strings / booleans (an empty string = nothing chosen). */
export interface Draft {
  codec: string;
  profile: string;
  resolution: string;
  fps: string;
  bitrate_mode: string;
  bitrate_kbps: string;
  quality: string;
  gop: string;
  svc: boolean | null;
  smart_codec: boolean | null;
}

const str = (v: unknown): string => (v === null || v === undefined ? '' : String(v));

export function draftOf(s: StreamEncoding): Draft {
  return {
    codec: str(s.codec), profile: str(s.profile), resolution: str(s.resolution), fps: s.fps_full ? 'full' : str(s.fps), bitrate_mode: str(s.bitrate_mode),
    bitrate_kbps: str(s.bitrate_kbps), quality: str(s.quality), gop: str(s.gop), svc: s.svc, smart_codec: s.smart_codec,
  };
}

const num = (v: string): number | null => (/^\d{1,7}$/.test(v.trim()) ? Number(v) : null);

/** PROVISION-H265-PROFILES-2640: whether smart codec ("+": H.265+) exists under `codec` - per codec when the device names it so
 * (`smart_codec_by_codec`, Provision-ISR's `h265plus` / `h264plus`), else `smart_codec` for every codec. The server's `smart_offered`. */
export function smartOffered(o: StreamOptions, codec: string): boolean {
  if (!o.smart_codec) return false;
  const by = o.smart_codec_by_codec;
  return by && codec in by ? !!by[codec] : true;
}

/** Which fields the editor shows for this stream and these options (unsupported fields are not shown at all). */
export function shownFields(s: StreamEncoding, o: StreamOptions, d: Draft): EncodingField[] {
  const codec = d.codec || s.codec || '';
  const has = (f: EncodingField) => s.fields[f]?.supported !== false;
  const out: EncodingField[] = [];
  if (has('codec') && o.codec.length) out.push('codec');
  if (has('profile') && (o.profile[codec] ?? []).length) out.push('profile');
  if (has('resolution') && (o.resolution[codec] ?? []).length) out.push('resolution');
  if (has('fps') && (o.fps.length || o.fps_full)) out.push('fps');
  if (has('bitrate_mode') && o.bitrate_mode.length) out.push('bitrate_mode');
  if (has('bitrate_kbps') && o.bitrate_kbps) out.push('bitrate_kbps');
  if (has('quality') && o.quality.length) out.push('quality');
  if (has('gop') && o.gop) out.push('gop');
  if (has('svc') && o.svc && s.svc !== null) out.push('svc');
  // shown under a codec that has a "+" variant, and while the stream is on "+" now (so switching to a codec without one shows it going off)
  if (has('smart_codec') && o.smart_codec && s.smart_codec !== null && (smartOffered(o, codec) || s.smart_codec === true)) out.push('smart_codec');
  return out;
}

/** The field that locks `f` right now (its draft value switches `f` off), or null. Combines the device's `locks` and the server's per-field facts. */
export function lockedBy(f: EncodingField, s: StreamEncoding, o: StreamOptions, d: Draft): EncodingField | null {
  if (s.fields[f]?.editable === false) return s.fields[f]?.locked_by ?? f;
  for (const [src, targets] of Object.entries(o.locks) as [EncodingField, EncodingField[]][]) {
    if (targets?.includes(f) && f !== src && (d as unknown as Record<string, unknown>)[src] === true) return src;
  }
  if (f === 'quality' && d.bitrate_mode !== 'VBR') return 'bitrate_mode'; // quality exists only under a variable bit rate
  return null;
}

/** A form value the device would refuse: outside the list / range of the options, or empty where the codec change left it unset. */
export function invalidFields(s: StreamEncoding, o: StreamOptions, d: Draft): EncodingField[] {
  const bad: EncodingField[] = [];
  const codec = d.codec || s.codec || '';
  const was = draftOf(s);
  for (const f of shownFields(s, o, d)) {
    if (lockedBy(f, s, o, d)) continue;
    // a value the person did not touch (and the codec is the same) is what the device already holds: never "invalid", even when it is unset
    if (d.codec === was.codec && f in was && d[f as keyof Draft] === was[f as keyof Draft]) continue;
    // PROVISION-H265-PROFILES-2640: the bitrate / GOP the stream holds now stays the device's own value through a codec change, even outside
    // the published range (4096 kbps under 3072): it is not sent, the server accepts it as it is
    if ((f === 'bitrate_kbps' || f === 'gop') && d[f] === was[f] && d.bitrate_mode === was.bitrate_mode) continue;
    switch (f) {
      case 'codec':
        if (!o.codec.includes(d.codec)) bad.push(f);
        break;
      case 'profile':
        if (!(o.profile[codec] ?? []).includes(d.profile)) bad.push(f);
        break;
      case 'resolution':
        if (!(o.resolution[codec] ?? []).includes(d.resolution)) bad.push(f);
        break;
      case 'fps':
        if (d.fps === 'full' ? !o.fps_full : !o.fps.includes(Number(d.fps))) bad.push(f);
        break;
      case 'bitrate_mode':
        if (!o.bitrate_mode.includes(d.bitrate_mode as BitrateMode)) bad.push(f);
        break;
      case 'bitrate_kbps': {
        const n = num(d.bitrate_kbps);
        if (n === null || n < o.bitrate_kbps.min || n > o.bitrate_kbps.max) bad.push(f);
        break;
      }
      case 'quality':
        if (!o.quality.includes(Number(d.quality))) bad.push(f);
        break;
      case 'gop': {
        const n = num(d.gop);
        if (n === null || n < o.gop.min || n > o.gop.max) bad.push(f);
        break;
      }
      case 'smart_codec':
        if (d.smart_codec === true && !smartOffered(o, codec)) bad.push(f);
        break;
      default:
        break;
    }
  }
  return bad;
}

/** Only what differs from the stream (and is editable): the body of `changes`. */
export function diffDraft(s: StreamEncoding, o: StreamOptions, d: Draft): EncodingChanges {
  const out: EncodingChanges = {};
  const was = draftOf(s);
  for (const f of shownFields(s, o, d)) {
    if (lockedBy(f, s, o, d)) continue;
    switch (f) {
      case 'codec':
      case 'profile':
      case 'resolution':
      case 'bitrate_mode':
        if (d[f] && d[f] !== was[f]) (out as Record<string, unknown>)[f] = d[f];
        break;
      case 'fps':
        if (d.fps && d.fps !== was.fps) out.fps = d.fps === 'full' ? 'full' : Number(d.fps);
        break;
      case 'bitrate_kbps':
      case 'quality':
      case 'gop': {
        const n = num(d[f]);
        if (n !== null && d[f] !== was[f]) out[f] = n;
        break;
      }
      case 'svc':
      case 'smart_codec':
        if (d[f] !== null && d[f] !== was[f]) out[f] = d[f] as boolean;
        break;
      default:
        break;
    }
  }
  return out;
}

/** After the options of a new codec arrived: a profile / resolution the new codec does not offer is cleared (never picked silently); the user chooses.
 * Smart codec ON under a codec without a "+" variant (H.265+ -> H.264 on a camera that has no H.264+) goes off, shown in the form. */
export function reconcile(d: Draft, o: StreamOptions): Draft {
  const codec = d.codec;
  const next = { ...d };
  if (!(o.profile[codec] ?? []).includes(next.profile)) next.profile = '';
  if (!(o.resolution[codec] ?? []).includes(next.resolution)) next.resolution = '';
  if (next.smart_codec === true && !smartOffered(o, codec)) next.smart_codec = false;
  return next;
}

// ------------------------------------------------------------------------------------------------ the change log (last 5)

/** A change row's raw `fields` object (the contract's object, or the legacy JSON string); null for anything else. */
function rawFields(c: StreamChange): Record<string, unknown> | null {
  let raw: unknown = c.fields;
  if (raw === undefined || raw === null) {
    try {
      raw = c.fields_json ? JSON.parse(c.fields_json) : null;
    } catch {
      raw = null;
    }
  }
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : null;
}

/** PROVISION-H265-PROFILES-2640 (safety review): an entry recorded as an object - `unconfirmed` (changed during a write whose outcome was
 * unclear, not confirmed as ours: only "החזרת הערכים הנותרים" writes it back) or `not_restored` (an undo could not write it back). */
type ChangeMark = 'unconfirmed' | 'not_restored';

const markOf = (v: Record<string, unknown>): ChangeMark | undefined => (v.unconfirmed === true ? 'unconfirmed' : v.not_restored === true ? 'not_restored' : undefined);

/** `{field: [from, to]}` of a change row: the contract's `fields` object, or the legacy JSON string. Anything else: empty. */
export function changeFields(c: StreamChange): { field: string; from: string; to: string; mark?: ChangeMark }[] {
  const raw = rawFields(c);
  if (!raw) return [];
  const out: { field: string; from: string; to: string; mark?: ChangeMark }[] = [];
  for (const [field, v] of Object.entries(raw)) {
    if (Array.isArray(v) && v.length === 2) out.push({ field, from: valueLabel(field, v[0]), to: valueLabel(field, v[1]) });
    else if (v && typeof v === 'object' && 'to' in v) {
      const o = v as Record<string, unknown>;
      const mark = markOf(o);
      out.push({ field, from: valueLabel(field, o.from), to: valueLabel(field, o.to), ...(mark ? { mark } : {}) });
    }
  }
  return out;
}

/** A change whose undo left recorded values behind (codec back, a bitrate still missing). Re-review R9: the server derives it on read
 * (`partially_restored`); an older server only sent the stored mark `error = partially_restored`. */
export const partiallyRestored = (c: StreamChange): boolean =>
  typeof c.partially_restored === 'boolean' ? c.partially_restored : c.error === 'partially_restored' && (c.status === 'applied' || c.status === 'diverged');

/** The recorded before-values of a change: `[from, to]` entries (ours) and unconfirmed entries, {field: [before, unconfirmed]}. */
function recordedBefore(c: StreamChange): Map<string, { before: unknown; unconfirmed: boolean }> {
  const out = new Map<string, { before: unknown; unconfirmed: boolean }>();
  for (const [field, v] of Object.entries(rawFields(c) ?? {})) {
    if (Array.isArray(v) && v.length === 2) out.set(field, { before: v[0], unconfirmed: false });
    else if (v && typeof v === 'object' && (v as Record<string, unknown>).unconfirmed === true) out.set(field, { before: (v as Record<string, unknown>).from, unconfirmed: true });
  }
  return out;
}

/** What "החזרת הערכים הנותרים" would write: every recorded before-value the stream does not show now and that can be written back - the
 * server's rule (nvr_settings._restorable): never None, never B-frames, never a field the stream does not carry (except the CBR bitrate).
 * Shown in the one confirmation and sent with it (re-review R1): the server compares it with its own set and refuses any difference. */
export function remainingChanges(c: StreamChange, s: StreamEncoding): EncodingChanges {
  const recorded = recordedBefore(c);
  const cbr = recorded.get('bitrate_mode')?.before === 'CBR';
  const out: Record<string, unknown> = {};
  for (const [field, { before }] of recorded) {
    if (before === undefined || before === null || field === 'b_frames' || !(field in FIELD_HE)) continue;
    if (s.fields?.[field as EncodingField]?.supported === false && !(field === 'bitrate_kbps' && cbr)) continue;
    if (String(currentValue(s, field as EncodingField)) !== String(before)) out[field] = before;
  }
  return out as EncodingChanges;
}

/** Re-review R1: the confirmation of "החזרת הערכים הנותרים" - the list open (current value → value to be written), unconfirmed values
 * marked with a plain warning that they may be another administrator's, the focus on "ביטול". */
export function remainingModel(camera: string, s: StreamEncoding, c: StreamChange): ConfirmModel {
  const changes = remainingChanges(c, s);
  const recorded = recordedBefore(c);
  const base = confirmModel(camera, s, changes);
  const details = base.details.map((d) => (recorded.get(d.field)?.unconfirmed ? { ...d, mark: 'unconfirmed' as const } : d));
  const doubtful = details.some((d) => d.mark === 'unconfirmed');
  return {
    ...base, heading: tr('להחזיר את הערכים הנותרים?'), confirmLabel: tr('החזר'), details, expanded: true, focusCancel: true,
    warning: doubtful
      ? tr('הערכים המסומנים השתנו בזמן כתיבה שתוצאתה לא ברורה, וייתכן שמנהל אחר הגדיר אותם. החזירו רק אם הם אינם של מישהו אחר; אחרת בחרו "השארה כפי שהוא".')
      : undefined,
  };
}

/** Re-review R2: the confirmation of "השארה כפי שהוא" - the values that stay (current value) and what they were before; nothing is written. */
export function leaveModel(camera: string, s: StreamEncoding, c: StreamChange): ConfirmModel {
  const base = remainingModel(camera, s, c);
  return {
    ...base, heading: tr('להשאיר את הזרם כפי שהוא?'), confirmLabel: tr('השאר'),
    lead: tr('{camera} · {role}. השינוי ייסגר בלי לכתוב דבר ל־NVR; הערכים הנוכחיים נשארים.', { camera, role: ROLE_HE[s.role] }),
    warning: undefined,
  };
}

/** Re-review R1: the binding a confirmed "החזרת הערכים הנותרים" sends - the stream's etag and exactly the values the dialog listed. */
export const restoreBinding = (s: StreamEncoding, c: StreamChange): { if_match: string; fields: EncodingChanges } | null =>
  s.etag ? { if_match: s.etag, fields: remainingChanges(c, s) } : null;

export const fieldName = (f: string): string => FIELD_HE[f as EncodingField] ?? f;

/** Re-review R4: the field names of an undo's `not_restored` answer, or of the not-restored marks of an undo row (batch items). */
export const notRestoredNames = (m: Record<string, unknown> | null | undefined): string[] => Object.keys(m ?? {}).map(fieldName);

/** Re-review R4: the toast of an undo that left values behind (201 with `not_restored`). */
export const partialUndoToast = (names: string[]): string => tr('השינוי בוטל חלקית - {fields} לא הוחזרו', { fields: names.join(', ') });

export const STATUS_HE: Record<string, string> = {
  pending: tr('בתהליך'), applied: tr('נשמר'), unchanged: tr('ללא שינוי'), no_effect: tr('לא נקלט'), refused: tr('נדחה'), failed: tr('נכשל'), diverged: tr('נשמר חלקית'), rolled_back: tr('בוטל'),
  unknown: tr('לא ידוע · לבדוק במקום'), // FIX-VD4-2572: a change whose answer was lost was shown as the raw code "unknown"
  closed_partial: tr('בוטל חלקית · הושאר כפי שהוא'), // re-review R2
};

/** The newest `limit` stream-encoding changes of one stream, newest first. Rows without XML, by contract. */
export function lastChanges(rows: StreamChange[], streamRef: string, limit = 5): StreamChange[] {
  return rows
    .filter((c) => c.kind === 'stream_encoding' && c.stream_ref === streamRef)
    .sort((a, b) => (a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : 0))
    .slice(0, limit);
}

/** The undo goes only on the newest change of the stream, and only when it was applied or diverged (the server allows both; an undo is itself such a change: pressing it again re-applies). */
export function undoable(list: StreamChange[]): StreamChange | null {
  const newest = list[0];
  return newest && (newest.status === 'applied' || newest.status === 'diverged') ? newest : null;
}

