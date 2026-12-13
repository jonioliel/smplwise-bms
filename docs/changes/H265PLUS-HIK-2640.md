# H265PLUS-HIK-2640 - H.265+ / H.264+ (Hikvision smart codec) behind a recorder whose capability document does not name it

Branch `pilot/H265PLUS-HIK-2640`, base `5ab41534e`. Fake devices and saved reads only: no request was made to any recorder, camera,
go2rtc or Home Assistant while building this. The real lab check waits for the owner's explicit OK (section 7).

## 1. Problem

The owner wants Arx to turn H.265+ (Hikvision "smart codec") on and off. On the lab recorder Arx offered no smart codec on any stream,
and a write of `smart_codec: true` was refused `field_not_supported` before anything reached the device.

Root cause: `nvr.parse_stream_capabilities` set `options.smart_codec` only from a `<SmartCodec>` element inside `<Video>` of the
stream's CAPABILITY document. The lab recorder's capability document (the proxy one, the only one it answers for IP channels) has no
such element, although every camera stream's own STREAM document carries `<SmartCodec><enabled>false</enabled></SmartCodec>`.
`nvr_settings._check_field_value` then refused the field because `options.smart_codec` was false.

## 2. Evidence (read-only lab survey, 2026-12-13, Arx 2.63.2)

- Recorder: Hikvision DS-7616NXI-K2(D), firmware V4.84.101; 12 cameras and 4 door-station channels, 32 streams, all on H.264.
- Options of all 32 streams: `source: "proxy_capabilities"`, `codec: ["H.264", "H.265"]`, `smart_codec: false`, `locks: {}`.
- Stream documents: the 24 camera streams (main and sub) carry the `SmartCodec` block (off); the 8 door-station streams carry none.
- The raw ISAPI documents were not readable through Arx's API, so the test fixture holds Arx's own answers (redacted: no address,
  serial, MAC or name) plus the smallest ISAPI documents that parse to exactly those answers, marked RECONSTRUCTED:
  `smplwise_vms/backend/tests/fixtures/hikvision_lab_h265plus_2640.json`. A test checks that they parse to the saved answers
  value for value. The raw survey stays in the gitignored evidence folder.
- Hikvision datasheets usually list H.264+ / H.265+ for the MAIN stream only. A sub stream may carry the block and still not take
  it; that is exactly what the verify-after-write below is for.

## 3. Design

`H.265+` = codec H.265 with `SmartCodec/enabled` true; `H.264+` = codec H.264 with it true. No new field: the existing `codec` and
`smart_codec` fields, and the existing `options.smart_codec` / `smart_codec_by_codec` members the screens already read.

1. **What the capability document says** (`nvr.smart_codec_statement`, new member `options.smart_codec_cap`):
   - `listed`: `<SmartCodec>` in `<Video>` with no `opt` (or an empty one) on its OWN `<enabled>`, or an `opt` that contains `true`
     (offered, as before);
   - `refused`: an explicit `opt` without `true`, or an `isSupport...SmartCodec` element saying `false` (not offered; before 2.64 an
     explicit `opt="false"` block still counted as offered - corrected);
   - `silent`: no element named smart codec anywhere;
   - `unclear`: named in another shape Arx does not read (not offered; no guess).
2. **Offered from the stream's own document, only when the capability document is silent** (`nvr.smart_codec_from_stream`, applied
   by `nvr_settings.effective_options` everywhere options are handed on: camera detail, the options route, the single write check,
   the batch planner). Condition: the stream's current document carries the block, and the stream runs H.264 or H.265.
   Result: `smart_codec: true`, the device's locks (GOP, bitrate mode, quality), `smart_codec_source: "stream"`, and
   `smart_codec_by_codec` true for the CURRENT codec only. The adapter's cached options are never changed (copies).
3. **The H.264+ decision.** The block is one element beside `videoCodecType`. Its presence under H.264 proves nothing about the
   encoder taking H.265+ (or the reverse), and nothing in the saved reads can prove it. So the offer is for the codec the stream runs
   now. On the lab cameras (all H.264) that means **H.264+ is offered now**, and **H.265+ is offered after a verified switch to
   H.265**, when the stream's own document under H.265 shows the block. H.265+ on an H.264 camera is therefore two writes, each a
   single PUT proven by the device's own read-back. The batch "H.265+" target does the first step and says, in Hebrew, to run the
   same change again afterwards.
4. **Smart codec ON from the stream document is written alone** (422 `smart_codec_alone` when asked with any other changed field;
   the batch plans the other fields and keeps smart codec with a note). So a recorder that answers OK and ignores the block leaves
   the stream exactly as it was, never half changed. Turning it OFF is not limited (it may ride with a codec switch), and
   it is allowed on every stream whose document carries the block whatever the capability document says, in the single write and in
   the batch plan (review M2b), so a camera put on "+" in its own web page is never a dead end.
5. **Verify-after-write.** The write already re-reads the stream (`classify`: applied / no_effect / diverged). When the device
   answered OK, smart codec was the ONLY field asked (review M1: a mixed change keeps `nvr_no_effect`), and the read-back shows
   nothing changed, the answer is 409 `nvr_smart_codec_not_accepted`
   with one plain Hebrew line ("המקליט לא קיבל את השינוי: H.265+ לא הופעל, וההגדרות נשארו כפי שהיו." / "לא כובה"), instead of the
   generic `nvr_no_effect`. The change row stays `no_effect` (nothing to undo) with `error = nvr_smart_codec_not_accepted`; an audit
   row records the answer (`phase: "answer"`); Arx does not retry. An inferred ON that was not taken withdraws the offer for that
   recorder, stream and codec (in memory, 24 h, or until the stream shows it on): `smart_codec_source: "device_refused"`, so no
   screen offers it again and the batch keeps it (`smart_codec_refused` note). The batch skips such an item under `on_refusal: "skip"`.
   This applies to Hikvision options only (they carry `smart_codec_source`); Provision-ISR keeps `nvr_no_effect`.

## 4. Safeguards kept

- The "allow setting changes on the NVR" switch: with it off the stream is not writable and the write is refused before any device
  call (tested).
- `if_match` etag and the read-modify-write of the sliced `<StreamingChannel>` element: the ON / OFF document changes exactly the
  `<enabled>` text and nothing else (tested byte for byte); the writer never inserts a block the device did not send.
- The two-phase write with the pending row, the attempt / outcome audit rows, the per-stream and per-recorder locks, and undo
  (`rollback`) of a smart codec change (tested, back to the same etag).
- Locks: with smart codec on, GOP, bitrate mode and quality are locked (422 `field_locked`; batch `locked_smart` note).
- Batch kept / adjusted notes (Hebrew, no internal codes, no U+203A).
- Provision-ISR (`h265plus` / `h264plus` tokens): options, `smart_offered` per codec, codec + "+" in one write, and its
  `nvr_no_effect` answer are unchanged (regression test).

## 5. Files

- `smplwise/services/nvr.py`: `smart_codec_statement`, `smart_codec_from_stream`, `SMART_CODEC_LOCKS`; `parse_stream_capabilities`
  adds `smart_codec_cap` / `smart_codec_source`.
- `smplwise/services/nvr_settings.py`: `effective_options`, the refusal memory (registered for the test reset), `_smart_alone`,
  `smart_not_accepted(_error)`; camera detail, options route and `write_stream` use the effective options.
- `smplwise/services/nvr_encoding_batch.py`: `smart_codec_after_switch`, `smart_codec_alone`, `smart_codec_refused` notes;
  `plan_targets` uses the effective options.
- `smplwise/services/nvr_batch.py`: `nvr_smart_codec_not_accepted` is a skip code with its Hebrew item line.
- `smplwise/error_text_tpl_en.json`: English for the three new Hebrew templates.
- `frontend/src/api/nvr-settings.ts`: optional `smart_codec_cap` / `smart_codec_source` members (information only) and the
  `proxy_capabilities` source the server already sent. No screen logic changed: the editors read `smart_codec` /
  `smart_codec_by_codec` as before, and `errorLine` shows the server's Hebrew line for the two new codes.
- `docs/architecture/NVR_SETTINGS_API.md` §3.3, §3.4, §3.8, §5.2, §6.
- Tests: `tests/test_h265plus_hik_2640.py`, `tests/fixtures/hikvision_lab_h265plus_2640.json`, `tests/fixtures/fake_devices.py`
  (additive: `caps_xml`, `smart_block: False`, `put.ignore`), `frontend/tests/unit-h265plus-hik-2640.spec.ts`.

## 6. Tests

Backend (`C:\cloude\smplwisebms\.venv`, Python 3.12), run 2026-12-13 in seven serial groups of at most four files (one light
pytest process at a time; the PC-wide heavy queue was 15 deep):

| Group | Files | Result |
|---|---|---|
| 1 | `test_h265plus_hik_2640` (29 new), `test_nvr_stream_document`, `test_nvr_encoding_plan`, `test_nvr_validate_changes_char_2480` | 1679 passed |
| 2 | `test_nvr_stream_write`, `test_nvr_stream_write_locks`, `test_nvr_stream_rollback`, `test_nvr_stream_review_fixes` | 83 passed |
| 3 | `test_nvr_encoding_batch`, `test_nvr_stream_batch`, `test_nvr_stream_batch_review_fixes`, `test_nvr_stream_batch_recovery` | 82 passed |
| 4 | `test_nvr_stream_batch_rbac`, `test_nvr_h264_bulk_2341`, `test_nvr_cameras_settings`, `test_nvr_undo_changed_since_2540` | 43 passed |
| 5 | `test_provision_h265_profiles_2640`, `test_provision_encoding_write`, `test_provision_isr`, `test_provision_isr_p2` | 128 passed |
| 6 | `test_provision_isr_live_shape`, `test_nvr_forced_undo_record_2540`, `test_nvr_write_guard_2438`, `test_recorder_adapter_write` | 34 passed |
| 7 | `test_i18n_errors_en_2520`, `test_i18n_runtime_errors_2520`, `test_singletons_registered`, `test_nvr_parse` | 22 passed (after one fix) |

Total 2071 passed, 0 failed. The one failure on the first run (`test_i18n_runtime_errors_2520`: the template inventory reads one
literal per `tpl()` call, and the two "not accepted" lines shared one call) was fixed; that file and the new file were run again
(37 passed), and `test_i18n_errors_en_2520` + `test_singletons_registered` again after the fix (13 passed).
Routes were not touched, so `test_get_routes_read_conn.py` was not run.

Frontend (Node 24, the train's `node_modules` through a junction; package files identical):
- scoped `tsc --noEmit` over `src/api/nvr-settings.ts`, both unit specs (`unit-h265plus-hik-2640`, `unit-nvr-h265-profiles-2640`),
  `nvr-cameras-edit.ts`, `nvr-encoding-logic.ts`, `nvr-encoding-batch.ts` and their whole import graph (with `src/vite-env.d.ts`):
  exit 0;
- the full `tsc --noEmit -p tsconfig.json` and `-p tsconfig.tests.json`, and the Playwright unit run of the two specs
  (`--workers=2`, node only): waiting in the PC-wide heavy-job queue when this note was written - NOT_RUN here.

Review fixes (Fable review of 6eaad0225, MERGE-WITH-NOTES): M1, M2a, M2b and the route-level `smart_codec_alone` test (L5), with
10 new tests (the new file now has 39). Run through the PC-wide limiter on 2026-12-14, one process: `test_h265plus_hik_2640`,
`test_nvr_stream_write`, `test_nvr_stream_write_locks`, `test_nvr_validate_changes_char_2480`, `test_nvr_stream_document`,
`test_nvr_encoding_plan`, `test_nvr_encoding_batch`, `test_nvr_stream_batch`, `test_nvr_stream_batch_review_fixes`,
`test_nvr_stream_batch_recovery`, `test_nvr_stream_rollback`, `test_provision_h265_profiles_2640`, `test_i18n_runtime_errors_2520`:
**1878 passed, 0 failed** (17 min 52 s). The reviewer's run of 6eaad0225: full app and tests `tsc` exit 0, the two Playwright unit
specs 23 passed. The frontend was not changed by the review fixes.

## 7. NOT verified on a real device

- That the lab recorder's proxy PUT carries `SmartCodec/enabled` to the camera and the camera takes H.264+ or H.265+ (main or sub).
- That the recorder's stream document under H.265 still carries the block (the H.265+ offer depends on it).
- Whether a refused smart codec comes back as OK + old value (handled: `nvr_smart_codec_not_accepted`) or as an ISAPI error (handled
  by the existing `nvr_rejected` / `nvr_not_supported`).
- The live picture after the change (go2rtc and the browser player re-read the verdict; H.265 plays only where the browser decodes it).

Lab check (only with the owner's explicit OK; the NVR write switch must be on for nvr-1): camera nvr-1 channel 13, main stream 1301
first (the sub stream may not take it). The undo record of channels 12-13 is in the gitignored evidence folder
(`undo_record_ch12_ch13.json`). Steps are in the lead's report.
