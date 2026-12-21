# TENANTS-WISKEY-GRANTS-CONTRACT-2740 - the door-grants contract with WisKey (Tenant Relations 1B, train 2.74)

Branch `pilot/TENANTS-WISKEY-GRANTS-CONTRACT-2740`, cut from `origin/release/2710-all` at `6e65fd33c` (18.12); on 19.12
`origin/release/2720-all` at `8449ef1a9` was merged in (a merge, not a rebase, so the pushed branch was never rewritten; the row adds
only new files, so there was no conflict). Documents, schemas, fixtures and one test file only: no runtime module, no route, no
migration, no call to WisKey, nothing that reaches a station or a door.

## State and next step

**State (19.12): the contract is revised and pushed on the 2.72 base. New since 18.12: the rules of every operation (idempotency key,
revision check, unknown-outcome rule, closed refusal subset, rate limits), the map from the existing channel's codes to the contract's
closed vocabulary, the capability rule for writes, and ten acceptance tests that run on the existing fake engine. The row's test
file is green on the PC (see Results). No message was sent to WisKey and no INBOX line was added; the row's report carries a proposed
text for the lead.**

Next step:
1. The lead reviews the contract and the proposed WisKey message (in the row's report; it replaces the unsent draft of 18.12 outside
   the repository), then hands it to WisKey and adds the INBOX line.
2. The lead registers the row (registry lines in the row's report; `management/*.json` were not edited here).
3. When WisKey answers the 13 questions (section 15 of the contract), a `v1` revision of the document and the schemas follows in a new
   row; the implementing row (door card, grants from the unit card, guest invitation) starts only after that, with group C of
   section 14.
4. Optional: run the test file once where `jsonschema` is installed, so the reference-validator check runs too (NOT_RUN here).

## Why

Phase 1B of Tenant Relations splits the doors out because WisKey has no corrected package yet. The change request
(TENANTS-1B-CR-2740, section 10.5; its public English copy `docs/changes/CR-TENANTS-1B-2740.md` is on the SCREEN row's branch) asks
for the contract first: how Arx asks WisKey to grant and revoke a resident's door access and to create a guest code, so the door
features can be built against fakes later without guessing.

Owner question 12 of that change request (which channel) is still open. This row is built on its recommendation (a): reuse the
existing grant channel - the owner's manual service grant inside WisKey and Arx's existing access-grant engine port - with no second
channel.

## What is in the row

| File | What |
|---|---|
| `docs/integrations/wiskey/tenants-grants-v1/TENANTS_DOOR_GRANTS_CONTRACT_V1.md` | the contract (English, generic): scope and out-of-scope (remote opening, cards, deletes), roles (Arx decides, WisKey executes and holds the codes, Arx stores no door code), channel and authority, identity (one person per card, origin mark, no write to a person Arx did not create), the ten operations, the rules for every operation and per operation (6.1 table, 6.2 refusal subsets, 6.3 the existing channel's codes), who approves, no-connection behaviour, revoke triggers, audit, stored shapes, discovery and versioning, the refusal table, acceptance tests (A: contract checks, B: AT-F1..AT-F10 on the existing fake engine, C: the implementing row, and the WisKey side), 13 numbered questions to WisKey |
| `smplwise_vms/backend/tests/fixtures/wiskey_tenants_grants_v1/schemas/` | 13 JSON Schemas (Draft 2020-12): `common.v1` (shared definitions), 9 wire shapes, 3 shapes Arx stores (unchanged on 19.12) |
| `.../examples/` + `EXAMPLE_INDEX.json` | 56 examples: 24 valid, 32 refusal examples, each with the exact field it fails on |
| `.../SCHEMA_INDEX.json` | the schemas with their sha256 and whether Arx stores them |
| `.../refusal-vocabulary.v1.json` | 28 closed refusal codes, each with outcome, engine error kind, retry rule and a Hebrew and an English sentence; since 19.12 also `from_engine_kind` and `from_service_write` (every code of the existing channel to exactly one contract code) |
| `.../operation-map.v1.json` | every contract operation mapped to the existing `access_grant_engine.Engine` methods, the WisKey commands and the Arx modules behind it; each gap names its WisKey question |
| `.../operation-rules.v1.json` (19.12) | per operation: kind, idempotency key (one per what, replay), revision check (the request field), unknown-outcome rule, closed refusal subset, Arx rate limits (keys of `capabilities.v1` limits) |
| `smplwise_vms/backend/tests/test_tenants_wiskey_contract_2740.py` | the checks below |

The ten operations: `capabilities.read`, `person.ensure`, `grant.apply`, `code.issue`, `code.rotate`, `grant.revoke`, `grant.read`,
`guest.issue`, `guest.cancel`, `entries.read`.

How the contract reuses what exists (read, not changed): the engine port and its live implementation
(`services/access_grant_engine.py`), the external-grant worker rules (`services/access_grants.py`: origin check, create journaled before
dispatch, revoke at least once with read-back proof, unknown outcome never re-sent), the owner-grant reader
(`services/wiskey_service_grants_v3.py`), the service write, its journal, commands, data fields and closed codes
(`services/wiskey_service_write.py`), the revocation read (`services/wiskey_readback.py`), the visitor invitation and its one-time code
mode (`services/access_visitors.py`), the entry watch (`services/access_entries.py`) and the fake engine (`tests/fake_wiskey.py`
`FakeAccessEngine`).

## Decisions taken in the row (open points recorded, not resolved silently)

1. **Where the schemas live.** The change request named `contracts/wiskey/tenants-grants-v1/`; the row's brief named `tests/fixtures`.
   The brief was followed: `smplwise_vms/backend/tests/fixtures/wiskey_tenants_grants_v1/`. Moving them is one `git mv` plus the
   paths in the test and the document.
2. **No `README_HE.md`.** The change request listed one beside the contract; the brief asked for one English document. The Hebrew
   text for WisKey is the proposed message in the row's report.
3. **Guest data.** Version 1 collects no guest name or number; the code is shown once on the resident's device. (The existing visitor
   invitation sends the code to the visitor's confirmed number; for residents the minimal-data option is proposed.)
4. **One-time guest code.** WisKey has no use-counted code today (stated in `services/access_entries.py`); the contract keeps the
   window (at most two hours) as the guarantee and ends the code after the first granted entry Arx reads, best effort, as the
   existing one-time code does. Question 3 to WisKey.
5. **Personal code display.** Until WisKey answers question 1, the door card offers "new code" (rotation) only, never "show code";
   this follows the phase 1A decision that Arx stores no door code.
6. **Rate limits** are Arx-side proposals (30 person writes per minute per building, 3 code rotations per card per day, 3 live guest
   codes per unit and 10 per unit per day, 1 entry read per card per minute); a revoke and a guest cancel are never held back by Arx.
   WisKey's own limits are question 8.
7. **The refusal sentences** (Hebrew and English) were written in this row and are not yet reviewed by the owner.
8. **(19.12) The employee number.** The 18.12 text said Arx writes its own `x` + 12 hex value. The current external-grant worker
   (`access_grants.py`, `_ensure_link`) leaves it out of the create and stores the nine digits WisKey generates; the contract now
   follows the worker (the older link-table comment in migration 0107 still names the Arx-written form - a stale comment, not changed
   here). Three examples carry a nine-digit value now.
9. **(19.12) The existing channel's codes.** The service write answers 16 closed codes and the engine 7 error kinds; each maps to one
   contract code (`refusal-vocabulary.v1.json`). Two choices are cautious by design and named here: an engine refusal whose WisKey code
   is not mapped is `contract_mismatch` (unknown: fresh read, new operation), and `service_write_capacity` is `rate_limited`.
10. **(19.12) Per-operation refusal subsets.** Each operation lists the codes it can answer; every one of the 28 codes is reachable from
    at least one operation. A revoke and a guest cancel never answer `feature_off` or `restore_review_required` (switching a feature off
    and a restore are revoke triggers, not reasons to keep access).
11. **(19.12) Committee door eligibility.** For `phase1b.door = committee`, a suspended membership ends door eligibility like an
    ended one; the change request now suspends a membership on a phone change and after a restore (its security review F1, F3).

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
- (19.12) Every operation has the five rules; reads carry no write-only code; every write carries the idempotency key, the service
  write's codes and the unknown-outcome code; a code write's replay never carries the code; a revoke is never rate-limited by Arx nor
  blocked by a switch; every code and every limit is used; the request schemas carry the named key and revision fields; the
  document's 6.1 table and 6.2 lists match the JSON exactly.
- (19.12) The channel map is complete against `access_grant_engine.ERROR_KINDS` and `wiskey_service_write.REFUSAL_CODES` (imported,
  so a new code there fails the test) and never turns an unknown into a refusal.
- (19.12) A capabilities answer offers a write only under an active grant naming its service-write commands; the grant names only
  service-write commands and data fields.
- (19.12) AT-F1..AT-F10 on `FakeAccessEngine` with the real `central_revoked` / `revocation_proven`: lifecycle with proof, a moved
  revision, an unknown that landed and one that did not, a revoke still pending centrally and one with an unreadable central state, a
  restricted read, a person missing in WisKey, an unreachable WisKey, a code conflict, a guest code and its cancel. Every request,
  answer and stored shape is built from the examples and checked against its schema; the code the fake generated never appears in a
  projected or stored shape. The document's AT-F table names each test.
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
| The row's test file (18.12, base 2710) | `C:\cloude\smplwisebms\.venv\Scripts\python.exe -m pytest tests/test_tenants_wiskey_contract_2740.py -p no:cacheprovider -rA` | 68 passed, 1 skipped |
| The row's test file and lint (19.12, base 2720, one `run_heavy.sh` job) | `bash .../run_heavy.sh bash -c 'py -3.12 -m ruff check tests/test_tenants_wiskey_contract_2740.py; .venv python -m pytest tests/test_tenants_wiskey_contract_2740.py -p no:cacheprovider -rA'` | ruff: All checks passed; pytest: **84 passed, 1 skipped** (30.2 s) |
| The skip | `test_a_reference_validator_agrees_when_it_is_installed` | **NOT_RUN**: `jsonschema` is not installed in the PC's virtual environment |
| Red checks (19.12) | a scratch script outside the repository: seven mutations of the rules, the code map, the document and a capabilities example, each run against the matching test, the file restored after each | 6 of 7 red at first; the missed one (a write with no Arx rate limit) led to a new assertion, after which it is red too (7 of 7) |
| Earlier direct runs (19.12) | the same pytest command without the queue, while editing | 84 passed, 1 skipped; `-k five_rules` 1 passed after the new assertion |

NOT_RUN:
- The whole backend suite and any runner lane (the runner is off on 19.12 and was not contacted; the row adds no runtime code). If the
  lead wants the row's file on the runner before the 2.74 gate: `cd smplwise_vms/backend && python -m pytest
  tests/test_tenants_wiskey_contract_2740.py -p no:cacheprovider -o tmp_path_retention_policy=failed -o tmp_path_retention_count=1 -rA`.
- The reference-validator check (above).
- Everything on WisKey's side: no command was sent, nothing was asked of a WisKey installation, no station or door was touched.

## Rollback

Delete the files of the table in "What is in the row". Nothing else depends on them.
