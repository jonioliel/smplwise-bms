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
  - `rollback_stream`: the undo writes every recorded field that can be written back with its EXACT old value (the device's own
    changes of a confirmed write included) and passes them as `restore`. If the codec went back but the codec switch moved a
    bitrate / GOP again, ONE more write of exactly those values (no codec change; own pending row, audit `completes`, note
    `nvr.rollback_rest`) completes the undo. A device that refuses a value is reported (`nvr_rejected` + `device_code`), nothing
    is clamped, and the undo is never reported as done while a recorded value is still missing (section 6).
- `services/nvr_encoding_batch.py` (`plan_stream`): smart codec per codec (`not_offered` kept note; a switch to a codec without
  "+" turns it off as an `adjusted` note `smart_codec_codec`); the profile pick matches "main" in any case; a target bitrate / GOP
  equal to the held value is never clamped down; a planned change that leaves a bitrate / GOP outside the published range adds a
  `warn` note (`out_of_range`, the held value and the published bounds) - the preview names what the recorder may move.
- `sysnote_text.py`: `nvr.device_changed`, `nvr.device_changed_after`, `nvr.rollback_rest` (Hebrew + English), plus the notes of
  section 6. `error_text_tpl_en.json` / `error_text_en.json`: the English of the new refusal texts.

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

0. Before anything: read both cameras and record, per stream, the RAW codec token (`codec_raw`: `h264`, `h265plus`, `h265smart`,
   ...) next to every other field, and keep that reading with the private capture. The undo is compared against it.
1. Install the build that carries this row. Open מערכת › אבטחה › מצלמות, read both cameras (the detail must show `H.265` in the
   codec list and the profile list under H.265).
2. Encoding tool: tick channel 1 main + sub, target codec H.265, smart codec "off". Preview: two `change` rows, `codec H.264 ->
   H.265`, and on the main row the warning that the held bitrate 4096 kbps is outside the camera's range (tooltip: the NVR may
   change it; the change is recorded and the undo tries to write the old value back). Confirm. Wait for `completed`.
3. Encoding tool: tick channel 2 main + sub, codec H.265, smart codec "on". Preview: `codec -> H.265`, `Smart codec -> on`.
   Confirm.
4. Re-read both cameras. In the change log, look at each change's fields: if the NVR moved the bitrate, the row shows
   `bitrate 4096 -> <new>` with the note "the NVR also changed values that were not asked for". If any row is `diverged`
   ("נשמר חלקית") or carries a value marked "לא אושר שזה שלנו" (an unclear write), STOP: do not undo it. Compare the camera with
   the step-0 reading and report; the owner decides.
5. Measure (single view main on WebRTC and MSE, a 2-tile wall of the subs, the H.265 policy notices) with the prepared probes.
6. Undo-all of each batch (change log or the batch's "undo all"), channel 2 first. Then re-read both cameras and compare EVERY field
   with the capture (`c_candidates_encoding_before.json`): codec_raw h264, profile baseline, resolution, fps, VBR / CBR, 4096 / 512,
   quality 4, GOP 50, smart codec off, and the raw codec token of step 0. An undo the NVR refuses answers "ה־NVR דחה את
   ההגדרות" with the device code; stop there and report - do not write the value by another path without the owner.
7. Resume (only if step 6 left a change "בוטל חלקית"): the codec went back but the completing bitrate write was refused or
   interrupted. Undo-all no longer stops at such a stream: it steps over it, lists it ("בוטל חלקית", "דולג") and goes on with the
   others. A second "undo all" of the same batch starts with the streams no undo has tried yet, then resumes each partly restored
   stream with ONE write of the bitrate alone (the stream must still show exactly what the first undo left and no newer change may
   exist on it; otherwise `stale` - stop and report). For a single change, the editor of that camera pins a line above its change log
   ("השינוי מ־... בוטל חלקית: ... עדיין לא הוחזרו") with two buttons:
   - "החזרת הערכים הנותרים": its confirmation shows every value open, one line per field (current value -> value to be written),
     marks a value recorded as unconfirmed ("לא אושר שזה שלנו") and says plainly that such a value may be another administrator's;
     the focus starts on "ביטול". Compare each line with the step-0 reading before pressing "החזר". If the NVR or someone else changed
     the stream after the dialog opened, the server answers `stale` and writes nothing - re-read and look again.
   - "השארה כפי שהוא": if a remaining value is not ours (or the owner decides to keep the stream as it is), close the change without
     writing anything to the NVR. Its confirmation lists the values that stay; the change log then reads "בוטל חלקית · הושאר כפי
     שהוא" and the audit names the values left. Report which of the two was chosen, per stream.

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
- Presets and smart codec (safety review note): H265-FIRST's `PRESETS` send `{codec}` without `smart_codec`. With this branch's
  planner, smart codec is left as it is when the target does not name it and the target codec offers a "+" variant - so "הכול
  H.264" on an H.265+ camera that also offers H.264+ yields **H.264+**, not plain H.264. Recommendation for the train builder:
  build every preset's settings from `CODEC_TARGETS` (`{codec, smart_codec: false}`; `smart_codec: true` only when the H.265+
  toggle is on), so each layout is exact. Not changed here (the presets live on that branch); to reconcile at merge.

## 6. Safety review 2026-12-13 (fixes on this branch, after `8e4d830c7`)

A safety review reproduced three undo-exactness bugs on the NMC fake. Each scenario is now a regression test in
`test_provision_h265_profiles_2640.py` (the `test_finding*` tests and `test_undo_remaining_*`); run against `8e4d830c7` they fail.

| # | Finding | Fix |
|---|---|---|
| 1 (high) | A device side change whose ORIGINAL value was empty (sub CBR without quality -> H.265+ -> VBR + quality 3) made the undo send `quality=None`: 422 forever, camera stuck on H.265+. | `undo_remaining` / `_restorable`: never write back a value that was None, `b_frames`, or a field the stream's document no longer carries (the CBR bitrate excepted). The undo writes the rest (codec, smart codec, mode) and is classified on what it wrote; the values it could not put back and that still differ are `not_restored` (answer, undo row `{"from","to","not_restored":true}`, note `nvr.not_restored`, outcome audit). |
| 2 (high) | An unknown outcome settled `diverged` recorded the codec only; the undo answered 201 / `rolled_back` while 4096 was lost (3072 left). | `_settle_one` (also the bulk `_check_unknown`) records the other encoding fields that differ from the pre-write reading as `{"from","to","unconfirmed":true}` (note `nvr.unclear_changed`, audit `unconfirmed_fields`). The undo restores codec / smart codec, never an unconfirmed value, and is never `applied`/`rolled_back` while a recorded value still differs: 409 `nvr_partially_restored` with `remaining` / `unconfirmed`, the change marked `error: partially_restored`. "החזרת הערכים הנותרים" (`restore_remaining: true`, operator-confirmed in the editor's change log) writes exactly the recorded before-values - authorized, audited (`remaining: true`), write switch + batch lock. Texts that promised exactness (`NOTE_HE["out_of_range"]`, `nvr.device_changed`) now say the undo TRIES to write the value back and reports a refusal. |
| 3 (medium) | A two-write undo whose second write failed (refused / restart / no effect / deadline) answered 409 `stale` forever. | `_undo_row_at`: when the stream's etag equals the `etag_after` of an earlier undo row of the change, the undo resumes - one write of the bitrate / GOP still missing (or the remaining values with `restore_remaining`); audit `resumes`. |
| 4 (low) | The completing write skipped the batch lock and the pending check. | `_completing_write`: `batch_guard` (single undo), `authorize`, `_clear_pending` before its pending row. |
| 5 (low) | A foreign change between the pre-write read and the verify read (the duration of the write; up to the 25 s write timeout) is recorded as the device's own. | Documented (`device_changed`, API §3.4): it cannot be told apart; it is listed in the change log and written back only by the operator's undo of that change. A write with an unknown outcome has no such bound - its other changes are unconfirmed (finding 2). |
| 6 (low) | The undo of a smart codec change wrote `h265plus` where the stream had `h265smart`. | `_codec_hint` + `provision_isr_xml._encode_type(prefer=)`: the undo writes the token of the stream's `before` reading when it names the same codec and smart state. |
| 7 (low) | The flip of the first undo row to `applied` after the completing write was not audited. | `_complete_undo_rows`: flipped only when the stream shows all its values, with an audit row `phase: "complete"` (`completed_by`). |

Contract change (deliberate, finding 2): `test_nvr_stream_batch_review_fixes.py` - `test_unknown_check_does_not_take_a_foreign_change_for_ours_and_undo_keeps_it`
and `test_single_write_settled_by_the_janitor_keeps_a_foreign_change` - expected the undo of such a settled change to answer 201
while the other administrator's bitrate stayed. The undo still writes only our field and that bitrate still survives (asserted), but
the answer is now 409 `nvr_partially_restored` naming the bitrate as unconfirmed, and the change is marked `partially_restored`.

Also: the kept smart codec refusal on a codec switch now says to turn smart codec off ("Smart codec אינו קיים בקידוד {codec}. כבו
את Smart codec ושמרו שוב."), and the new texts say "ה־NVR", like the surrounding services.

Frontend: `changeFields` returns the `unconfirmed` / `not_restored` mark (shown next to the value in the editor's change log);
`partiallyRestored()` shows "בוטל חלקית" and the button "החזרת הערכים הנותרים", which opens the one confirmation listing
`remainingChanges()` (the recorded before-values the stream does not show) and sends `restore_remaining: true`;
`nvr_partially_restored` re-reads the camera like `nvr_diverged`. Interpretation to confirm by the lead: the device's own changes of a
CONFIRMED write stay `[from, to]` entries that the plain undo writes back (the NMC bitrate case and undo-all keep working in one step);
only an unclear write's changes need the explicit action. Treating confirmed side changes as unconfirmed too would leave every NMC
main stream at 3072 after undo-all until the operator restores each one.

## 7. Re-review 2026-12-13 (fixes on this branch, after `b9b7a0613`)

The re-review confirmed findings 1-3 fixed and found no path that writes a value Arx did not record. Its 3 MEDIUM, 6 LOW and 1 INFO
items are fixed here; the scenarios are regression tests in `test_provision_h265_profiles_2640.py` (the `test_rereview_*` tests) and
`tests/unit-nvr-h265-profiles-2640.spec.ts` ("the re-review of the partial undo").

| # | Finding | Fix |
|---|---|---|
| R1 (medium) | The "restore the remaining values" dialog hid the values under "פרטים", did not say they may be another administrator's, and the request was not bound to what it showed. | `remainingModel`: the list open, one line per field (current -> to be written), unconfirmed values marked, a plain warning line, focus on "ביטול" (`nvr-confirm` `expanded` / `warning` / `focusCancel`). The request carries `if_match` (the etag the dialog was built from) and `fields` (exactly the values listed); the server answers 422 without them and 409 `stale` - nothing written - when its etag or its own set (names or values) differs. `remainingChanges` now mirrors the server's rule (no field the stream lacks, the CBR bitrate excepted). The 409 `nvr_partially_restored` carries `etag` and `actions`. |
| R2 (medium) | A partially restored change could be closed only by overwriting. | "השארה כפי שהוא": `{"confirm": true, "leave_as_is": true}` closes a change that is partially restored now as `closed_partial` without any device write, note `nvr.left_as_is`, audit `phase: "leave"` with the values left (`left`, `unconfirmed`, `written: false`); 409 `not_partially_restored` otherwise. Offered next to "החזרת הערכים הנותרים" in the editor (its own confirmation) and named in both 409 texts, which now say to check the values first. |
| R3 (medium) | The audit showed the partial undo as allowed / applied, and its 409 was not audited. | The outcome / settle row of an undo that left values behind is denied with reason `partially_restored`, `outcome: "partially_restored"`, `remaining`, `unconfirmed` (names); the 409 after the write is its own row (`phase: "answer"`). |
| R4 (low) | A 201 with `not_restored` showed the plain "השינוי בוטל". | `runUndo` returns the names (`notRestored`); the screen's toast for the toast path and the editor path reads "השינוי בוטל חלקית - <fields> לא הוחזרו"; an undo-all item with `not_restored` marks reads the same. |
| R5 (low) | The restore button dropped out of the 5-row change log. | `GET /nvr/changes?partially_restored=true` (derived, any age) and a `partially_restored` boolean on every stream row; the editor pins one line per partially restored change of the stream above the log, with both actions. |
| R6 (low) | Batch view: a partially restored item read "נשמר." | Items whose change (or undone change) is partially restored now carry `error_code: "partially_restored"` ("בוטל חלקית."); the status counts them (`partially_restored`); the dialog shows them with their own icon and line, never as saved / put back, and counts them apart. |
| R7 (low) | Undo-all stopped at the first stream the device would not complete. | Undo-all steps over a stream it could not (fully) put back (refused for that stream, no effect, failed, partly restored), lists it and carries on, whatever the refusal policy; it still stops on refusals of the whole recorder (forbidden, write switch off, unreachable, busy, another batch), the deadline and an unknown outcome. A second undo-all starts with the streams no undo has tried. The confirmation now says so. |
| R8 (low) | The janitor's settle of a completing write left the first undo row `diverged`. | `_settle_one` calls `_complete_undo_rows` (same flip, `phase: "complete"` audit without an actor). |
| R9 (low) | The "partially restored" mark could go stale. | Derived on read (`is_partial`): the stored mark counts only while the newest reading row of the stream is the change or one of its own undo rows. An undo of the undo row clears it; a fresh reading that shows every recorded value closes the change as `rolled_back` without a write (`_recheck_partials`, audit `phase: "closed"`; the undo answers 201 `written: false`). |
| R10 (low) | Resume matched by content only. | `_undo_row_at` refuses (`stale`) when any other change row of the stream exists after the undo row it would resume from. |
| R11 (info) | The finding-5 window was documented as "about a second". | Docstring, API §3.4 and finding 5 above: the duration of the write, up to the write timeout (25 s on both vendors) plus the verify read. |

Contract changes (deliberate): `test_nvr_stream_batch.py::test_undo_all_stale_item_stops` is now
`test_undo_all_steps_over_a_stale_item_and_carries_on` (R7); `test_undo_all_failure_at_k_...` keeps its stop (a busy recorder is a
stop). `restore_remaining` without `if_match` / `fields` is 422. `unit-nvr-verify-report.spec.ts`: the undo-all lead no longer
depends on the refusal policy (R7).

Languages: the camera-editor texts live in the media catalogue (`frontend/src/i18n/msg/media.ts`); the screen's "change closed" toast
is in `msg/system-b` and the demo adapter's two answers in `msg/api-video`. None of the three is one of the four-language catalogues
listed in `docs/i18n/ARRU_COMPLETENESS.json` (`fourLanguage`), so they are Hebrew / English only on purpose. Every new text has its
English (the English ratchet shows no new gap); no Arabic or Russian is added. The new backend texts have English in
`error_text_en.json` / `sysnote_text.py` (inventory: 0 without English).
