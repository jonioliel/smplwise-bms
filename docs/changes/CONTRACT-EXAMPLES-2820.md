# CONTRACT-EXAMPLES-2820 - every example of the contract fits its model

Release 2.82, on `pilot/TRIAL-2820`. Tests and one word in an example. No code, no schema, no migration, no setting, no text on a screen.

## 1. What was missing

`contracts/examples` holds 12 files. Seven of them were compared with nothing: `entity-action`, `event-envelope`, `ha-identity`, `map-anchor`, `plan`, `playback-session`, `rbac-binding`.
Nothing noticed a new example without a test either.

## 2. What is there now

`smplwise_vms/backend/tests/test_contract_examples_2820.py`, one file, one process, no server and no database:

- `CHECKS` names the model of every example. An example without a line fails, and so does a line without an example.
- Where the code has the model, the example is compared with the code: the customer forms, the resident's bills, the presence values, the role catalogue and `entity-action` (`ActionBody`).
- The seven are compared with the JSON schema of the same name in `contracts/schemas`, which is what `contracts/README.md` pairs them with. The schema checker is in the test, because
  `jsonschema` is not installed everywhere and a skipped test tells nothing. A keyword it does not know fails.
- Every example is also damaged on purpose, and must then be refused.

## 3. What was corrected

One example did not fit: `role-catalog.design.json` called `system_admin` "מנהל מערכת VMS", and `roles.json` calls it "מנהל מערכת". The example follows the code.
`MASTER_SPEC_HE.md` and `docs/security/HA_IDENTITY_RBAC_HE.md` still have the longer name; they were not changed here.

The seven fit their schemas as they were.

## 4. Open: four schemas are behind the code

The schemas are design documents of September, closed (`additionalProperties: false`), and the server has moved on. An example cannot fit both, and this row does not change models:

| Schema | What the server does |
| --- | --- |
| `playback-session` | also answers `playback_end_at`, `username`, `bytes_down`, `seconds`, and at times `moved_to_next_segment`, `clock_change_note` (`wire/playback.py`) |
| `map-anchor` | also answers `floor_id`, `label`, `updated_at`, the coverage, `label_pos`, `level_id`, `mount_height_m`, `tilt_deg` (`wire/anchors.py`) |
| `event-envelope` | also sends types that the list does not have, such as `heartbeat` and `structure_changed` |
| `rbac-binding` | answers `subject_kind` and `subject_id`, not a `subject` object (`wire/access_groups.py`) |

`plan` (1.0) is not read by the code: the plans use `plan_geometry` v1 and v2, which have tests of their own.
Either the four schemas are brought up to the server, or they are marked as history. That is a decision for a row of its own.
