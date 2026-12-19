# TENANTS-CARD-DEVICE-BUTTONS-2730 - "approve phone" and "lift the pause" on the resident card (Tenant Relations, 2.73)

## State and next step

| | |
|---|---|
| Branch | `pilot/TENANTS-CARD-DEVICE-BUTTONS-2730`, from `v2.71.0` (57d805184) |
| Status | **Built.** Front end only; no server change, no migration. Results of the checks: see "Tests" |
| Next step | the train merges this branch; the registry lines are at the end |

## Why

The server already had both routes (row TENANTS-GATE-2690, `routers/tenants_devices.py`) and the card had no key for either:

* `POST /tenants/cards/{id}/devices/approve` - a phone that waits for the management's approval (setting `pairing.approval`);
* `POST /tenants/cards/{id}/pairing/resume` - a number paused after three dead attempts within a day.

A phone in `pending_approval` stayed invisible: the card read the phones only when `app.devices` (active phones) was above zero, so a
number with one waiting phone showed "link not sent" and the management had nothing to press.

## What changed (all under `frontend/src`)

* `tenants/residents-card.ts`
  * **"Approve phone"** (`data-approve`) on each phone row in state `pending_approval`; **"Lift the pause"** (`data-resume`) in its own
    row ("Phone pairing: paused until ...") only while the number is paused. Neither shows otherwise.
  * Both keys are drawn only for the management (`canManage` = the screen's `can_manage`, i.e. `tenants.manage` on the building - the
    permission the server requires for each route). A reader without it sees the phones and no key (the server still answers 403/404).
  * Each key asks first (`confirmDialog`, wording says it is written to the log); cancel sends nothing.
  * The card reads the phones also for the management when the card has a number (one read of the selected card), not only when it
    counts an active phone. The phones list now shows under "link not sent / sent" too when a phone waits.
  * After approve the card fires `card-changed` (the count of paired phones changed); after the lift the pairing state is taken from the
    route's answer.
  * The paired-phones count now counts active phones only (a waiting phone is listed but not counted as paired).
* `tenants/residents-api.ts`: the device source gets `view` (phones + pairing state in one read), `approve`, `resume`; `list` stays.
* `tenants/residents-logic.ts`: `TenantPairing`, `DeviceView`, `NO_PAIRING`, `deviceKeys()` (which keys show), `instantTime()`.
* `i18n/lang/en/i18n/msg/tenants-residents.ts`: the English of the new texts (Hebrew is the key).
* Look: the module's own `.pill.mini`, `.kv`, `.dev`, `.acts`; no new CSS. The control screen does not scroll (the evidence checks it at three sizes).

## Audit

The server already writes it; nothing to add. `approve` writes `device.approved` (activity row per card of the number); a refusal writes
`device.revoked` (reason `refused`); `resume` writes `pair.resumed` (activity row per card, `attempts` in the detail) and its audit
mirror `tenants.pair.resumed` (asserted by `test_tenants_gate_attacks_2690.py`, lines 328 and 730). The screen sends no other write.

## Not in this row (open question)

* "Refuse phone" (`approve: false`) is a route the server has and the brief did not ask for; the card ends a waiting phone with the
  existing "end pairing" key (reason `management`) instead. Recommendation: add a "Refuse" key in a later row if the owner wants the
  distinct `refused` reason in the log.

## Tests

See the section "Results" (filled from the real runs).

## Results

NOT_RUN at the time of this commit: eslint, tsc, unit and the focused evidence run (3 sizes) are queued in run_heavy (one combined run). The results are added in the next commit.

## Registry lines (for the lead; `management/*.json` not edited)

* task `TENANTS-CARD-DEVICE-BUTTONS-2730`, release 2.73, branch `pilot/TENANTS-CARD-DEVICE-BUTTONS-2730`, status built; no migration.
* tests: `unit-tenants-residents-2690.spec.ts` (new case "management keys"), `evidence-tenants-residents-2690.spec.ts` (3 new cases; the "paired phones" case updated: the management now also reads a card that has a number but no paired phone).
