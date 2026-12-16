# PERSON-VALIDUNTIL-2670 - the people editor's answer declared `valid_until` a required string; a permanent person has none

## State and next step
- **State:** fixed in the response models (no route, service or payload change); red (`63004af73`) then green (`f50bcce53`) on the
  PC (section 5). Branch `pilot/PERSON-VALIDUNTIL-2670`, cut from `origin/release/2670-all` at `5b6464cdf`.
- **Next step:** the lead merges it into the 2.67 train. A follow-up row for three proven drifts outside access control is proposed in
  section 6 (not fixed here).

Source: the lab read of 16.12 (2.64.1). The add-on log of 15.12 14:30 local had one `ERROR`:
`smplwise.wire: response contract drift in AccessControlPeoplePersonEditorPerson: valid_until: string_type (the answer is sent as the
route built it)`. No site, WisKey, recorder or home system was touched for this row. All data in the tests is invented.

## 1. Where
- Model: `smplwise_vms/backend/smplwise/wire/access_control_people.py`, `AccessControlPeoplePersonEditorPerson.valid_until: str`.
- Route: `GET /api/v1/intercom/people/{user_id}/editor` (`routers/access_control_people.person_editor`): WisKey `users/get` ->
  `intercom_writes.project_editor` (-> `intercom_sync.project_person_editor` -> `project_person`) -> `view_editor_person`.
- `project_person` sets `valid_until` to WisKey's value when it is a string, else null, and null when WisKey withholds the access fields.

## 2. Is null a real value? Yes: "no end date" (or "not shown")
- WisKey keeps no end date for a permanent person. Only a visitor or a contractor needs one (WisKey's `guest_responsible_required` /
  `invalid_validity`, quoted in `services/access_control_core.PersonData`).
- The add-on's own draft model allows it: `valid_from` / `valid_until` are `str | None` and must be null together
  (`PersonData._rules`: "valid_from and valid_until go together"). The client says the same: frontend `api/intercom.ts`, "`valid_from` /
  `valid_until` both null = permanent", and its editor type reads `valid_until: string | null`.
- R3-03: when WisKey marks the access fields withheld (`redacted_fields` has `access`), the projection shows the validity as null.
- WIRE-DRIFT-2550 already fixed the same field in the read models (`AccessControlReadsPeoplePeopleRecord`, `AccessControlReadsPersonPerson`).
- Root cause: the editor models were written from recorded test answers (RESPONSE-MODELS-E-2480), and every person in the test directory
  had an end date (`tests/fixtures/wiskey_rc37/people_directory.json`: all five `2027-01-01`). So `valid_until` came out as a required
  string, while `valid_from` (null in the same samples) came out as `Any`. The source is right; the model is wrong.

## 3. Still present on `origin/release/2670-all`?
Yes. At `5b6464cdf` the model still reads `valid_until: str` (line 83), and so do the update answer (line 217) and the three write
answers below. The lab's log line will come back for the next permanent person opened in the editor.

## 4. The fix (models only, additive per ADR-015)
The lab log names only the FIRST failing field of an object, so the same real-shaped payloads were also checked for other fields of the
same objects (as WIRE-DRIFT-2550 did); the few found are listed with their reason. The same pattern - a person's validity date that the projection can leave empty, declared a required string - was searched for in every
wire model (`grep` of `valid_until` / `valid_from` / `muted_until` typed `str`, then each source read). Changed:

| Model (file) | Route(s) | Field(s) -> nullable | Why null |
|---|---|---|---|
| `AccessControlPeoplePersonEditorPerson` (access_control_people) | GET `.../people/{id}/editor` | `valid_until` | the lab case |
| `AccessControlPeoplePersonUpdatePerson` (access_control_people) | PUT `.../people/{id}` | `valid_until` | same projection |
| `AccessControlWritesPersonArchivePerson` (access_control_writes) | archive, active, cards add | `valid_until`; `responsible_person`, `access_purpose` | same projection; the two texts are null when WisKey withholds the access fields (the editor model already said so) |
| `AccessControlWritesPersonUnarchivePerson` (access_control_writes) | unarchive, temporary cancel, cards remove | `valid_until`; `responsible_person`, `access_purpose` | as above |
| `AccessControlWritesPersonPhotoSetPerson` (access_control_writes) | PUT photo | `valid_until`; `responsible_person`, `access_purpose` | as above |
| `AccessControlDiagDiagScenarioScenarioPerson` (access_control_diag) | GET `/access-control/diag/scenario` | `valid_until` | the person label (WisKey's compare `left`) of a permanent person |
| `AccessControlDiagDiagCompareCompareLeft` (access_control_diag) | GET `/access-control/diag/compare` | `valid_until` (was `str = None`) | same label |
| `AccessControlDiagDiagLifecycleLifecycleWithoutCredential` (access_control_diag) | GET `/access-control/diag/lifecycle` | `valid_until` | the list holds active people of every category: staff have no end date |
| `AccessControlDiagDiagScenarioScenarioObservedTiming` (access_control_diag) | GET `/access-control/diag/scenario` | `valid_from`, `valid_until`, `checked_at`, `mode`, `interval_contains_target` | no readback (`status: unavailable`), or a permanent person's readback without a window (rc37 `timing_readbacks`); `mode` and `interval_contains_target` are null in the same "no readback" answer |
| `AccessControlDiagDiagScenarioScenarioObserved` (access_control_diag) | GET `/access-control/diag/scenario` | `last_sync_at` | a station that never synced the person (rc37: `last_sync_at: null`) |

Not changed (checked, not proven nullable):
- `AccessControlPeoplePersonCreatePerson`, the read models, `access_control_capture`: already `str | None`.
- `access_grants.py` (`valid_from` / `valid_until` of a grant): the columns are `TEXT NOT NULL` with `CHECK (valid_until > valid_from)`
  (migration 0107).
- `AccessControlDiagDiagLifecycleLifecycleExpiration.valid_until`: a row there is a person who loses access in the window, so it has an end.
- `AccessWiskeyVisitsVisitsVisitsItem.valid_from` / `valid_until`: a WisKey visit is a visitor or contractor window; nothing shows an
  empty one. Left as is (listed in section 6 as unproven).
- `GeneratorMuted.muted_until`: the mute route computes the end time; never null.

The frontend reads every field above as nullable already (`api/intercom.ts`, `api/access-diag.ts`), so the compile-time comparison
(`api/wire-fit.ts`) gains no entry. The generated TypeScript files were rewritten by `scripts/gen_wire_types.py`.

## 5. Tests (PC, through `run_heavy.sh`)
New `smplwise_vms/backend/tests/test_person_validuntil_2670.py` - the payloads built by the real projections (the rc37 person record
through `intercom_writes.project_editor` + `view_editor_person`; the diagnostics answers through `wiskey_access_diag`), validated under
`SW_WIRE_STRICT=1`, plus two end-to-end tests against the stateful fake WisKey (`wx` of `test_intercom_writes_s11.py`): the editor read
and the update, and archive / restore / switch on, of a person without an end date.

| Run | Result |
|---|---|
| new file (26 tests), OLD models (red, commit `63004af73`) | 16 failed, 10 passed. Every failure is a `string_type` / `bool_type` on a field listed in section 4 (the guards that passed: a person with an end date x 6 models, the create answer x 2, a full readback, the client's nullability) |
| new file, fixed models (green) | 26 passed, 0 failed, exit 0 |
| `python scripts/gen_wire_types.py --check` (after the rewrite) | exit 0 |
| `python scripts/wire_ratchet.py` | exit 0 (892 unmodelled = baseline 892) |
| `ruff check` on the three wire files and the new test | All checks passed |
| neighbors, one file per process, with the fix: `test_wire_drift_2550` (15), `test_access_control_wire` (23), `test_access_writes_wire` (3), `test_person_projection_parity_2440` (179), `test_wiskey_access_diag` (18), `test_intercom_writes_s11` (41) | 279 passed, 0 failed, 0 skipped, each exit 0 |
| frontend `npx tsc --noEmit -p tsconfig.json` (the WireFit entries of `api/intercom.ts`, `api/access-writes.ts`, `api/access-diag.ts`) | exit 0, no error |

Full backend suite, Playwright: NOT_RUN on the PC (the gate runs them; no client file changed besides the generated types, whose
changed fields the client already reads as nullable). (The project's pytest setup prints no count line; the counts are the `PASSED`
lines of `-rA`.)

## 6. Proposed follow-up (found by the same search, NOT fixed here: outside access control)
A wider name-based search (every date-named field typed `str` whose column is nullable in every table that has it) gave 35 candidates; most
are answers to an action that sets the time. Three are proven by reading the code, each a nullable time in a list or a status read:
1. `wire/ha.py` `HaEntity` (GET `/ha/entities/{id}`): `state_seen_at: str` and `state: str`. `ha_sync.apply_registry` inserts an
   entity HA lists in its registry before any state arrives (a disabled entity) with both NULL; the list model `HaEntitiesEntity` (same
   `entity_row`) already has `str | None`, and the client type reads both as nullable.
2. `wire/automations.py` `AutomationsRunsItem.finished_at`, `AutomationsRun.finished_at` / `duration_ms`: an automation still running
   (a delay, a wait) has `timestamp.finish: null` in HA's trace; `automation_trace` passes it as null.
3. `wire/wiskey_managed.py` `WiskeyManagedManagedJob.finished_at` (and the upgrade / rollback job models): a job is created with
   `finished_at: None` (`services/wiskey_managed` lines 974 / 981) and shown while it runs; the client reads it as nullable.
Recommended: one small row (models only, a red test each, like this one). Unproven, left alone: the visits window above.

## 7. Open questions
None.
