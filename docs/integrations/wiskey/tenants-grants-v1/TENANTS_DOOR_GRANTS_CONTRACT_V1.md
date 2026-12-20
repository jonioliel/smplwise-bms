# Tenants door grants - the contract with WisKey, version 1 (`arx-tenants-door-grants.v1`)

Status: **PROPOSED by Arx, 2026-12-18; revised 2026-12-19 (per-operation rules, the map from the existing channel's codes,
acceptance tests on the existing fake engine). Not accepted or published by WisKey. No runtime code.** Row
`TENANTS-WISKEY-GRANTS-CONTRACT-2740` (Tenant Relations phase 1B without doors, train 2.74). Nothing in this contract has run against
a WisKey, a station or a door (NOT_RUN). The schemas, examples and checks live in
`smplwise_vms/backend/tests/fixtures/wiskey_tenants_grants_v1/` and `smplwise_vms/backend/tests/test_tenants_wiskey_contract_2740.py`.

Open owner decision: question 12 of the phase 1B change request (which channel). This contract is written on its recommendation:
**reuse the existing grant channel** - the owner's manual service grant inside WisKey and Arx's existing access-grant engine port. If the
owner picks a separate channel instead, sections 3 and 5 change; the rest stays.

## 1. Purpose and scope

A resident card in the Tenants module (one person in one unit) can be given door access: a personal code for chosen doors, within a
validity and optional daily hours. A resident can create a one-time guest code for the building's visitor entrance. The management can
see a resident's entries in the resident file. This document fixes how Arx asks WisKey for each of these, what WisKey answers, and what
happens when anything is unclear, refused or unreachable.

In version 1:
- resident door access: grant, change of scope, personal code (issue and rotate), revoke with proof, read of the state;
- one-time guest code for the visitor entrance, at most two hours;
- read of a resident's entry history.

Out of version 1:
- **remote opening** (a door release from the app or from Arx) - no operation exists for it here;
- physical access cards for residents (the manual service grant does not cover card writes; see question 5);
- deleting a WisKey person (a person stays until a manual delete in WisKey, as for external grants);
- anything for a WisKey person that Arx did not create.

Owner settings that gate the features (already stored in the Tenants settings since 2.69, no effect until the implementing row):
`phase1b.door` (`off` / `chosen` / `committee`, per building) and `phase1b.guests` (per building). Both are off by default.

## 2. Roles

- **Arx decides.** Who may enter, which doors, when, and when access ends are Arx decisions, made by people with Arx permissions or by
  Arx's own revoke triggers (section 9).
- **WisKey executes and holds the codes.** WisKey stores the person, the door map, the validity, the timing and the personal code, and
  pushes them to the stations. WisKey is the single source of a door code.
- **Arx stores no door code.** Not the value, not a hash, not its length. A code exists in Arx only inside the one call that hands it
  to the resident (the existing rule of the external grants: generated, written with a revision check, handed over, dropped). The
  stored shapes (section 11) have no code field, and a test enforces it.

## 3. Channel and authority

- **One channel.** Every write goes through Arx's existing access-grant engine port (`smplwise/services/access_grant_engine.py`,
  class `Engine`, live implementation `WiskeyServiceEngine`) and the service write path it already uses (the owner-granted service
  write, `smplwise/services/wiskey_service_write.py`). No second connection, no new command family, no tenant-specific actor.
- **The owner's authority.** WisKey admits a service write only under the home-system owner's manual service grant (v3), given and
  withdrawn by the owner in WisKey's own screen. WisKey re-checks that grant on **every** write. Arx only reads it
  (`service_grants/current_v3`) to decide whether a write may be attempted at all; Arx never creates, widens or renews it.
- **Arx's authority.** Arx role-based access control decides each action (section 7). The service write carries who decided it (the
  existing attribution metadata: service actor, grant reference, operation id, the approver's permission revision). Client flags never
  grant anything.

## 4. Identity

- **One WisKey person per resident card.** A card that holds several units still has one person; the door map is the union the
  management decided.
- **Origin mark.** Every link records its origin: `created_from_arx` (Arx created the person; Arx's employee number on it) or
  `matched` (the person existed in WisKey before). **Arx writes only to persons it created.** A matched person is read only: Arx may
  read its state and entries; scope, code and revoke for it are done in WisKey's own screen (`person_not_created_by_arx`).
- **Employee number.** As on the existing external-grant path, the create leaves it out, WisKey generates one (nine digits) and Arx
  stores it as returned and never sends it on an update; it is what the entry history is filtered by. A matched person's employee
  number is not stored.
- **Category.** A resident is permanent, neither staff nor a visitor or contractor. Which WisKey category to use is question 2. A guest
  is a `visitor` whose responsible person names the resident (how WisKey can tie the two is question 12).
- **Display name.** At most 32 characters, the card's name as the management wrote it. WisKey shows it in its own screen and its event
  log; Arx's entry history page drops names.

## 5. Operations

| Operation | What | Request schema | Answer schema | Existing port methods | WisKey commands |
|---|---|---|---|---|---|
| `capabilities.read` | what the installed WisKey offers for this contract | - | `capabilities.v1.schema.json` | none (the owner-grant reader) | `service_grants/current_v3` |
| `person.ensure` | create the card's person (inert) or confirm the link | `grant-apply-request.v1.schema.json` | `grant-state.v1.schema.json` | `create_person`, `get_person` | `users/create`, `users/get` |
| `grant.apply` | set the scope: doors, validity, daily hours, active | `grant-apply-request.v1.schema.json` | `grant-state.v1.schema.json` | `get_person`, `apply` | `users/get`, `users/update` |
| `code.issue` | the first personal code | `grant-apply-request.v1.schema.json` | `grant-state.v1.schema.json` | `pin_generate`, `apply` | `users/pin_generate`, `users/update` |
| `code.rotate` | a new personal code replacing the old one | `grant-apply-request.v1.schema.json` | `grant-state.v1.schema.json` | `pin_generate`, `apply` | `users/pin_generate`, `users/update` |
| `grant.revoke` | end the card's access, with read-back proof | `grant-revoke-request.v1.schema.json` | `grant-state.v1.schema.json` | `strip`, `get_person`, `revocation_pending` | `users/update`, `users/get`, `users/access_state_v2` |
| `grant.read` | a fresh read of the person | - | `grant-state.v1.schema.json` | `get_person`, `revocation_pending` | `users/get`, `users/access_state_v2` |
| `guest.issue` | a one-time guest code for the visitor entrance | `guest-code-request.v1.schema.json` | `guest-code-issued.v1.schema.json` | `create_person`, `apply`, `pin_generate` | `users/create`, `users/update`, `users/pin_generate` |
| `guest.cancel` | end a guest code early | `guest-code-cancel.v1.schema.json` | `grant-state.v1.schema.json` | `strip`, `get_person`, `revocation_pending` | `users/update`, `users/get` |
| `entries.read` | one page of the card's entries | - | `entry-history-page.v1.schema.json` | none (the existing event read) | `events/list` |

Every operation can also answer `refusal.v1.schema.json`. The full mapping, with the Arx modules behind each line and the WisKey
question that decides each gap, is `operation-map.v1.json`; a test checks that every method named exists on the port and every command
is in WisKey's published catalogue or in the Arx module that already sends it.

### 5.1 `person.ensure`
Creates the person **inactive**, with a default validity and no doors (the external-grant create shape), or - when the card already has
a link - reads it. A lost create answer is journaled before dispatch and decided by the journal: never a second create for the same card
while one is unresolved. The create carries an Arx reference in `access_purpose` (ids only, never a name or a unit number), so a person
whose create answer was lost can be recognised. The answer is a fresh read.

### 5.2 `grant.apply`
One revision-checked write of the complete scope: the door map (station and lock relays 1 or 2, explicit, never "all"), `valid_from`,
`valid_until` (UTC instants), optional daily hours read in the installation's IANA zone (never a fixed offset), and `active`. A narrowing
replaces the complete personal overrides map (stations to drop are denied, every other entry is kept); the scope is "pushed" only after
a fresh read proves the whole scope, timing policy included. A widening is a new decision (section 7).

### 5.3 `code.issue` and `code.rotate`
WisKey generates the code (`users/pin_generate`, six digits); Arx writes it to the person in one revision-checked write and hands it to
the resident once, in the resident's app or by the existing delivery channel, then drops it. The old code stops working with the same
write (rotation). Whether the resident can see an existing code again depends on question 1; until it is answered the door card offers
only "new code" (rotation), never "show code".

### 5.4 `grant.revoke`
One revision-checked revoke-all write: no groups, no personal overrides, inactive, code cleared. Revocation is at least once: the grant
stays `revoking` until **one fresh read** shows the person inactive with no doors and no code, **and** the central access state at that
same revision shows no pending revocation (`verified_clean`). The central state is never promoted to physical proof
(`physical_proof` is always `unknown`). A WisKey `user_not_found` is not proof of absence.

### 5.5 `grant.read`
A fresh `users/get` plus, when available, the central access state. A restricted or redacted read is **unknown**, never known-empty
(`scope_known: false`, `pin_configured: null`).

### 5.6 `guest.issue`
Built on the existing visitor invitation (`smplwise/services/access_visitors.py`) and its one-time code mode: a `visitor` person whose
responsible person names the resident, doors = the building's stations flagged "visitor entrance" only, a window of 15 to 120 minutes,
`max_uses` 1. The code is shown once on the resident's device (`guest-code-issued.v1.schema.json`, the only shape that carries a code;
it is transient). Version 1 collects **no guest name or number**. If WisKey has no use-counted code (question 3) the window is the
guarantee, `max_uses_enforced` is false, and Arx ends the code after the first granted entry it reads (the existing entry watch,
`smplwise/services/access_entries.py`) - best effort: a second entry can still work in between, and the screen says so.

### 5.7 `guest.cancel`
The same revoke-all write and proof as `grant.revoke`, for the guest's person.

### 5.8 `entries.read`
The existing event read (`events/list`), filtered to the linked person's employee number, paged with a cursor. The page carries ids,
instants, station, relay, result and authentication kind only: no name, no card number (not even masked), no employee number.

## 6. Rules for every operation

| Rule | What it means |
|---|---|
| Idempotency key | Every write carries an `operation_id` (16-64 safe characters). The same id with the same request is never dispatched twice: the recorded state is returned. The same id with a different request is `service_operation_conflict`. A new attempt after a refusal or a proven not-sent is a **new** id, after a fresh read. A replay of a write that carried a code never carries the code again. |
| Revision check | Every write to an existing person names the person revision it was decided on (`expected_revision`). A changed person is `revision_conflict`: read again, decide again. |
| Unknown outcome | No answer, an unclear answer or an answer that does not match the contract is **unknown**, never "not done". It is never re-sent. The person is held (`outcome_pending`) until a fresh read or the write's status read settles it. |
| One write in flight | At most one write per person at a time. |
| Closed refusals | Only the codes of section 13, and per operation only those of section 6.2. Every code of the existing channel maps to one contract code (section 6.3); an unknown WisKey code is treated as unknown, not as a refusal. |
| No blind replay | Nothing physical is queued for later. A decision whose write was not sent is re-decided against a fresh read when WisKey is back. |
| Rate limits (Arx side, proposed) | person writes 30 per minute per building; code rotations 3 per card per day; guest codes 3 live per unit and 10 per unit per day; entry reads 1 per card per minute (cached). Revokes are never held back by Arx limits. WisKey's own limits are question 8. |

### 6.1 Per operation

The machine-readable form is `operation-rules.v1.json`; a test keeps it, the request schemas and this table in step.

| Operation | Kind | Idempotency key (one per) | Revision check | Unknown outcome | Arx rate limit |
|---|---|---|---|---|---|
| `capabilities.read` | read | none (a read) | none | `offer_nothing`: no clean read, no operation offered | none |
| `person.ensure` | write | `operation_id`, one per card link attempt, journaled before dispatch | `/person/expected_revision` when linking an existing person; a create has none | `journal_decides`: the create journal decides, never a second create | `person_writes_per_minute`, per building |
| `grant.apply` | write | `operation_id`, one per decided scope | `/person/expected_revision`, the read the scope was decided on | `hold_and_read`: hold the person, a fresh read settles it, never re-sent | `person_writes_per_minute`, per building; a narrowing is never held back |
| `code.issue` | write | `operation_id`, one per first-code decision; a replay never carries the code | `/person/expected_revision` | `hold_and_read_code_never_shown` | `person_writes_per_minute`, once per grant |
| `code.rotate` | write | `operation_id`, one per rotation request; a replay never carries the code | `/person/expected_revision` | `hold_and_read_code_never_shown` | `code_rotations_per_card_per_day` and `person_writes_per_minute` |
| `grant.revoke` | write | `operation_id`, one per revoke attempt (at least once) | `/expected_revision` | `stay_revoking_and_read`: a new revoke, new id, if the read is not clean | none: never held back by Arx |
| `grant.read` | read | none (a read) | none (it gives the next write's revision) | `unknown_never_empty` | none: one fresh read per decision |
| `guest.issue` | write | `operation_id`, one per resident request; the same id never makes a second guest and never shows the code again | none in the request: the scope and code write is checked against the revision the guest's own create returned | `treat_as_live_then_cancel`: the code is never shown, the guest counts as live until a read ends it | `guest_codes_live_per_unit`, `guest_codes_per_unit_per_day` |
| `guest.cancel` | write | `operation_id`, one per cancel attempt (at least once) | none in the request: the visitor person's revision from the fresh read in the same operation | `stay_revoking_and_read` | none: never held back by Arx |
| `entries.read` | read | none (a read) | none (cursor) | `unknown_never_empty` | `entries_reads_per_card_per_minute`; a second read inside the minute is served from the last page |

The rate-limit names are the keys of `limits` in `capabilities.v1.schema.json`; the proposed values are in section 6. A WisKey limit is
answered `rate_limited` on any write, a revoke included; a revoke so held stays `revoking` until the next attempt.

### 6.2 Refusals per operation

Each operation answers only the codes listed for it (a closed subset of section 13). A revoke and a guest cancel are never refused
for a feature switch or a restore review: switching a feature off and a restore are revoke triggers (section 9).

- `capabilities.read` (3): `connection_unavailable`, `timeout`, `contract_mismatch`.
- `person.ensure` (18): `feature_off`, `capability_missing`, `service_grant_required`, `service_grant_denied`, `service_grant_expired`,
  `service_target_denied`, `service_field_denied`, `user_not_found`, `revision_conflict`, `outcome_pending`, `service_operation_conflict`,
  `service_write_outcome_unknown`, `rate_limited`, `approval_required`, `connection_unavailable`, `timeout`, `contract_mismatch`,
  `restore_review_required`.
- `grant.apply` (23): `feature_off`, `capability_missing`, `service_grant_required`, `service_grant_denied`, `service_grant_expired`,
  `service_target_denied`, `service_field_denied`, `person_not_created_by_arx`, `user_not_found`, `revision_conflict`, `outcome_pending`,
  `service_operation_conflict`, `service_write_outcome_unknown`, `rate_limited`, `approval_required`, `station_read_only`,
  `invalid_validity`, `invalid_assignments`, `unmanaged_lock`, `connection_unavailable`, `timeout`, `contract_mismatch`,
  `restore_review_required`.
- `code.issue` (20): `feature_off`, `capability_missing`, `service_grant_required`, `service_grant_denied`, `service_grant_expired`,
  `service_target_denied`, `service_field_denied`, `person_not_created_by_arx`, `user_not_found`, `revision_conflict`, `pin_conflict`,
  `outcome_pending`, `service_operation_conflict`, `service_write_outcome_unknown`, `rate_limited`, `approval_required`,
  `connection_unavailable`, `timeout`, `contract_mismatch`, `restore_review_required`.
- `code.rotate` (20): `feature_off`, `capability_missing`, `service_grant_required`, `service_grant_denied`, `service_grant_expired`,
  `service_target_denied`, `service_field_denied`, `person_not_created_by_arx`, `user_not_found`, `revision_conflict`, `pin_conflict`,
  `outcome_pending`, `service_operation_conflict`, `service_write_outcome_unknown`, `rate_limited`, `approval_required`,
  `connection_unavailable`, `timeout`, `contract_mismatch`, `restore_review_required`.
- `grant.revoke` (17): `capability_missing`, `service_grant_required`, `service_grant_denied`, `service_grant_expired`,
  `service_target_denied`, `service_field_denied`, `person_not_created_by_arx`, `user_not_found`, `revision_conflict`, `outcome_pending`,
  `service_operation_conflict`, `service_write_outcome_unknown`, `rate_limited`, `approval_required`, `connection_unavailable`, `timeout`,
  `contract_mismatch`.
- `grant.read` (5): `capability_missing`, `user_not_found`, `connection_unavailable`, `timeout`, `contract_mismatch`.
- `guest.issue` (23): `feature_off`, `capability_missing`, `service_grant_required`, `service_grant_denied`, `service_grant_expired`,
  `service_target_denied`, `service_field_denied`, `revision_conflict`, `pin_conflict`, `service_operation_conflict`,
  `service_write_outcome_unknown`, `rate_limited`, `approval_required`, `station_read_only`, `invalid_validity`, `connection_unavailable`,
  `timeout`, `contract_mismatch`, `restore_review_required`, `guest_window_too_long`, `guest_quota_exceeded`, `guest_door_not_lobby`,
  `host_access_inactive`.
- `guest.cancel` (16): `capability_missing`, `service_grant_required`, `service_grant_denied`, `service_grant_expired`,
  `service_target_denied`, `service_field_denied`, `user_not_found`, `revision_conflict`, `outcome_pending`, `service_operation_conflict`,
  `service_write_outcome_unknown`, `rate_limited`, `approval_required`, `connection_unavailable`, `timeout`, `contract_mismatch`.
- `entries.read` (4): `capability_missing`, `connection_unavailable`, `timeout`, `contract_mismatch`.

### 6.3 Codes of the existing channel

Arx reaches WisKey only through the existing engine port and service write (section 3), so every code those can answer maps to exactly
one contract code (`from_engine_kind` and `from_service_write` in `refusal-vocabulary.v1.json`). A refused engine call whose WisKey code
is not mapped is `contract_mismatch` (unknown). The map may make an answer more cautious, never less: it never turns an unknown outcome
into a refusal or a not-sent.

| Existing code | Contract code |
|---|---|
| engine `not_found` | `user_not_found` |
| engine `revision_conflict` | `revision_conflict` |
| engine `pin_conflict` | `pin_conflict` |
| engine `not_sent` | `connection_unavailable` |
| engine `unknown` | `service_write_outcome_unknown` |
| engine `refused` (code not mapped below) | `contract_mismatch` |
| engine `not_permitted` | `capability_missing` |
| service write `Unauthorized`, `service_actor_mismatch` | `service_grant_denied` |
| service write `invalid_fields` | `contract_mismatch` |
| service write `service_write_source_unavailable` | `connection_unavailable` |
| service write `service_grant_required`, `service_grant_denied`, `service_grant_expired`, `service_target_denied`, `service_field_denied`, `revision_conflict`, `service_operation_conflict` | the same code |
| service write `service_origin_or_request_already_recorded` | `service_operation_conflict` |
| service write `service_write_capacity` | `rate_limited` |
| service write `service_write_outcome_unknown`, `service_write_commit_mismatch`, `service_write_repository_changed` | `service_write_outcome_unknown` |

## 7. Who approves

| Action | Arx side | WisKey side |
|---|---|---|
| Resident door access (grant, widening) | An operator who holds the building's tenants door permission (named by the implementing row) **and** the existing station-scoped grant permission on every station of the scope. Re-checked on every permission change; an approver who lost authority ends the grant (`approver_lost_authority`). | The owner's manual service grant, re-checked on every write. WisKey's own dual approval (`approval_required`) is respected, never bypassed. |
| Narrowing, code rotation | The same operator, or the resident for a rotation of his own code (within the limit). | As above. |
| Guest code | The resident, from an approved device, inside the envelope the management set: `phase1b.guests` on for the building, the resident's own access active, visitor entrance only, at most two hours, within the limits. Outside the envelope: not available in version 1. | As above. |
| Revoke, guest cancel | The management at any time; the system on every trigger of section 9; the resident for his own guest codes. A revoke never waits for an approval. | As above. |

A resident never grants himself or anybody else door access beyond a guest code. The committee has no door authority in version 1.

## 8. When there is no connection

| Link down | What happens |
|---|---|
| Arx to WisKey, before sending | `connection_unavailable` (`not_sent`): the decision stays in Arx (`approved` / `provisioning` / `revoking`); the worker tries again later with a fresh read and a new operation id. A guest code is refused at once - never issued late. |
| Arx to WisKey, after sending | Unknown outcome (section 6): hold the person, settle by a fresh read. |
| WisKey to a station | WisKey's own synchronisation. Arx shows the central state and never claims physical proof. A revoke stays `revoking` until the central state is clean (question 6). The validity window is the backstop: every resident grant has a finite `valid_until` (proposal: a rolling 90 days renewed while the card stays live, question 10) and a guest code ends with its window. |
| Resident to Arx | No write is kept on the phone for later; the app needs the network for every door action. |

## 9. When Arx must revoke

Closed list (`revoke_reason` in `common.v1.schema.json`): `card_removed`, `phone_changed`, `moved_out`, `tenancy_ended` (a tenant's end
date), `module_off` (the Tenants module switched off), `door_feature_off` (`phase1b.door` off for the building),
`door_eligibility_ended` (`chosen` and the card is no longer chosen, or `committee` and the card's committee membership is no longer
live - ended, or suspended: a manager's suspension, a phone change and a restore all suspend a membership, change request
CR-TENANTS-1B-2740 section 6), `privacy_erasure` (when the erasure runs, not when it is requested), `restored_from_backup`, `manual`,
`approver_lost_authority`, `wiskey_person_missing`.

A trigger moves the grant to `revoking` in the same transaction as its cause; the WisKey write follows from the worker, never inside
that transaction, and is never held back by an Arx limit, a feature switch or a restore review. `phone_changed` revokes even when the card
keeps its unit: a new number may be another person. A WisKey `user_not_found` on a linked person is `wiskey_person_missing`: the grant
ends in Arx, and the absence is not taken as proof that no access remains.

Guest codes end on (`guest_end_reason`): `window_ended`, `single_entry_used`, `host_access_ended`, `guest_feature_off`, `module_off`,
`cancelled_by_resident`, `cancelled_by_management`, `restored_from_backup`, `privacy_erasure`.

After a **restore** from backup: every guest code is revoked; every resident link goes to `restore_review`, no write is made until a
fresh read, and a grant whose WisKey state does not match Arx's restored record is revoked and needs a new decision
(`restore_review_required`). A link id from one installation proves nothing in another.

## 10. Audit

- Arx: one closed activity word per decision and per outcome in the Tenants activity log, and the installation audit row in the same
  transaction for every grant, rotation, revoke and guest code. Ids, states, instants and refusal codes only - never a code, a name or
  a phone number.
- WisKey: the existing service write metadata (service actor, grant reference and revision, operation id, target revision) on every
  write, so WisKey's own audit shows which Arx decision caused it.
- Entry history reads are logged as reads of the resident file (who looked, when), like other file reads.

## 11. What Arx stores

| Shape | Schema | Holds |
|---|---|---|
| Link | `stored-door-link.v1.schema.json` | card, WisKey person id, origin, Arx's employee number, state, last pushed revision |
| Grant | `stored-door-grant.v1.schema.json` | card, scope, state, pushed / needs push, code **state** and when a code was issued, approver, end reason |
| Guest code | `stored-guest-code.v1.schema.json` | host card and unit, window, `max_uses`, state, first entry, end reason |

None of them has a code field (enforced). The transient `guest-code-issued.v1.schema.json` is the only shape with a code, declared with
`x-transient-secret`; it is never stored, logged, audited or put in an error.

## 12. Capability discovery and versioning

- Arx reads the owner's grant (`service_grants/current_v3`) and WisKey's capabilities on the current connection before offering any
  operation; `capabilities.v1.schema.json` is what Arx derives from them. An operation whose commands or fields the grant does not
  cover is not offered (`capability_missing`), with the reason shown; nothing is sent.
- A write operation is offered only while the owner's grant is `active` and its service-write commands (the subset of its WisKey
  commands in section 5 that the service write carries: `users/create`, `users/update`, `users/pin_generate`, `users/temporary_cancel`)
  are all in the grant's `commands`. The reads (`capabilities.read`, `grant.read`, `entries.read`) need no service grant. A test checks
  every valid capabilities example against this rule.
- `code_readback` and `guest.max_uses_enforced` stay `false` until WisKey states otherwise, in its capabilities or in its answer to
  questions 1, 3 and 13; Arx never turns them `true` on its own guess.
- Answers are read closed: an unexpected key, value or type is `contract_mismatch` (unknown), never a guess.
- Version rule: every object of `v1` is closed, so any new field and any change of meaning is `v2`, advertised beside `v1` until both
  sides have moved. Neither side sends a `v2` shape to a reader that did not advertise it.

## 13. Refusal vocabulary

Closed; the sentences (Hebrew and English, never the code) are in `refusal-vocabulary.v1.json`. Outcome: `not_sent` (proven nothing
left Arx), `refused` (a verified refusal), `unknown`. Retry: `no`, `fresh_read_new_operation`, `later_new_operation`,
`after_owner_action`, `after_management_action`.

| Code | Outcome | Retry |
|---|---|---|
| `feature_off` | not_sent | after management action |
| `capability_missing` | not_sent | no |
| `service_grant_required` | not_sent | after owner action |
| `service_grant_denied` | refused | after owner action |
| `service_grant_expired` | refused | after owner action |
| `service_target_denied` | refused | no |
| `service_field_denied` | refused | after owner action |
| `person_not_created_by_arx` | not_sent | no |
| `user_not_found` | refused | fresh read, new operation |
| `revision_conflict` | refused | fresh read, new operation |
| `pin_conflict` | refused | fresh read, new operation |
| `outcome_pending` | not_sent | fresh read, new operation |
| `service_write_outcome_unknown` | unknown | fresh read, new operation |
| `timeout` | unknown | fresh read, new operation |
| `connection_unavailable` | not_sent | later, new operation |
| `rate_limited` | refused | later, new operation |
| `approval_required` | refused | after owner action |
| `station_read_only` | refused | no |
| `invalid_validity` | refused | no |
| `invalid_assignments` | refused | no |
| `unmanaged_lock` | refused | after management action |
| `service_operation_conflict` | refused | no |
| `contract_mismatch` | unknown | fresh read, new operation |
| `restore_review_required` | not_sent | after management action |
| `guest_window_too_long` | not_sent | no |
| `guest_quota_exceeded` | not_sent | later, new operation |
| `guest_door_not_lobby` | not_sent | no |
| `host_access_inactive` | not_sent | no |

## 14. Acceptance tests

Arx side, on fakes only - never a station or a door. Three groups:

**A. The contract checks of this row** (`test_tenants_wiskey_contract_2740.py`): schemas closed, every example where it belongs, the
vocabulary closed and bilingual, the per-operation rules complete, the channel's codes mapped, no stored code field, the operation map
complete, capabilities offering writes only under an active grant, no Tenants module importing WisKey or the engine.

**B. Run in this row on the existing fake engine** (`tests/fake_wiskey.py` `FakeAccessEngine`, with the real predicates of
`access_grant_engine`: `central_revoked`, `revocation_proven`). Each answer is projected to the contract's shapes and checked against
the schemas; the code the fake generates never appears in a projected or stored shape. A test named `test_at_f<n>_...` exists for each.

| Id | What is shown |
|---|---|
| AT-F1 | Lifecycle: `person.ensure` creates the person inert (inactive, no doors), `grant.apply`, `code.issue`, `code.rotate`, `grant.revoke`; the revoke is `verified_clean` only on one fresh read plus a clean central state at that revision. |
| AT-F2 | A write on a revision that moved in WisKey's own screen is `revision_conflict` and saves nothing; after a fresh read a new operation lands. |
| AT-F3 | A write that landed and answered unknown is `service_write_outcome_unknown`; the fresh read shows it landed, and a blind re-send would be refused by the revision check, so nothing is saved twice. |
| AT-F4 | A write that did not land and answered unknown: the fresh read shows the old revision, and a new operation (a new id) lands. |
| AT-F5 | A revoke whose central state is still pending is `pending`, not proven; once the stations take it, `verified_clean`. With the central state unreadable it stays `revoked_unverified`, never proven. |
| AT-F6 | A restricted read is unknown, never known-empty (`scope_known` false, `pin_configured` null, `revocation` unknown), also after a revoke. |
| AT-F7 | A person deleted in WisKey is `user_not_found`, and its absence is never a revoke proof. |
| AT-F8 | An unreachable WisKey is `connection_unavailable` (not sent); nothing changed. |
| AT-F9 | A code conflict is `pin_conflict` and saves nothing; a new code under a new operation lands. |
| AT-F10 | A guest: a visitor person for the visitor entrance only, a 60-minute window, one code write; the transient answer is the only shape with the code; the stored guest code has none; `guest.cancel` is proven like a revoke. |

The replay and conflict rules of the idempotency key are the existing service-write journal's and are covered by its own tests
(`tests/test_wiskey_mac_adopt_298.py`: a lost receipt is never replayed, a code lives only in the original reply).

**C. In the implementing row** (they need Arx's own tables and worker): an unknown outcome never re-sent by the worker; a matched person
never written; every trigger of section 9 moving the grant to `revoking` in the same transaction as its cause; restore leaving every
link in review; a guest code refused outside its envelope, ended after its first entry, and never stored; every refusal shown by its
sentence, never by its code.

WisKey side - to be run by WisKey on its own test benches:
1. The same `operation_id` with the same request returns the recorded result and dispatches nothing; with a different request it is
   `service_operation_conflict`.
2. A stale `expected_revision` is `revision_conflict`, nothing saved.
3. The revoke-all write under the manual service grant leaves the person inactive, without doors and code, and the central state
   clean at that revision.
4. No read answer and no error ever carries an existing code.
5. A write to a person outside the grant is `service_target_denied`; a field outside it is `service_field_denied`.
6. A guest code stops working at the end of its window on a station that was offline during the window's end (question 10).
7. If a use-counted code exists: a second entry with a one-time code is denied (question 3).

## 15. Questions to WisKey

1. Can an existing personal code be read again (by whom, through which command), or is it handed over only once, in the answer of
   `users/pin_generate`? The answer decides whether the resident's door card can "show code" or only "new code".
2. Which access category fits a permanent resident (not staff, not a visitor or contractor)? Will WisKey add one, or should Arx use an
   existing category with a marked purpose?
3. Is a use-counted code (one entry) possible on the stations? If not, do you agree with the fallback of section 5.6 (a window of at
   most two hours, ended after the first granted entry Arx reads)?
4. Does the manual owner service grant cover every field the writes here need - the door map, the complete personal overrides map and
   the groups of the revoke-all write, and clearing the code? The service-write data fields Arx knows include `assignments` and `pin`
   but not `permission_overrides` or `group_ids`, and `users/temporary_cancel` keeps the credential, so it is not a revoke on its own.
   If the grant does not cover them, how is a revoke done under that grant?
5. Will card writes (add and remove a resident's access card) join the service grant? Until then cards stay in WisKey's own screen.
6. Is `users/access_state_v2` available on the current release for these persons, how long after a revoke does an online station show
   clean, and what does the state show for a station that is offline?
7. Can `events/list` filter by employee number and page by cursor, how long are entries kept, and can the answer leave out the
   person's name for this reader?
8. What rate limits does WisKey apply to service writes, and per what (connection, person, station)?
9. How long does WisKey keep a service write's record for its status read, and is an unknown outcome always settled by that status read
   or by `users/get`?
10. Does a station enforce `valid_until` by itself while it is offline from WisKey? Is a rolling validity (90 days, renewed while the
    card stays live) acceptable to you?
11. When the owner turns on dual approval in WisKey, are service writes under the manual grant refused (`approval_required`) or held?
12. Can a guest person's responsible person be the resident's person, and does WisKey end that guest by itself when the resident's
    person is deactivated?
13. Will WisKey advertise this contract in its capabilities (code read-back, use-counted guest code, limits), or should Arx derive them
    from the release version?

## 16. Files

- This document.
- `smplwise_vms/backend/tests/fixtures/wiskey_tenants_grants_v1/`: `schemas/` (13 schemas, `common.v1.schema.json` holds the shared
  definitions), `examples/` (valid and refusal examples), `EXAMPLE_INDEX.json` (schema, expected result and the exact failing field of
  each example), `SCHEMA_INDEX.json` (digests), `refusal-vocabulary.v1.json` (with the channel-code maps), `operation-map.v1.json`,
  `operation-rules.v1.json`.
- `smplwise_vms/backend/tests/test_tenants_wiskey_contract_2740.py`.
- Change note: `docs/changes/TENANTS-WISKEY-GRANTS-CONTRACT-2740.md`.
