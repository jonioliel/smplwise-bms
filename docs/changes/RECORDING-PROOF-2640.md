# RECORDING-PROOF-2640 - recording proof: a nightly check per camera, a morning alert, a monthly certificate

Branch `pilot/RECORDING-PROOF-2640` from `origin/release/2631-all` (`1c3ab802e`). Target: 2.64 (idea 1 of the ideas page of 12.12,
`private/planning/ideas_2026-12-12_HE.html`). Merged only after the owner picks it. Not merged, no tag.

## 1. What the user gets

Every night, after the check hour (default 04:00 local), the server asks each recorder, read-only and one camera at a time, two things
about **yesterday** (the local calendar day of the site's zone):

1. **Did the camera record without gaps?** The record search of the day (Hikvision ISAPI `ContentMgmt/search`, Provision-ISR
   `SearchByTime`, both through the existing `recordings.search_segments`) gives the recorded spans; the holes between them are the gaps.
   - a camera that records **continuously**: every hole longer than the gap threshold (default 30 minutes) is a gap;
   - a camera that records **on events** (motion, alarm): holes are normal; only a day with **no recording at all** is a gap;
   - which one a camera is: the per-camera choice of recorder health (`recorder_health` `camera_recording`), else the recorder's
     "continuous" list, else automatic - any continuous file that day makes it continuous.
2. **Does the recorder keep the required days?** The days kept are measured every night: Hikvision - the oldest recording
   (`nvr.oldest_recording`, the storage screen's measured retention; look-back max(120, target + 30) days, at most 400); Provision-ISR -
   the first date of the recorder's own record-date list (`SearchRecordDate`). The target is a setting (default **14 days**, the
   page's recommendation), per site or per camera. Below the target by more than a quarter of a day = "below the target".

The answer per camera and night is `ok`, `gap` / `below` (a warning), or **`unknown`** - and unknown is never "no gaps":

- a partial answer (the page cap of the search, the repeated autumn hour) - the gap part is unknown, what was found still counts;
- a busy recorder (`nvr_busy`), a timeout or no answer - the recorder is left alone for 2 minutes x the attempt, at most 3 attempts in
  the night, then the night is stored as unknown with the reason;
- a recorder that is not connected, or a recorder type the code does not read (only Hikvision and Provision-ISR) - unknown;
- an empty oldest-recording answer while yesterday has recordings - the days kept are unknown, not 0.

Where it shows:

| where | what |
|---|---|
| Settings › Storage and recording plan (`#/system/storage`) | the card "הוכחת הקלטה": the night's counts (fine / gap or below / unknown / target), per camera its state, recorded hours, gaps (count and longest) and days kept of its target, the reason in words when unknown; "check yesterday again" (managers) and the monthly certificate (PDF) |
| Settings › Health and jobs | the settings card: switch, required days, gap threshold, check hour, excluded cameras, a target per camera, the alert's recipients |
| top bar health / health page | an **orange warning** item and check while a camera has a gap or is below its target - never the red banner (HEALTH-WARN-2620) |
| notifications | the source `recording.proof` (category device faults, severity alert, recipients = managers by default, editable like every source): one row per camera and night for a gap ("Recording gap on 11.12: the longest 3 h 0 min (1 gaps)" / "Nothing was recorded on 11.12"), one row per camera for below the target ("9.2 days kept of the 14 required") that stays open until it is fixed; the next clean night resolves; an unknown night resolves nothing and raises nothing |
| the monthly building report (PDF and model) | the section "הוכחת הקלטה" (`recording`, needs `reports.building`; omitted with `switch_off` while the check is off); in the default sections of a new installation, so the scheduled monthly delivery carries it |
| the monthly certificate | `GET /recording-proof/certificate.pdf?month=YYYY-MM&lang=he|en` - every camera, nights checked, recorded hours, gaps and gap time, days kept (lowest / last) against the target, unknown nights; rendered by the building report's HTML and its isolated PDF child (same engine, same digest rules) |

## 2. API (all under `/api/v1`, wire-modelled, strict)

| route | right | notes |
|---|---|---|
| `GET /recording-proof` | `system.configure` or `reports.building` (installation) | the newest night per camera (at most 2 days old), progress, counts, `can_manage`, `can_certificate` |
| `POST /recording-proof/check` | `system.configure` | yesterday again from the next pass on, whatever the hour; at most every 10 minutes (`checked: false` when skipped); 409 `recording_proof_off` while off |
| `GET /recording-proof/settings` | `system.configure` | values, ranges, cameras, `source` = `recording.proof` |
| `PUT /recording-proof/settings` | `system.configure` | validated against the ranges, audited `recording_proof.settings` |
| `GET /recording-proof/month?month=` | `reports.building` | the month of the certificate; nights not checked count as unknown, never as fine |
| `GET /recording-proof/certificate.pdf?month=&lang=` | `reports.building` | audited `recording_proof.certificate` |

Settings key `recording_proof.settings` (one JSON): `enabled` (default **true**), `required_days` 14 (1-365), `gap_min` 30 (1-720),
`check_hour` 4 (0-23), `excluded` [], `targets` {camera: days}. Recipients and channels are the notification policy of
`recording.proof` (PUT `/notify/policies/recording.proof`), edited from the settings card.

## 3. Load and device rules

- Read-only: record search and day / date lists only. No write to a recorder, go2rtc or Home Assistant.
- One camera per pass, a pass every 15 s, first pass 45 s after start (`PeriodicWorker` `recording-proof`, env switch
  `SW_RECORDING_PROOF`, off in tests): a 64-camera site takes about 16 minutes of light reads after the check hour.
- The existing locks: the Hikvision search lock of `recordings` (the oldest-recording query runs under it too) and the Provision
  per-device lock of `vendor_io`; a busy recorder is held per recorder (all its cameras wait), never retried in a loop.
- Storage: migration `0234_recording_proof.sql`, table `recording_proof_days` (camera, day) - 400 days kept, at most 48 gaps stored per
  night.

## 4. Tests and checks (PC, 12.12 - all run on the PC under load, one suite at a time)

Backend `tests/test_recording_proof_2640.py`: **32 tests, 32 passed** (pure judgement, retention slack, DST days 27.3 / 25.10 in
Asia/Jerusalem, check hour, sweep one camera per pass, busy recorder hold / retry / unknown, busy then answered, no recording at all,
motion-only camera, per-camera target and exclusion, switched off, check-again rate limit, recorder not connected, Provision-ISR gap and
record dates through `fake_provision_playback`, Provision not answering = unknown, settings API ranges / audit / permissions, month
summary, certificate PDF and its rights (render seam), the building report section and its `switch_off`, the poller wiring).

Neighbouring suites, one run after the fixes below (15 files: bill ledger golden, camera health, gate hygiene, health pollers / report /
characterisation / warning level, backend and system-note i18n, building report 215 and slice 3, step-up route scan, notification
sources, singletons): **414 passed, 2 failed**. The 2 are `test_insight215_report::test_a_real_pdf_renders_through_the_child_with_hebrew`
[None] and [fpdf2]: `ModuleNotFoundError: No module named 'fpdf'` - neither PDF engine (fpdf2, WeasyPrint) is installed in the PC
venv, so the real render is BLOCKED on the PC (environment, not this change).

- `tests/test_migrations.py` 7 passed. Two of its history tests (review 2630 M4) asserted that `migrate()` applies exactly `[233]` /
  `[232]` - true only while 0233 is the last migration. They now expect "that one, then every real migration numbered after 0233"
  (`LATER`), so the next migration of any branch does not break them.
- `tests/fixtures/bill_ledger_b_sql_golden.json` regenerated (`SW_BILL_LEDGER_GOLDEN_WRITE=1`): +2 lines, the `recording.proof`
  notification policy rows. `singletons_unregistered.txt` lists `recording_proof.POLLER` (a `PeriodicWorker`, like recorder health).
- `scripts/migration_downgrade_check.py --from 1c3ab802e --to HEAD`: PASS (0234 additive, rollback note).

Frontend:

- `tests/unit-recording-proof-2640.spec.ts` (Node, `playwright.unit.config.ts`): 7 passed.
- `tests/evidence-recording-proof-2640.spec.ts` (mocked backend, fresh `vite build` preview on port 4397, 1 worker): **4 passed**
  (storage card + settings card, desktop and phone). Screenshots `docs/evidence/RECORDING-PROOF-2640/` (`storage-card-*`,
  `storage-card-actions-*`, `settings-*`, each `-desktop` / `-mobile`). On the phone each camera is two lines (name and state, then
  recorded / gaps / days kept in three small columns); a gap of 2 hours or more reads in hours.
- `npm run build` (tsc + vite): exit 0. `tsc -p tsconfig.json`: exit 0.

Checks: eslint on the changed files exit 0; unused exports `--enforce` OK; i18n ratchet (`i18n_missing_keys.mjs --ratchet`) exit 0,
`EN_RATCHET.json` unchanged; design ratchet PASS (no count up); wire types `gen_wire_types.py --check` exit 0 (new family
`RecordingProof`); wire ratchet PASS (897 = baseline); request strictness ratchet holds (144); error contract inventory ran; backend
error English 0 without English (`error_text_en.json`: "Recording proof is switched off."); system notes catalogue (`recproof.*`, the
Hebrew-only count unchanged at 4); API inventory regenerated (+6 rows; one pre-existing drift line of `cameras/standalone` came with it).

Seen on the way, not from this change: `npm run typecheck` (tests + scripts) exits 2 on `tests/unit-small-fixes-2631.spec.ts(25,9)` -
`relay_not_restored` missing in a `Record<DoorOutcome, DeviceOutcome>` (SMALL-FIXES-2631, `90a799286`). This branch changes none of the
files that use `DoorOutcome` (not re-run on the base itself).

## 5. Known limits (honest)

- **Migration number 0234 is provisional**: no other branch had 0234 on 12.12; the train must renumber if another branch takes it.
- **Provision-ISR was not verified on a real recorder** - only through `fake_provision_playback`. Its days kept come from the record-date
  list (whole days: the first date with a recording). If the real unit answers the date list differently, the days are unknown, never a
  number made up.
- **The automatic continuous / events choice** looks at yesterday's files: a camera that records continuously only part of the day
  (a schedule) is judged continuous for the whole day and shows its off hours as gaps - set it to "events" in recorder health or
  exclude it.
- An events camera with no recording all day raises "nothing was recorded" - a quiet camera (a storeroom) should be excluded.
- The days kept are measured, not promised: a recorder that overwrites by disk space can be above the target today and below it next week.
- The check itself is **on by default** (the page's recommended defaults). Open question for the owner: on (recommended - it only reads
  and spreads its reads) or off like the camera picture check.
- The certificate is generated on demand; the scheduled monthly delivery of the building report carries the recording section only when
  the stored report sections include it (the default of a new installation does; an installation that saved its sections must add it).
  No separate scheduled delivery of the certificate in this slice.
- **The building report screen (Infrastructure › Building report) does not list the recording section yet**: its section picker and
  in-page preview (`api/insights.ts` `SECTION_IDS`, `insights/report-preview.ts`) still know the nine older sections, and the
  insights settings save only those. The backend, the PDF and the delivery have it. Next slice, together with the scheduled certificate.
- NOT_RUN on the PC: the real PDF render (WeasyPrint and fpdf2 are not installed in the PC venv; the certificate test uses the render
  seam), the full backend suite, pixel baselines, the runner gate, any lab / NMC check.
