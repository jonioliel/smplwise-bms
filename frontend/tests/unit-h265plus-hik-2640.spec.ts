import { test, expect } from '@playwright/test';
import { diffDraft, draftOf, errorLine, invalidFields, lockedBy, reconcile, shownFields, smartOffered } from '../src/screens/nvr-cameras-edit';
import { choicesFor, codecTargets, encodingStreams } from '../src/screens/nvr-encoding-logic';
import type { CameraDetail, NvrCamera, StreamEncoding, StreamOptions } from '../src/api/nvr-settings';

// H265PLUS-HIK-2640: H.264+ / H.265+ on cameras behind a Hikvision recorder whose capability document names no smart codec. The server now
// offers smart codec from the stream's own document - under the codec the stream runs NOW only (`smart_codec_by_codec`) - and the screens
// show it from the same `options` members as before: no new screen logic. The options below are the lab recorder's answer (2026-12-13,
// DS-7616NXI-K2(D)) as the server now completes it. Node only.

function hstream(ref: string, role: StreamEncoding['role'], v: Partial<StreamEncoding> = {}): StreamEncoding {
  return {
    stream_ref: ref, role, enabled: true, codec: 'H.264', codec_raw: 'H.264', codec_plus: false, profile: null, resolution: '2560x1440', fps: null, fps_full: true,
    bitrate_mode: 'VBR', bitrate_kbps: 3072, quality: 60, gop: 50, svc: false, smart_codec: false, b_frames: null, webrtc: 'ok', webrtc_reason: 'h264',
    fields: { profile: { supported: false, editable: false }, b_frames: { supported: false, editable: false } },
    writable: true, not_writable_reason: null, etag: `${ref}e1`, ...v,
  };
}

/** The lab options for a camera main stream on H.264, with smart codec offered from its stream document (H.264+ now, not H.265+ yet). */
const LAB264: StreamOptions = {
  codec: ['H.264', 'H.265'], profile: {},
  resolution: { 'H.264': ['1280x720', '1920x1080', '2560x1440'], 'H.265': ['1280x720', '1920x1080', '2560x1440'] },
  fps: [20, 18, 16, 15, 12, 10, 8, 6, 4, 2, 1, 0.5, 0.25, 0.12, 0.06], fps_full: true, bitrate_mode: ['CBR', 'VBR'], bitrate_kbps: { min: 32, max: 8192 },
  quality: [20, 30, 45, 60, 75, 90], gop: null as unknown as StreamOptions['gop'], svc: true, smart_codec: true, smart_codec_by_codec: { 'H.264': true, 'H.265': false },
  b_frames: false, locks: { smart_codec: ['gop', 'bitrate_mode', 'quality'] }, source: 'proxy_capabilities', smart_codec_cap: 'silent', smart_codec_source: 'stream',
};
/** The same camera once it runs H.265: its stream document under H.265 offers H.265+. */
const LAB265: StreamOptions = { ...LAB264, smart_codec_by_codec: { 'H.264': false, 'H.265': true } };
/** After the recorder answered OK and did not take it: withdrawn. */
const REFUSED: StreamOptions = { ...LAB264, smart_codec: false, smart_codec_by_codec: undefined, locks: {}, smart_codec_source: 'device_refused' };

test.describe('the camera editor', () => {
  const main = hstream('1301', 'main');
  const main265 = hstream('1301', 'main', { codec: 'H.265', codec_raw: 'H.265' });

  test('H.264+ is the smart codec switch of an H.264 stream, and it locks GOP, bitrate mode and quality', () => {
    expect(smartOffered(LAB264, 'H.264')).toBe(true);
    expect(shownFields(main, LAB264, draftOf(main))).toContain('smart_codec');
    const on = { ...draftOf(main), smart_codec: true };
    expect(invalidFields(main, LAB264, on)).toEqual([]);
    expect(diffDraft(main, LAB264, on)).toEqual({ smart_codec: true });
    expect(lockedBy('quality', main, LAB264, on)).toBe('smart_codec');
    expect(lockedBy('bitrate_mode', main, LAB264, on)).toBe('smart_codec');
  });

  test('H.265+ is not offered in the same save as the switch to H.265; the H.265 stream offers it', () => {
    expect(shownFields(main, LAB264, { ...draftOf(main), codec: 'H.265' })).not.toContain('smart_codec');
    expect(reconcile({ ...draftOf(main), codec: 'H.265', smart_codec: true }, LAB264).smart_codec).toBe(false);
    expect(diffDraft(main, LAB264, reconcile({ ...draftOf(main), codec: 'H.265', smart_codec: true }, LAB264))).toEqual({ codec: 'H.265' });
    expect(shownFields(main265, LAB265, draftOf(main265))).toContain('smart_codec');
    expect(diffDraft(main265, LAB265, { ...draftOf(main265), smart_codec: true })).toEqual({ smart_codec: true });
  });

  test('a door station without the block, and a withdrawn offer, show no switch', () => {
    const door = hstream('1101', 'main', { smart_codec: null, fields: { ...hstream('1101', 'main').fields, smart_codec: { supported: false, editable: false } } });
    expect(shownFields(door, { ...LAB264, smart_codec: false, smart_codec_by_codec: undefined, locks: {}, smart_codec_source: null }, draftOf(door))).not.toContain('smart_codec');
    expect(shownFields(main, REFUSED, draftOf(main))).not.toContain('smart_codec');
  });

  test('the two new refusals show the server\'s own plain line', () => {
    const notTaken = 'המקליט לא קיבל את השינוי: H.264+ לא הופעל, וההגדרות נשארו כפי שהיו.';
    expect(errorLine({ status: 409, code: 'nvr_smart_codec_not_accepted', user_message: notTaken })).toEqual({ text: notTaken, reload: false });
    const alone = 'את H.264+ מפעילים בשמירה נפרדת, בלי שינוי נוסף. שמרו קודם את שאר השינויים, ואז הפעילו את H.264+ לבד.';
    expect(errorLine({ status: 422, code: 'smart_codec_alone', user_message: alone, details: { fields: ['smart_codec'], field: 'smart_codec' } }).text).toBe(alone);
  });
});

test.describe('the bulk encoding editor', () => {
  const cam = (ch: number, codec: 'H.264' | 'H.265', o: StreamOptions): [NvrCamera, CameraDetail] => {
    const c: NvrCamera = {
      camera_id: `h${ch}`, recorder_id: 'nvr-1', source_ref: String(ch), channel: ch, name: `Cam ${ch}`, online: true, enabled_in_arx: true, error: null,
      streams: [hstream(`${ch}01`, 'main', { codec, codec_raw: codec })],
    };
    return [c, { camera: c, options: { [`${ch}01`]: o }, can_write: true, stale: false }];
  };

  test('H.265+ appears as a target once a chosen camera runs H.265; H.264+ is the smart codec field of the H.264 ones', () => {
    const [c1, d1] = cam(1, 'H.264', LAB264);
    const only264 = new Map<string, CameraDetail | 'error'>([[c1.camera_id as string, d1]]);
    const rows264 = encodingStreams([c1], only264, false);
    expect(codecTargets(rows264, only264)).toEqual(['H.264', 'H.265']);
    expect(choicesFor(rows264, only264, '').smart).toBe(true); // codec left as it is: H.264+
    expect(choicesFor(rows264, only264, 'H.265').smart).toBe(false);
    const [c2, d2] = cam(2, 'H.265', LAB265);
    const both = new Map<string, CameraDetail | 'error'>([[c1.camera_id as string, d1], [c2.camera_id as string, d2]]);
    expect(codecTargets(encodingStreams([c1, c2], both, false), both)).toEqual(['H.264', 'H.265', 'H.265+']);
  });
});
