# PROVISION-H265-PROFILES-2640 - H.264, H.265 and H.265+ through Arx's own encoding tool, with an exact undo

Branch `pilot/PROVISION-H265-PROFILES-2640`, base `origin/release/2632-all` (`2d186436f`). Fake devices only: no write to any
recorder or camera was made, nothing at the site was touched. Input: the read-only site capture of 2026-12-12 (the green-tile
investigation, part C), now kept redacted as `smplwise_vms/backend/tests/fixtures/provision_v2/nmc/encoding_streams_2640.json`.

## 1. Root cause

Three gaps stood between an installer and "switch these cameras to H.265 (or H.265+) and back":

1. **No H.265 profile unless the stream was already H.265 (Provision-ISR).** `ProvisionIsrAdapter.stream_options` built
   `profile` as `{"H.264": <the stream's encodeLevel list>}` and added `"H.265": [<current profile>]` only when the stream's codec
   was H.265 at that moment. The planner (`nvr_encoding_batch.plan_stream`) and the single write (`nvr_settings.validate_changes`,
   `_check_kept_under_new_codec`) both need the current profile under the NEW codec, so every H.264 -> H.265 switch was skipped
   (`profile_unavailable`) or refused (422). Provision lists `encodeLevel` once per stream (`encodeLevelCaps`), not per codec, and
   the devices keep it on H.265 streams too - the list applies to both codecs.
2. **The adapter's range check refused values the device itself holds.** The site's main streams hold **4096 kbps** under a
   published maximum of **3072** (`maxBitRate min="32" max="3072"`). `_check_limits` (the last line of defence behind
   `validate_changes`) checked the WHOLE edited item, so a v1 write (which re-sends the whole item) of anything - a codec change
   included - was refused locally, and an undo putting 4096 back would have been refused too (the restore risk the investigation
   flagged).
3. **What a recorder changes on its own was lost.** A change was classified only on the fields it asked for. A recorder that pulls
   the bitrate into the new codec's range during a codec switch left a change "applied" with no trace of the bitrate, and the undo
   restored the codec only - the old 4096 was gone silently.

Smaller: smart codec was one flag for the whole stream, but a Provision camera names it per codec (`h265plus`, `h264plus`): asking for
H.264+ on a camera that has H.265+ only, or switching H.265+ -> H.264 with smart codec kept on, failed only at the device token step.
The preview's profile pick looked for `"Main"` (Hikvision spelling) and missed Provision's `"main"`.

## 2. Fix

Backend:
- `services/recorders/provision_isr.py`: `stream_options` gives the stream's encodeLevel list to every H.26x codec the device offers
  and adds `smart_codec_by_codec` (`{"H.264": bool, "H.265": bool}` from the `*plus` / `*smart` tokens). `_check_limits` checks only
  the values a write INTRODUCES (different from the etag-checked reading) and lets an undo's values pass (`restore`); the device
  still decides. `write_stream_encoding(..., *, restore=None)` (the same keyword on the Hikvision and Frigate adapters and the
  `RecorderAdapter` protocol).
- `services/nvr_settings.py`:
  - `validate_changes`: a bitrate / GOP equal to what the stream holds (mode unchanged) is no change and no refusal; smart codec is
    checked under the codec after the change (`smart_offered`); smart codec kept ON into a codec without a "+" variant is 422
    `value_not_allowed` (`field: "smart_codec"`), like a kept profile / resolution.
  - `device_changed()`: after a write or an undo, the fields the device changed although nobody asked are merged into the change's
    `fields` (change log, undo), the row gets the note `nvr.device_changed` (or `nvr.device_changed_after` behind the undo's own
    note), the outcome audit row gets `device_fields`, and the answer `device_changed`.
  - `rollback_stream`: the undo puts back every recorded field EXACTLY (the device's own changes included) and passes them as
    `restore`. If the codec went back but the codec switch moved a bitrate / GOP again, ONE more write of exactly those values
    (no codec change; own pending row, audit `completes`, note `nvr.rollback_rest`) completes the undo. A device that refuses a
    value is reported (`nvr_rejected` + `device_code`), the change stays `applied`, nothing is clamped. A `diverged` answer names
    `details.not_applied`.
- `services/nvr_encoding_batch.py` (`plan_stream`): smart codec per codec (`not_offered` kept note; a switch to a codec without
  "+" turns it off as an `adjusted` note `smart_codec_codec`); the profile pick matches "main" in any case; a target bitrate / GOP
  equal to the held value is never clamped down; a planned change that leaves a bitrate / GOP outside the published range adds a
  `warn` note (`out_of_range`, the held value and the published bounds) - the preview names what the recorder may move.
- `sysnote_text.py`: `nvr.device_changed`, `nvr.device_changed_after`, `nvr.rollback_rest` (Hebrew + English).
  `error_text_tpl_en.json`: the English of the new kept-field text.

Frontend (kept small on purpose; see section 5):
- `api/nvr-settings.ts`: `StreamOptions.smart_codec_by_codec`, `device_changed` on the write / undo answers. `api/nvr-batch.ts`:
  note kind `warn`.
- `screens/nvr-cameras-edit.ts`: `smartOffered()`; the editor shows / validates smart codec under the codec chosen, turns it off
  when the new codec has no "+" variant (`reconcile`), and never marks the held 4096 kbps invalid through a codec change.
- `screens/nvr-encoding-logic.ts`: smart codec choice follows the target codec; `CODEC_TARGETS` / `codecTargets()` - H.264, H.265
  and H.265+ (= H.265 + smart codec on) as exact settings, for the layout presets; `warnNotes()`.
- `screens/nvr-encoding-batch.ts`: the preview row names a warned value ("<field> <value> outside the camera's range", the
  server's line in the tooltip).
- `docs/architecture/NVR_SETTINGS_API.md` §3.3, §3.4, §3.5, §3.8 updated.

Hikvision needed no adapter change: its options were already codec-independent when the capability document publishes both
`H264Profile` and `H265Profile` options, and its `SmartCodec` block holds for both codecs. A firmware that lacks the other codec's
profile options stays a `profile_unavailable` skip (known limit: Arx does not guess a profile).

## 3. Tests

Run on the PC (`C:\cloude\smplwisebms\.venv` Python 3.12, Node 24 via fnm; no runner):

| Check | Result |
|---|---|
| Backend, 28 files on the encoding path: `test_provision_h265_profiles_2640` (new), `test_provision_isr`, `test_provision_encoding_write`, `test_provision_isr_p2`, `test_provision_isr_live_shape`, `test_provision_v2_2590`, `test_nvr_encoding_plan`, `test_nvr_encoding_batch`, `test_nvr_h264_bulk_2341`, `test_nvr_stream_write`, `test_nvr_stream_write_locks`, `test_nvr_stream_batch`, `test_nvr_stream_batch_recovery`, `test_nvr_stream_batch_review_fixes`, `test_nvr_stream_review_fixes`, `test_nvr_validate_changes_char_2480`, `test_nvr_write_guard_2438`, `test_nvr_cameras_settings`, `test_recorder_adapter_write`, `test_cam_h264_verify_2361`, `test_janitor`, `test_i18n_sysnotes_2630`, `test_i18n_runtime_errors_2520`, `test_i18n_errors_en_2520`, `test_capmap_295`, `test_frigate_adapter`, `test_multi_nvr`, `test_backend_safety_2435` | **2219 passed** (20 min) |
| `ruff check` (pyflakes rules) of the changed package files | clean |
| Frontend unit specs (unit config, 2 workers): `unit-nvr-h265-profiles-2640` (new, 8), `unit-nvr-provision-encoding`, `unit-nvr-encoding-logic`, `unit-nvr-h264-preset`, `unit-nvr-cameras-edit` | **57 passed** (5 files; the new spec 8) |
| `tsc --noEmit -p tsconfig.json` (the app) | exit 0 |
| `tsc` of the changed specs + screens (a focused config extending tsconfig.json; the full `tsconfig.tests.json` run found one type error, in the new spec (fixed); not re-run in full under the PC memory rule) | exit 0 |
| `eslint` of the changed `src` files (type-aware) | exit 0 |

New:
- `smplwise_vms/backend/tests/test_provision_h265_profiles_2640.py` (20 tests): the NMC-shaped fake reads exactly like the capture
  and its options equal the captured ones plus the H.265 profiles and `smart_codec_by_codec`; the captured reading + options
  reproduce the site's `profile_unavailable` in the planner and the new options plan H.265 / H.265+; per-codec smart codec; the
  held 4096 never blocks a codec change (partial and whole writes) while a new out-of-range value is still refused and an undo
  value passes; `validate_changes` rules; preview (H.265, H.265+, back to H.264 with smart off, the `warn` note); single write
  with the recorder's own bitrate change recorded, undone exactly under both recorder models (`unnamed`: one undo write,
  `always`: the completing second write); a recorder that refuses 4096 on the undo (reported, never clamped, undo retryable);
  H.265+ single write + undo; batches all-H.265 and all-H.265+ + undo-all back to the exact site values; mixed layout (main H.265,
  sub H.264) + undo; Hikvision H.264 -> H.265+ and H.265 -> H.264 + undo-all.
- `smplwise_vms/backend/tests/fixtures/fake_provision_nmc.py`: `FakeProvisionNmc` (2 streams, the site's values and bounds, per-
  stream codec tokens, v2 partial writes, knobs `clamp_on_codec_change` = `unnamed` | `always`, `refuse_out_of_range`).
- `smplwise_vms/backend/tests/fixtures/provision_v2/nmc/encoding_streams_2640.json`: the capture, redacted (no camera / recorder
  ids, names, etags; it never held an address, serial, MAC or credential).
- `frontend/tests/unit-nvr-h265-profiles-2640.spec.ts` (8 tests): editor and bulk-editor logic for the three codecs.

Changed: `tests/test_provision_isr.py` (the options of a stream now list the profile under H.265 too).

NOT_RUN:
- **Any real device write** (no recorder or camera was written; the site test of section 4 needs the owner's go).
- The full backend suite, the Playwright preview / pixel lanes and the release gate (the runner gate of the train is the proof).
- How the site's recorders really behave on a codec switch (do they move 4096, refuse it, or take it back) - unknown until the
  site test; the fake covers the three possibilities.

## 4. The approved site test with this build (owner's go needed; NOT_RUN)

Candidates from the capture: recorder `nvr-1`, channel 1 (H.265) and channel 2 (H.265+), main and sub. The recorder's write switch
is already on for `nvr-1`. Both cameras hold main H.264 baseline 2560x1440 25 fps VBR 4096 kbps quality 4 GOP 50, sub H.264
baseline 704x576 25 fps CBR 512 GOP 50 (etags in the private capture).

1. Install the build that carries this row. Open מערכת › אבטחה › מצלמות, read both cameras (the detail must show `H.265` in the
   codec list and the profile list under H.265).
2. Encoding tool: tick channel 1 main + sub, target codec H.265, smart codec "off". Preview: two `change` rows, `codec H.264 ->
   H.265`, and on the main row the warning that the held bitrate 4096 kbps is outside the camera's range (tooltip: the recorder
   may adjust it; the change log records it and the undo puts it back). Confirm. Wait for `completed`.
3. Encoding tool: tick channel 2 main + sub, codec H.265, smart codec "on". Preview: `codec -> H.265`, `Smart codec -> on`.
   Confirm.
4. Re-read both cameras. In the change log, look at each change's fields: if the recorder moved the bitrate, the row shows
   `bitrate 4096 -> <new>` with the note "the recorder also changed values that were not asked for".
5. Measure (single view main on WebRTC and MSE, a 2-tile wall of the subs, the H.265 policy notices) with the prepared probes.
6. Undo-all of each batch (change log or the batch's "undo all"), channel 2 first. Then re-read both cameras and compare EVERY field
   with the capture (`c_candidates_encoding_before.json`): codec_raw h264, profile baseline, resolution, fps, VBR / CBR, 4096 / 512,
   quality 4, GOP 50, smart codec off. An undo the recorder refuses answers "ה־NVR דחה את ההגדרות" with the device code and leaves
   the change undoable; stop there and report - do not write the value by another path without the owner.

## 5. Merge points with pilot/H265-FIRST-2640 (the layout presets)

That branch changes the same screens. Expected overlaps (small, textual):
- `services/nvr_encoding_batch.py`: here `NOTE_HE` (two entries), `plan_stream` (profile pick, smart codec, held values) and
  `_held_out_of_range`; there `role_settings` / `target_for` in `plan_targets` / `preview` / `create_encoding_batch`. Different
  functions; keep both.
- `frontend/src/screens/nvr-encoding-logic.ts`: here `choicesFor` (one line), `CODEC_TARGETS` / `codecTargets` / `warnNotes`;
  there `PRESETS`, `presetRequest`, `startRequest(role_settings)`. Their presets can build each role's settings from
  `CODEC_TARGETS['H.264' | 'H.265' | 'H.265+']` for the H.265+ toggle.
- `frontend/src/screens/nvr-encoding-batch.ts`: here the preview row (`warnNotes`) and one import; there the preset form.
- `frontend/src/screens/nvr-h264-preset.ts`: not changed here (`PRESET_SETTINGS` stays `{codec: 'H.264'}`).
- `frontend/src/api/nvr-batch.ts`: here the note kind `warn`; there the request's `role_settings`.
