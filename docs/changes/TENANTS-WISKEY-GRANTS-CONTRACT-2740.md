# TENANTS-WISKEY-GRANTS-CONTRACT-2740 - the door-grants contract with WisKey (Tenant Relations 1B, train 2.74)

Branch `pilot/TENANTS-WISKEY-GRANTS-CONTRACT-2740`, cut from `origin/release/2710-all` at `6e65fd33c`. Documents, schemas, fixtures and
one test file only: no runtime module, no route, no migration, no call to WisKey, nothing that reaches a station or a door.

## State and next step

**State (18.12): the contract, its schemas and examples and the test are committed and pushed; the test file is green on the PC
(68 passed, 1 skipped - the reference validator, see Results). The single full prompt for WisKey is written outside the repository
(`C:\cloude\wiskey-releases\ARX_WISKEY_TENANT_GRANTS_CONTRACT_2026-12-18_HE.txt`); no INBOX line was added.**

Next step:
1. The lead reviews the contract and the prompt, then hands the prompt to WisKey and adds the INBOX line.
2. The lead registers the row (registry lines in the row's report; `management/*.json` were not edited here).
3. When WisKey answers the 13 questions (section 15 of the contract), a `v1` revision of the document and the schemas follows in a new
   row; the implementing row (door card, grants from the unit card, guest invitation) starts only after that.
4. Optional: run the test file once where `jsonschema` is installed, so the reference-validator check runs too (NOT_RUN here).

## Why

Phase 1B of Tenant Relations splits the doors out because WisKey has no corrected package yet. The change request
(TENANTS-1B-CR-2740, section 10.5; its public English copy `docs/changes/CR-TENANTS-1B-2740.md` is written by the SCREEN row) asks
for the contract first: how Arx asks WisKey to grant and revoke a resident's door access and to create a guest code, so the door
features can be built against fakes later without guessing.

Owner question 12 of that change request (which channel) is still open. This row is built on its recommendation (a): reuse the
existing grant channel - the owner's manual service grant inside WisKey and Arx's existing access-grant engine port - with no second
channel.

## What is in the row

| File | What |
|---|---|
| `docs/integrations/wiskey/tenants-grants-v1/TENANTS_DOOR_GRANTS_CONTRACT_V1.md` | the contract (English, generic): scope and out-of-scope (remote opening, cards, deletes), roles (Arx decides, WisKey executes and holds the codes, Arx stores no door code), channel and authority, identity (one person per card, origin mark, no write to a person Arx did not create), the ten operations, the per-operation rules (idempotency key, revision check, unknown outcome, closed refusals, rate limits), who approves, no-connection behaviour, revoke triggers, audit, stored shapes, discovery and versioning, the refusal table, acceptance tests for both sides, 13 numbered questions to WisKey |
| `smplwise_vms/backend/tests/fixtures/wiskey_tenants_grants_v1/schemas/` | 13 JSON Schemas (Draft 2020-12): `common.v1` (shared definitions), 9 wire shapes, 3 shapes Arx stores |
| `.../examples/` + `EXAMPLE_INDEX.json` | 56 examples: 24 valid, 32 refusal examples, each with the exact field it fails on |
| `.../SCHEMA_INDEX.json` | the schemas with their sha256 and whether Arx stores them |
| `.../refusal-vocabulary.v1.json` | 28 closed refusal codes, each with outcome, engine error kind, retry rule and a Hebrew and an English sentence |
| `.../operation-map.v1.json` | every contract operation mapped to the existing `access_grant_engine.Engine` methods, the WisKey commands and the Arx modules behind it; each gap names its WisKey question |
| `smplwise_vms/backend/tests/test_tenants_wiskey_contract_2740.py` | the checks below |

The ten operations: `capabilities.read`, `person.ensure`, `grant.apply`, `code.issue`, `code.rotate`, `grant.revoke`, `grant.read`,
`guest.issue`, `guest.cancel`, `entries.read`.

How the contract reuses what exists (read, not changed): the engine port and its live implementation
(`services/access_grant_engine.py`), the external-grant worker rules (`services/access_grants.py`: origin check, revoke at least once
with read-back proof, unknown outcome never re-sent), the owner-grant reader (`services/wiskey_service_grants_v3.py`), the service write
journal and metadata (`services/wiskey_service_write.py`), the revocation read (`services/wiskey_readback.py`), the visitor invitation
and its one-time code mode (`services/access_visitors.py`) and the entry watch (`services/access_entries.py`).

## Decisions taken in the row (open points recorded, not resolved silently)

1. **Where the schemas live.** The change request named `contracts/wiskey/tenants-grants-v1/`; the row's brief named `tests/fixtures`.
   The brief was followed: `smplwise_vms/backend/tests/fixtures/wiskey_tenants_grants_v1/`. Moving them is one `git mv` plus the
   paths in the test and the document.
2. **No `README_HE.md`.** The change request listed one beside the contract; the brief asked for one English document. The Hebrew
   text for WisKey is the prompt outside the repository.
3. **Guest data.** Version 1 collects no guest name or number; the code is shown once on the resident's device. (The existing visitor
   invitation sends the code to the visitor's confirmed number; for residents the minimal-data option is proposed.)
4. **One-time guest code.** WisKey has no use-counted code today (stated in `services/access_entries.py`); the contract keeps the
   window (at most two hours) as the guarantee and ends the code after the first granted entry Arx reads, best effort, as the
   existing one-time code does. Question 3 to WisKey.
5. **Personal code display.** Until WisKey answers question 1, the door card offers "new code" (rotation) only, never "show code";
   this follows the phase 1A decision that Arx stores no door code.
6. **Rate limits** are Arx-side proposals (30 person writes per minute per building, 3 code rotations per card per day, 3 live guest
   codes per unit and 10 per unit per day); WisKey's own limits are question 8.
7. **The refusal sentences** (Hebrew and English) were written in this row and are not yet reviewed by the owner.

## The checks (`test_tenants_wiskey_contract_2740.py`)

- The schemas are closed (every object `additionalProperties: false`, every field required, nulls explicit) and use only the keywords
  of the test's small Draft 2020-12 validator; an unknown keyword fails the test instead of being ignored.
- Every valid example passes its schema; every refusal example fails exactly on the field `EXAMPLE_INDEX.json` names (one test per
  example, 56).
- When `jsonschema` is installed, a reference Draft 2020-12 validator agrees (valid stays valid; a refusal fails at that field or a
  parent of it).
- Rules the schemas cannot express hold in the valid examples: `person.ensure` alone has no scope, the revoke proof is inactive with
  no doors and no code and a clean central state, a restricted read is unknown, a guest window is 15-120 minutes, a matched person was
  never written by Arx.
- The refusal vocabulary is the schema's enum, each code has a Hebrew and an English sentence without the code, and its outcome and
  retry rule agree with the engine's closed error kinds (an unknown outcome is always "fresh read, new operation").
- No shape Arx stores has a code field; the transient guest-code answer is the only shape with one and declares it.
- The operation map is complete: every method exists on `Engine` and on `WiskeyServiceEngine`, every WisKey command is in the
  published rc37 catalogue or in the Arx module that sends it, every wire schema serves an operation, every gap names a question.
- No module under `services/tenants` imports a WisKey module, the grant engine, the visitor or entry modules or an intercom module;
  no runtime module names the contract id.
- The document names every operation, schema and refusal code, and its questions are numbered from 1 (question 1: can a personal code
  be read again).
- No IP address, MAC address or private path in the public contract files.

## Results

| Check | Command (from `smplwise_vms/backend`) | Result |
|---|---|---|
| The row's test file | `C:\cloude\smplwisebms\.venv\Scripts\python.exe -m pytest tests/test_tenants_wiskey_contract_2740.py -p no:cacheprovider -rA` | **68 passed, 1 skipped** (6.9 s) |
| The skip | `test_a_reference_validator_agrees_when_it_is_installed` | **NOT_RUN**: `jsonschema` is not installed in the PC's virtual environment |
| Red first | the same file before the document existed | 3 failed (the document checks), the rest passed; a later run caught a stored-looking `credential` field in a wire shape, renamed to `code_action` |
| Fixture scan of another row | `pytest tests/test_pwclean_295.py -k historical` | 1 passed (it reads every JSON file under `tests/fixtures`) |
| Lint | `py -3.12 -m ruff check tests/test_tenants_wiskey_contract_2740.py` | All checks passed |

NOT_RUN:
- The whole backend suite and any runner lane (the runner was not used; the row adds no runtime code).
- The reference-validator check (above).
- Everything on WisKey's side: no command was sent, nothing was asked of a WisKey installation, no station or door was touched.

## Rollback

Delete the files of the table in "What is in the row". Nothing else depends on them.
