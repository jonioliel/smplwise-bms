# AKUVOX-OPEN-2620 - the remaining open questions of the Akuvox read-only work

Branch `pilot/AKUVOX-OPEN-2620`, cut from `v2.61.0` (`25ba15b82`). Worktree `C:\cloude\smplwise-akuvox-2620`. Target version: 2.62.
Sources: `docs/changes/AKUVOX-READONLY-2610.md` (open questions of sections 4, 6, 7, 8 and section 9's "not changed"),
`docs/changes/FOLLOWUPS-2610.md`, `docs/changes/RELEASE-2610-ALL.md` sections 9-9.2 (the `ReadOnlyEmergency` / `ReadOnlyWindows` guards)
and the three private Fable reviews (`private/planning/review_akuvox_2610_*.md`). Code and tests only: no device, lab, WisKey or station
contact. The installation switch `access.akuvox_writes_allowed` stays `off` by default; nothing here changes what it frees.

"Not read" below means: a station of WisKey's served copy that the capabilities read does not name (just added, or its read failed or
lags), on a site whose WisKey has ever offered the capabilities read (`akuvox_readonly.offered`, durable). On a site whose WisKey never
offered the read the set is always empty - the Hikvision guarantee of review round 3 - and every path below behaves as on `v2.61.0`.

## 1. Items

| # | Item | State before (v2.61.0) | Outcome |
|---|---|---|---|
| 1 | New-device relay pulse | Door release, tile / map / home card / converted run ("quick actions"), acceptance pulse, call / TTS / talk / listen, installer writes: already refused at a station not read (review round 3, M1). OPEN: (a) the onboarding wizard's relay test of a NEW device (`kind=add`, no station id) was never refused (round 2 open question 1); (b) Arx's own door automations pulsed a door of a station not read (round 3 "not changed"); (c) the acceptance page still offered the pulse button there (`can_pulse` true; the server refused it) and audited the refusal as `station_read_only`; (d) the emergency engine - see item 3 | CLOSED (b), (c). (a) ANSWERED by the owner (question 2 = b, 10.12): the relay test of a new device goes through, audited - pinned, no refusal. (d) pinned, owner question 1 = a (keep) |
| 2 | Restart between preview and apply | Bulk people (apply re-gates every row against the stations read only NOW, the engine port refuses a station not read), the fleet configuration (apply re-checks the review's stations NOW; a review lost by a restart is refused while a read-only / not-read station is known), the station replacement (apply re-reads WisKey's job and its target NOW), the people CSV (confirm runs a FRESH preview), door windows (the engine port per send), grants (the worker re-checks): already judged at the apply. OPEN: the profiles (groups) apply sent the review without re-checking - the preview's check was the only one | CLOSED: the profiles apply re-checks; the restart case pinned by tests for bulk, fleet and replacement |
| 3 | Emergency OPEN at a station not read | `ReadOnlyEmergency` refuses a station Arx KNOWS to be read only; a station not read is passed to the engine | NOT CHANGED (as instructed). Current behaviour written down (section 3) and pinned by tests; owner question 1 with a recommendation |
| 4 | Bulk dry run flagging | A row at a read-only station was an error `station_read_only` with no station named; a row at a station not read was planned and only refused at the apply (`not_sent`) | CLOSED: the dry run reply lists `skipped_stations` (station, name, reason, rows) and each such row names its stations; the screen words both reasons in Hebrew and English (Arabic and Russian columns added, dev-marked like the rest of the file) |

## 2. What changed

Backend:

| file | change |
|---|---|
| `routers/wiskey_installer_lifecycle.py` | docstring only: a NEW device's relay test (`kind=add`) goes through, audited by the write envelope - the owner's answer (question 2 = b). The first commit of this row (`bc09cfec2`) refused it with 409 `intercom_new_device_not_read`; the follow-up removed that refusal, its helper in `services/akuvox_readonly.py` and its English in `error_text_en.json` (both files are back to `v2.61.0`). Re-onboarding a station KNOWN read only stays refused (round 2, M1) |
| `routers/wiskey_validation.py` | the overview's station row gains `capabilities_not_read` (judged, like `read_only`, for the local system administrator who could pulse) and `can_pulse` is false there; the pulse refusal is audited `capabilities_not_read` (not `station_read_only`) when that is the reason |
| `wire/wiskey_validation.py` | `WiskeyValidationOverviewStation.capabilities_not_read: bool` (TS regenerated) |
| `services/door_automation.py` | `_unread_now(settings)`: ONE capabilities snapshot per run (`akuvox_readonly.unread_ids`, a WisKey read only when due), taken after the run's decide transaction closed and before the per-door ones; `_read_only_reason(conn, door, unread)` refuses such a door `capabilities_not_read` after the read-only check (nothing handed to the sender, the refusal recorded like every other) |
| `routers/access_control_profiles.py` | the apply re-runs `stations_refusal(read_only_ids, stations the groups gain, unread_ids)` NOW, before the review is claimed and before anything is sent (409 `intercom_station_read_only` / retryable `intercom_capabilities_not_read`, `outcome: not_sent`, audited `refused`). The review stays open: it applies once the station is read (or never, if it is read only) |
| `services/bulk_people.py` | `RowError.stations`; `unread_now(eng)`; `gate_row(..., unread=)` raises `capabilities_not_read` (dry run only - the apply keeps the engine port's retryable `not_sent`); the dry-run row of such an error carries `stations`; `skipped_stations(rows, names)` groups them per station and reason |
| `routers/bulk_people.py` | the dry-run reply gains `skipped_stations` (names from the served copy, memory only) |
| `wire/bulk_people.py` | `BulkPeopleDryRunRow.stations` (optional), `BulkPeopleDryRunSkippedStation`, `BulkPeopleDryRun.skipped_stations` (TS regenerated) |

Frontend:

| file | change |
|---|---|
| `api/bulk-people.ts` | `DryRunRow.stations`, `SkippedStation`, `DryRunResult` (the wire contract check uses it) |
| `access-control/bulk-people-logic.ts` | `skippedText(station, lang)`: "name (else id): reason · rows" |
| `screens/wiskey-bulk-people.ts` | the preview shows a warning block "עמדות שהשורות שלהן לא יישלחו" / "Stations whose rows will not be sent" with one line per station (`data-bulk-skipped`, `data-bulk-skipped-station`, `data-reason`) |
| `i18n/bulk-people.ts` + en / ar / ru packs | `skip_title`, `skip_reason_station_read_only`, `skip_reason_capabilities_not_read`, `skip_rows`, `code_capabilities_not_read` |
| `i18n/door-automation.ts` + en / ar / ru packs | `r_station_read_only`, `r_capabilities_not_read` (before, both fell back to the neutral "לא מופעל") |
| `api/wiskey-validation.ts`, `screens/system-wiskey-validation.ts`, `i18n/lang/en/i18n/msg/system-b.ts` | `capabilities_not_read`; the station card says "יכולות העמדה עוד לא נקראו, ולכן אין עדיין פתיחת דלת עם עד. נסו שוב בעוד כמה דקות." (`data-lv-pulse-not-read`) instead of "no door permission"; English text |

No new route; no migration; no setting.

## 3. The emergency engine at a station not read yet (item 3) - current behaviour, NOT changed

`services/door_windows_engine.py`: every emergency engine the factory hands out is wrapped in `ReadOnlyEmergency`. Its `apply`
(`open` = hold open, `lock_secure`) and `release` consult `akuvox_readonly.read_only_ids(settings)` only - the durable set of stations
Arx learned to be read only plus the capabilities snapshot (one WisKey read when the cache is due, so a station just added whose read
SUCCEEDS is judged by its real maker). They do not consult `unread_ids`. Therefore, today:

- a station Arx knows to be read only: `apply` (open and lock-secure) -> `refused` / `station_read_only`, nothing sent; `release` of a
  hold-open goes on (a removal); `release` of a lock-secure is refused (it would unlock the door);
- a station NOT read yet (its read failed or lags, or the document does not name it): `apply("open")`, `apply("lock_secure")` and both
  releases reach the engine unchanged - the emergency OPEN of a confirmed incident is sent.

This is pinned by `test_akuvox_open_2620.py::test_item3_pinned_an_emergency_open_at_a_station_not_read_yet_reaches_the_engine` (with the
real `unread_ids` of review round 3's set-up) and `::test_item3_pinned_the_emergency_factory_hands_out_the_same_guard`; the known
read-only case by `::test_item3_a_station_known_read_only_stays_refused_by_the_emergency_guard`. If the owner decides otherwise, these
tests change with the code. (The emergency feature itself stays behind its own switches, the go-live permit and the life-safety
attestation; nothing here touches them.)

## 4. Owner questions

**Answered by the owner on 10.12.2026: question 1 = a, question 2 = b, question 3 = a.** Question 1 and 3 keep this row's behaviour; question 2
removed the add wizard's new-device refusal (follow-up commit): the relay test of a new device goes through on every site, audited, and
the gap rated Low by review round 3 is accepted. The options as they were asked:

1. **Emergency OPEN at a station whose capabilities were not read yet** (item 3). Today it is SENT (section 3).
   - a. Keep: an emergency OPEN / lock-secure of a person-confirmed incident goes to a station not read yet; only a station KNOWN read
     only is refused. **Recommended; chosen by the owner.** Life safety outweighs a read-only rule for the few minutes a new station waits for its read: the
     snapshot already reads WisKey when due, so a station whose read succeeds is judged by its maker, and only a failing or lagging read
     leaves it "not read". A refused evacuation unlock is a worse failure than one hold-open at a station that might be Akuvox.
   - b. Refuse like a read-only station (`refused` / `capabilities_not_read`): strictly read only, but an evacuation door may stay locked
     until WisKey answers the read.
   - c. Keep a., and add an audit marker (`capabilities_not_read`) on such an emergency send so the incident log shows it was not
     verified. Small, no behaviour change; can follow a. in 2.62 if wanted.
2. **The add wizard's relay test on a site that offers the capabilities read** (item 1a). A NEW device cannot be judged before WisKey
   creates the station. The first commit refused its relay test on such a site (the installer would finish it as "camera only" and map
   the door with "reconnect" after the read).
   - a. Keep the refusal. (Recommended at the time) until WisKey exposes the provider at `confirm_device` (the round-2 recommendation); then the add wizard can
     refuse only a non-Hikvision device and the extra step goes away.
   - b. Allow the relay test of a new device and accept the gap (the round-3 review rated it Low: a system administrator in person, the
     typed phrase, the installer's own deliberate test). **Chosen by the owner.**
3. **Bulk dry run: a station not read yet** (item 4). Such a row is now an error in the dry run (`capabilities_not_read`, listed with
   "run the preview again in a few minutes") and is not planned; before, it was planned and the apply answered `not_sent` (retryable
   with "resume").    - a. Keep - the dry run says what will happen, and a re-run after the read plans the row normally. **Recommended; chosen by the owner.**
   - b. Plan the row as before and let the apply answer `not_sent`.

**Owner answers 10.12:** Q1 = a (an emergency OPEN / lock-secure at a station not read yet keeps going through; no change, the
item 3 pins stay). Q3 = a (keep the bulk dry-run flag). Q2 pending: the owner asked for an explanation; the current recommended
behaviour (a., no relay test for a new device once the capabilities read is offered) is kept meanwhile. Recorded on release/2620-all
(`docs/changes/RELEASE-2620-ALL.md`).

Still open from earlier rows (unchanged here): the WisKey entity list of an Akuvox station (review round 1 finding 10), stored HA-side
automations triggered by Home Assistant itself (round 2 question 2), the first-load moment of the screens (question 2 of section 4).

## 5. Tests

| suite | what |
|---|---|
| `smplwise_vms/backend/tests/test_akuvox_open_2620.py` (new, 12) | item 1: the add wizard's relay test of a new device goes through on a site that offered the read (pinned, owner question 2 = b: one pulse, every step audited, none denied) and on a never-offered site; the acceptance page (`capabilities_not_read`, `can_pulse` false, refusal audited `capabilities_not_read`, read-only keeps its reason, a never-offered site unchanged). Item 2: a fleet review previewed before a restart and a replacement prepared before a restart, applied after it with the station learned read only (the durable set loaded at the start, the first read failing) - refused, nothing sent; the guards see the durable set after a restart. Item 3: the pinned emergency behaviour |
| `smplwise_vms/backend/tests/test_akuvox_open_bulk_2620.py` (new, 7) | item 4: a read-only station and a station not read are listed with their reason and rows, a person's own station too, one station holding back several rows is listed once, a site without either is unchanged, `skipped_stations` unit; item 2: a job confirmed before a restart writes nothing at a station learned read only, after it |
| `smplwise_vms/backend/tests/test_akuvox_open_profiles_2620.py` (new, 5) | item 2: the profiles apply refuses a station learned read only after the preview (nothing sent, audited), refuses a station not read retryably and applies once it is read, a restart drops the review (404), a Hikvision review applies, a group that only loses a read-only station is not judged |
| `smplwise_vms/backend/tests/test_akuvox_open_doors_2620.py` (new, 7) | item 1: an automation never pulses a door of a station not read, a read-only station keeps its reason, the door opens once the station is read, a never-offered site is unchanged, the snapshot is asked once per run before the per-door transactions; the tile / release at a station not read (pinned) |
| `frontend/tests/unit-akuvox-open-2620.spec.ts` (new, node, 5) | the skipped-station line in Hebrew and English, the keys in all four languages, the wiring; the door-automation reasons; the acceptance line and its English |

## 6. Results (10.12.2026, this PC, `SW_WIRE_STRICT=1`, venv Python 3.12; exit codes checked)

| run | result |
|---|---|
| the 4 new backend files (34 tests, first commit) | 34 passed. Fail-before on a `git archive` of `v2.61.0` with the same files: 18 failed (every closed item), 16 passed (the pins: emergency, tile, restart of bulk / fleet / replacement, which already held) |
| sweep 1: every Akuvox suite (`test_akuvox_*`, incl. ratchet, writes, grants worker, rounds 2-3) + the emergency / door-engine files of the grep sweep (first 23 of 46) + `test_wire_drift_2550` + `test_wire_ratchet_2480` | 435 passed, 0 skipped, exit 0 |
| sweep 2: the rest of the grep sweep (`door_windows_engine`, `door_engine_live`, `emergency_engine`, `WiskeyProgramEngine`, `akuvox`; 23 files) + `test_gate_always_run` + `test_station_caps_2600` | 572: 567 passed, 3 skipped (the T06 findings 3-5, skipped on purpose before this row), 2 FAILED: `test_f3a_doorwin_dw03_295::test_four_hung_doors_do_not_hold_back_the_other_four` and `test_owner30_doors::test_absolute_budget_clamps_rpc_and_removes_sync_margin` - wall-clock budget tests; run alone they fail the same way on the unchanged `v2.61.0` archive (2 of 27 there too), so they are not caused by this row (a loaded PC; to be confirmed on the runner) |
| related suites: bulk people, door automation, the installer (clock, lifecycle, platform, technical), live validation, door path, profiles (+char), error-contract inventory, i18n errors (en), wire consumption / route coverage / routers b-e | 1259 passed, 0 skipped, exit 0 |
| review round 3 Hikvision probes `test_r3_c*` (private, from a `git archive` of this branch's first commit `bc09cfec2`; the probe file never entered the repo) | 26 passed, 0 skipped |
| `scripts/gen_wire_types.py` / `scripts/wire_ratchet.py` | exit 0 / exit 0 (897 unmodelled JSON routes = baseline) |
| frontend `tsc --noEmit` (`tsconfig.json`, `tsconfig.tests.json`) | exit 0, exit 0 |
| eslint on the changed frontend files | exit 0, 0 errors (the new spec file is on the ignore list - a warning only) |
| unit specs: `unit-akuvox-open-2620`, `unit-bulk-people`, `unit-followups-2610`, `unit-akuvox-readonly-2610` | 25 passed |
| unit specs: every `unit-i18n-*`, `unit-door-automation*`, `unit-wire*` | 105 passed |

Follow-up (owner question 2 = b, the new-device refusal removed), same PC and settings:

| run | result |
|---|---|
| every `test_akuvox_*` file (incl. the 4 new ones, now 31 tests) + `test_station_caps_2600` + `test_wire_drift_2550` + `test_wire_ratchet_2480` + `test_wiskey_installer_lifecycle` + `test_wiskey_installer_clock` + `test_error_contract_inventory_2490` + `test_i18n_errors_en_2520` | 308 passed, 0 skipped, exit 0 |
| `scripts/gen_wire_types.py` / `scripts/wire_ratchet.py` | exit 0 (no generated file changed) / exit 0 (897 = baseline) |
| frontend `tsc --noEmit` (both configs) | exit 0, exit 0 (no frontend file changed in the follow-up) |
| unit specs: `unit-akuvox-open-2620`, `unit-bulk-people`, `unit-followups-2610`, `unit-akuvox-readonly-2610` | 25 passed |

NOT_RUN: the browser evidence / layout / pixel specs (the bulk preview's skipped-stations block and the acceptance page's line were not
looked at in a browser); the full backend suite and the release gate; the round-3 probes and the two sweeps were not re-run after the
follow-up (it only restores three files to `v2.61.0` and changes one docstring and the wizard tests); anything on a device, the lab or WisKey (out of scope by design).
