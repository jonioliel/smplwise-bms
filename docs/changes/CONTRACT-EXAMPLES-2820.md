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

**A contradiction, recorded and not resolved.** The specification (`MASTER_SPEC_HE.md`, the table of roles, and `docs/security/HA_IDENTITY_RBAC_HE.md`) names the role "מנהל מערכת VMS". The
product (`roles.json`, and so the screens) names it "מנהל מערכת". Neither was changed (decision of the coordinator, 2026-12-25); the owner will be asked. The example is compared with the
product, so it has the product's name until then.

The seven fit their schemas as they were.

## 4. Four schemas were behind the code

**Closed by `CONTRACT-SCHEMAS-CATCH-UP-2820.md`:** the four now follow the server, and the gaps against the specification are listed there. What follows is the state before it.

The schemas are design documents of September, closed (`additionalProperties: false`), and the server has moved on. An example cannot fit both, and this row does not change models:

| Schema | What the server does |
| --- | --- |
| `playback-session` | also answers `playback_end_at`, `username`, `bytes_down`, `seconds`, and at times `moved_to_next_segment`, `clock_change_note` (`wire/playback.py`) |
| `map-anchor` | also answers `floor_id`, `label`, `updated_at`, the coverage, `label_pos`, `level_id`, `mount_height_m`, `tilt_deg` (`wire/anchors.py`) |
| `event-envelope` | also sends types that the list does not have, such as `heartbeat` and `structure_changed`; `/me/ws` sends no `received_at` |
| `rbac-binding` | answers `subject_kind` and `subject_id`, not a `subject` object (`wire/access_groups.py`) |

`plan` (1.0) is not read by the code: the plans use `plan_geometry` v1 and v2, which have tests of their own.

`CONTRACT-SCHEMAS-CATCH-UP-2820` brings the four up to the server, unless the server is the one that departs from the specification. It was checked before any schema was changed, and in three of
the four it does. No change request that allows it was found. The schemas were therefore left as they are, until it is decided which side is right:

| | `MASTER_SPEC_HE.md` | The server |
| --- | --- | --- |
| Live messages | chapter 32: `entity_state_changed`, `event_added`, `camera_health_changed`, `session_state_changed`, `job_progress`, `plan_published` | sends the first two and types of its own. The other four are sent nowhere (`camera_health_changed` and `plan_published` are sent since `MAP-LIVE-STATE-2820.md`) |
| Scope of a role | security chapter 5: installation, site, building, floor, camera, entity, case | refuses entity and case (`BindingBody`), and has `access_control_station` besides |
| Playback session | chapter 24: also `source_start` and `transport` | answers neither |
| Map anchor | chapter on the data model: normalized place, kind, target, plan version, effective period | has them all, and more. Nothing departs |

Nobody reads the four schemas while the product runs. `services/playback.py` and `wire/playback.py` name one in a comment; `contracts/openapi.core-design.json`, which ADR-015 keeps as history,
refers to `playback-session` and `map-anchor`; `PACKAGE_MANIFEST.json` lists the digests of the kit as it was delivered and no script checks it.
