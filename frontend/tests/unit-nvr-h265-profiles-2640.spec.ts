import { test, expect } from '@playwright/test';
import {
  STATUS_HE, changeFields, draftOf, diffDraft, errorLine, invalidFields, leaveModel, notRestoredNames, partialUndoToast, partiallyRestored, reconcile, remainingChanges,
  remainingModel, restoreBinding, shownFields, smartOffered,
} from '../src/screens/nvr-cameras-edit';
import { batchView, doneToast, isPartialItem, itemLine, tally, toneOf } from '../src/screens/nvr-batch-logic';
import type { Batch, BatchItem } from '../src/api/nvr-batch';
import { CODEC_TARGETS, choicesFor, codecTargets, encodingStreams, warnNotes, type CodecTarget } from '../src/screens/nvr-encoding-logic';
import type { PlanItem } from '../src/api/nvr-batch';
import type { CameraDetail, NvrCamera, StreamChange, StreamEncoding, StreamOptions } from '../src/api/nvr-settings';

// PROVISION-H265-PROFILES-2640: H.264, H.265 and H.265+ offered equally by the camera editor and the bulk encoding editor. The options are the
// shape the server now sends for the site's Provision-ISR cameras (2026-12-12 capture): the profile list under BOTH codecs, smart codec per
// codec (`smart_codec_by_codec`), and a main stream holding 4096 kbps under a published maximum of 3072. Node only.

function nstream(ref: string, role: StreamEncoding['role'], v: Partial<StreamEncoding> = {}): StreamEncoding {
  return {
    stream_ref: ref, role, enabled: true, codec: 'H.264', codec_raw: 'h264', codec_plus: false, profile: 'baseline', resolution: '2560x1440', fps: 25, fps_full: false,
    bitrate_mode: 'VBR', bitrate_kbps: 4096, quality: 4, gop: 50, svc: null, smart_codec: false, b_frames: null, webrtc: 'unknown', webrtc_reason: 'b_frames_unknown',
    fields: { svc: { supported: false, editable: false }, b_frames: { supported: false, editable: false } },
    writable: true, not_writable_reason: null, etag: `${ref}e1`, ...v,
  };
}

const LEVELS = ['baseline', 'main', 'high'];
const NOPTS: StreamOptions = {
  codec: ['H.264', 'H.265'], profile: { 'H.264': LEVELS, 'H.265': LEVELS },
  resolution: { 'H.264': ['2560x1440', '2304x1296', '1920x1080', '1280x720'], 'H.265': ['2560x1440', '2304x1296', '1920x1080', '1280x720'] },
  fps: Array.from({ length: 25 }, (_, i) => i + 1), fps_full: false, bitrate_mode: ['CBR', 'VBR'], bitrate_kbps: { min: 32, max: 3072 }, quality: [1, 2, 3, 4, 5],
  gop: { min: 1, max: 400 }, svc: false, smart_codec: true, smart_codec_by_codec: { 'H.264': true, 'H.265': true }, b_frames: false, locks: {}, source: 'stream_caps',
};
/** A camera whose only "+" token is h265plus. */
const PLUS265: StreamOptions = { ...NOPTS, smart_codec_by_codec: { 'H.264': false, 'H.265': true } };

test.describe('the camera editor', () => {
  const main = nstream('101', 'main');

  test('H.264 -> H.265 keeps the profile (it exists under H.265 now) and the held 4096 kbps is neither invalid nor sent', () => {
    const d = reconcile({ ...draftOf(main), codec: 'H.265' }, NOPTS);
    expect(d.profile).toBe('baseline');
    expect(invalidFields(main, NOPTS, d)).toEqual([]);
    expect(diffDraft(main, NOPTS, d)).toEqual({ codec: 'H.265' });
  });

  test('a NEW bitrate outside the published range is still invalid, and so is the held one when the codec AND the bitrate mode change', () => {
    expect(invalidFields(main, NOPTS, { ...draftOf(main), codec: 'H.265', bitrate_kbps: '4000' })).toEqual(['bitrate_kbps']);
    expect(invalidFields(main, NOPTS, { ...draftOf(main), codec: 'H.265', bitrate_mode: 'CBR' })).toContain('bitrate_kbps');
  });

  test('H.265+ is H.265 with smart codec on', () => {
    expect(diffDraft(main, NOPTS, { ...draftOf(main), codec: 'H.265', smart_codec: true })).toEqual({ codec: 'H.265', smart_codec: true });
  });

  test('smart codec is per codec: no H.264+ on a camera with h265plus only', () => {
    expect(smartOffered(PLUS265, 'H.265')).toBe(true);
    expect(smartOffered(PLUS265, 'H.264')).toBe(false);
    expect(smartOffered({ ...NOPTS, smart_codec_by_codec: undefined }, 'H.264')).toBe(true); // Hikvision: one SmartCodec block
    expect(smartOffered({ ...NOPTS, smart_codec: false }, 'H.265')).toBe(false);
    expect(shownFields(main, PLUS265, draftOf(main))).not.toContain('smart_codec'); // H.264 stream, no H.264+
    expect(shownFields(main, PLUS265, { ...draftOf(main), codec: 'H.265' })).toContain('smart_codec');
    // on H.265+ now, H.264 chosen with smart codec still on (before the new codec's options arrived): refused in the form
    const plus = nstream('101', 'main', { codec: 'H.265', codec_raw: 'h265plus', codec_plus: true, smart_codec: true });
    expect(invalidFields(plus, PLUS265, { ...draftOf(plus), codec: 'H.264' })).toEqual(['smart_codec']);
  });

  test('H.265+ -> H.264 without an H.264+ variant turns smart codec off in the form and sends it', () => {
    const plus = nstream('101', 'main', { codec: 'H.265', codec_raw: 'h265plus', codec_plus: true, smart_codec: true });
    const d = reconcile({ ...draftOf(plus), codec: 'H.264' }, PLUS265);
    expect(d.smart_codec).toBe(false);
    expect(shownFields(plus, PLUS265, d)).toContain('smart_codec');
    expect(invalidFields(plus, PLUS265, d)).toEqual([]);
    expect(diffDraft(plus, PLUS265, d)).toEqual({ codec: 'H.264', smart_codec: false });
  });
});

test.describe('the bulk encoding editor', () => {
  const cam = (ch: number, o: StreamOptions): [NvrCamera, CameraDetail] => {
    const c: NvrCamera = {
      camera_id: `n${ch}`, recorder_id: 'nvr-1', source_ref: String(ch), channel: ch, name: `Cam ${ch}`, online: true, enabled_in_arx: true, error: null,
      streams: [nstream(`${ch}01`, 'main'), nstream(`${ch}02`, 'sub', { resolution: '704x576', bitrate_mode: 'CBR', bitrate_kbps: 512, quality: null })],
    };
    return [c, { camera: c, options: Object.fromEntries(c.streams.map((s) => [s.stream_ref, o])), can_write: true, stale: false }];
  };

  test('the codec targets H.264, H.265 and H.265+ are offered equally, each as exact settings', () => {
    const [c1, d1] = cam(1, NOPTS);
    const details = new Map<string, CameraDetail | 'error'>([[c1.camera_id as string, d1]]);
    const rows = encodingStreams([c1], details, false);
    const all: CodecTarget[] = ['H.264', 'H.265', 'H.265+'];
    expect(codecTargets(rows, details)).toEqual(all);
    expect(Object.keys(CODEC_TARGETS)).toEqual(all);
    expect(CODEC_TARGETS['H.265+']).toEqual({ codec: 'H.265', smart_codec: true });
    expect(CODEC_TARGETS['H.265']).toEqual({ codec: 'H.265', smart_codec: false });
    expect(CODEC_TARGETS['H.264']).toEqual({ codec: 'H.264', smart_codec: false });
    const noPlus = cam(2, { ...NOPTS, smart_codec: false, smart_codec_by_codec: { 'H.264': false, 'H.265': false } });
    const dn = new Map<string, CameraDetail | 'error'>([[noPlus[0].camera_id as string, noPlus[1]]]);
    expect(codecTargets(encodingStreams([noPlus[0]], dn, false), dn)).toEqual(['H.264', 'H.265']);
  });

  test('the smart codec field follows the target codec', () => {
    const [c1, d1] = cam(1, PLUS265);
    const details = new Map<string, CameraDetail | 'error'>([[c1.camera_id as string, d1]]);
    const rows = encodingStreams([c1], details, false);
    expect(choicesFor(rows, details, 'H.265').smart).toBe(true);
    expect(choicesFor(rows, details, 'H.264').smart).toBe(false);
    expect(choicesFor(rows, details, '').smart).toBe(false); // the streams are on H.264 now
  });

  test('the preview names a held value outside the published range (the NVR may move it; the undo writes it back)', () => {
    const it = {
      index: 0, camera_id: 'n1', stream_ref: '101', role: 'main', if_match: 'e', status: 'change', changes: { codec: 'H.265' }, fields: { codec: ['H.264', 'H.265'] },
      notes: [{ kind: 'warn', field: 'bitrate_kbps', reason: 'out_of_range', message: 'הערך הנוכחי מחוץ לטווח', requested: 4096, value: { min: 32, max: 3072 } }],
      reason: null, message: null,
    } as unknown as PlanItem;
    expect(warnNotes(it)).toEqual([{ label: 'קצב', value: '4096 kbps', why: 'הערך הנוכחי מחוץ לטווח' }]);
  });
});

// Safety review 2026-12-13: a change whose undo left recorded values behind (an unknown outcome's unconfirmed bitrate, a refused completing
// write) is marked by the server; the change log shows the marks and offers "החזרת הערכים הנותרים" with its own confirmation.
test.describe('the change log after a partial undo', () => {
  const change = (v: Partial<StreamChange> = {}): StreamChange => ({
    id: 'c1', status: 'diverged', kind: 'stream_encoding', created_at: '2026-12-13T01:00:00Z', camera_id: 'n1', stream_ref: '101', error: 'partially_restored',
    fields: { codec: ['H.264', 'H.265'], bitrate_kbps: { from: 4096, to: 3072, unconfirmed: true } }, ...v,
  });

  test('unconfirmed and not restored values are listed with their mark', () => {
    expect(changeFields(change())).toEqual([
      { field: 'codec', from: 'H.264', to: 'H.265' },
      { field: 'bitrate_kbps', from: '4096 kbps', to: '3072 kbps', mark: 'unconfirmed' },
    ]);
    expect(changeFields(change({ fields: { quality: { from: 3, to: null, not_restored: true } } }))[0].mark).toBe('not_restored');
  });

  test('only a partially restored change offers the remaining values, and they are what the stream does not show', () => {
    expect(partiallyRestored(change())).toBe(true);
    expect(partiallyRestored(change({ error: 'diverged' }))).toBe(false);
    expect(partiallyRestored(change({ status: 'rolled_back' }))).toBe(false);
    const now = nstream('101', 'main', { codec: 'H.264', bitrate_kbps: 3072 });
    expect(remainingChanges(change(), now)).toEqual({ bitrate_kbps: 4096 });
    expect(remainingChanges(change({ fields: { quality: { from: null, to: 3, unconfirmed: true }, b_frames: [false, true] } }), now)).toEqual({});
  });

  test('a partial undo reloads the camera, like a diverged write', () => {
    expect(errorLine({ status: 409, code: 'nvr_partially_restored', user_message: 'השינוי בוטל חלקית', details: {} })).toEqual({ text: 'השינוי בוטל חלקית', reload: true });
  });
});

// Re-review 2026-12-13 (R1, R2, R4, R5, R6, R9): the restore dialog shows the values open and is bound to them, "השארה כפי שהוא" closes the
// change without a write, an undo that left values behind says so, and a batch shows partially restored items as such.
test.describe('the re-review of the partial undo', () => {
  const change = (v: Partial<StreamChange> = {}): StreamChange => ({
    id: 'c1', status: 'diverged', kind: 'stream_encoding', created_at: '2026-12-13T01:00:00Z', camera_id: 'n1', stream_ref: '101', error: 'partially_restored',
    fields: { codec: ['H.264', 'H.265'], bitrate_kbps: { from: 4096, to: 3072, unconfirmed: true } }, ...v,
  });
  const now = nstream('101', 'main', { codec: 'H.264', bitrate_kbps: 3072, etag: 'e-now' });

  test('R9: the derived flag of the server decides; the stored mark only counts for an older server', () => {
    expect(partiallyRestored(change({ partially_restored: false }))).toBe(false); // an undo of the undo / a newer change ended it
    expect(partiallyRestored(change({ partially_restored: true, error: null }))).toBe(true);
    expect(partiallyRestored(change())).toBe(true);
    expect(STATUS_HE.closed_partial).toBe('בוטל חלקית · הושאר כפי שהוא');
  });

  test('R1: the remaining values follow the server rule (no field the stream lacks, except the CBR bitrate)', () => {
    const lacks = nstream('101', 'main', { codec: 'H.264', gop: 30, fields: { gop: { supported: false, editable: false } } });
    expect(remainingChanges(change({ fields: { codec: ['H.264', 'H.265'], gop: [50, 30] } }), lacks)).toEqual({});
    const cbr = nstream('102', 'sub', { bitrate_mode: 'VBR', bitrate_kbps: null, fields: { bitrate_kbps: { supported: false, editable: false } } });
    expect(remainingChanges(change({ fields: { bitrate_mode: ['CBR', 'VBR'], bitrate_kbps: [512, null] } }), cbr)).toEqual({ bitrate_mode: 'CBR', bitrate_kbps: 512 });
  });

  test('R1: the dialog lists each value open (current → to be written), marks the unconfirmed one, warns, and starts on Cancel', () => {
    const m = remainingModel('Gate', now, change());
    expect(m.heading).toBe('להחזיר את הערכים הנותרים?');
    expect([m.expanded, m.focusCancel]).toEqual([true, true]);
    expect(m.details).toEqual([{ field: 'bitrate_kbps', label: 'קצב', from: '3072 kbps', to: '4096 kbps', mark: 'unconfirmed' }]);
    expect(m.warning).toContain('וייתכן שמנהל אחר הגדיר אותם');
    expect(m.warning).toContain('השארה כפי שהוא');
    expect(remainingModel('Gate', nstream('101', 'main', { bitrate_kbps: 3072 }), change({ fields: { bitrate_kbps: [4096, 3072] } })).warning).toBeUndefined();
    expect(restoreBinding(now, change())).toEqual({ if_match: 'e-now', fields: { bitrate_kbps: 4096 } });
    expect(restoreBinding({ ...now, etag: null }, change())).toBeNull();
  });

  test('R2: "השארה כפי שהוא" has its own confirmation that writes nothing', () => {
    const m = leaveModel('Gate', now, change());
    expect([m.heading, m.confirmLabel, m.expanded, m.focusCancel, m.warning]).toEqual(['להשאיר את הזרם כפי שהוא?', 'השאר', true, true, undefined]);
    expect(m.lead).toContain('בלי לכתוב דבר');
    expect(m.details.map((d) => d.field)).toEqual(['bitrate_kbps']);
  });

  test('R4: an undo that left values behind gets its own toast', () => {
    expect(notRestoredNames({ quality: [null, 3], b_frames: [true, false] })).toEqual(['איכות', 'B-frames']);
    expect(notRestoredNames(undefined)).toEqual([]);
    expect(partialUndoToast(['איכות'])).toBe('השינוי בוטל חלקית - איכות לא הוחזרו');
  });

  const item = (v: Partial<BatchItem>): BatchItem => ({ index: 0, camera_id: 'n1', stream_ref: '101', status: 'applied', ...v });

  test('R6: a batch shows a partially restored item as such, never as saved or put back', () => {
    const part = item({ index: 0, stream_ref: '201', status: 'diverged', error_code: 'partially_restored', skipped: true });
    const back = item({ index: 1, stream_ref: '101', status: 'applied' });
    const rb: Batch = { batch_id: 'b2', kind: 'rollback', state: 'completed', items: [part, back], total: 2, skipped: 1, partially_restored: 1, mode: 'encoding' };
    expect([isPartialItem(part), toneOf(part), itemLine(part, 'rollback')]).toEqual([true, 'part', 'בוטל חלקית']);
    const t = tally(rb);
    expect([t.restored, t.partial]).toEqual([1, 1]);
    expect(batchView(rb, () => 'x').tone).toBe('warn');
    expect(batchView(rb, () => 'x').sub).toContain('בוטל חלקית בזרם אחד');
    expect(doneToast(rb).message).toBe('בוטל בזרם אחד · בוטל חלקית בזרם אחד · דולג בזרם אחד');
    // the source batch: the item whose undo was partial reads "בוטל חלקית", not "נשמר"
    const src = item({ status: 'applied', error_code: 'partially_restored' });
    expect([toneOf(src), itemLine(src, 'write')]).toEqual(['part', 'בוטל חלקית']);
    expect(itemLine(item({ status: 'closed_partial' }), 'write')).toBe('בוטל חלקית · הושאר כפי שהוא');
    expect(toneOf(item({ status: 'closed_partial' }))).toBe('ok');
  });

  test('R4: an undo-all item that could not put a value back says so', () => {
    const it = item({ status: 'applied', fields: { codec: ['H.265', 'H.264'], quality: { from: null, to: 3, not_restored: true } } });
    expect(itemLine(it, 'rollback')).toBe('השינוי בוטל חלקית - איכות לא הוחזרו');
    expect(itemLine(item({ status: 'applied', fields: { codec: ['H.265', 'H.264'] } }), 'rollback')).toBe('הוחזר');
  });
});
