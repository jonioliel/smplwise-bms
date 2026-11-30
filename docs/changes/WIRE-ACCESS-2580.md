# WIRE-ACCESS-2580 - the access-control, intercom and WisKey screens on the generated wire types (review FE2-14)

Base: `origin/release/2570-train` (`9e6ba5902`). Branch `pilot/WIRE-ACCESS-2580`. For 2.58 (not the 2.57 train).
Source: FIX-FE2-2570's report (`docs/changes/FIX-FE2-2570.md`, FE2-14: "moving the access-control / intercom / WisKey clients to the
generated types and modelling the door release routes is left as a recommendation").

## What changed

| Part | Change |
|---|---|
| Backend (additive, ADR-015) | `smplwise/wire/access_control_door.py`: `AccessControlDoorRelease`, the response model of `POST /intercom/stations/{station_id}/release` (the one JSON route of `routers/access_control_door.py` without a model). Both transports' answers key for key, in the order the route builds them: the interim transport's feed keys (`state`, `configured`, `last_error`, `fetched_at`, `sync`) are optional (absent - never null - on the signed transport); `release`, `command_id`, `door_request_id`, `note` always. Nothing in the answer changes; no physical behaviour changes. `wire_ratchet`: `access_control_door` 1 -> 0 (baseline not lowered here, per the ratchet's own rule). |
| Generated | `frontend/src/api/generated/wire-access-control-door.ts` (new family, `gen_wire_types`). |
| `api/wire-fit.ts` (new) | A compile-time comparison: `WireFit<Server, Client>` is `true` when every field the client type reads is sent by the server's generated type as typed, else `{ wire_drift: '<path>: <what>' }`; `WireFits<[...]>` fails `tsc` on any entry that is not `true`. Drift = a key the client requires and the server never sends, a key the server may leave out but the client calls always present, a null the client does not allow, another kind of value. Not drift: a server `unknown` (the client narrows it), a client literal union over a server `string` / `number`, index signatures. |
| The clients | Each access-control / intercom / WisKey client declares `export type WireContract = WireFits<[...]>` with one entry per route it calls (keyed by the generated `<Family>Routes['METHOD /api/v1/...']`, so a renamed route fails too): `intercom.ts`, `intercom-calls.ts`, `intercom-ops.ts`, `station-media.ts`, `station-listen.ts`, `station-ops.ts`, `station-people.ts`, `bulk-people.ts`, `wa-installed.ts`, `door-tech.ts`, `installer.ts`, `access-diag.ts`, `access-events.ts`, `access-grants.ts`, `access-messaging.ts`, `access-people.ts`, `access-profiles.ts`, `access-schedules.ts`, `access-stations.ts`, `access-status.ts`, `access-writes.ts`, `wiskey-managed.ts`, `wiskey-pairing.ts`, `wiskey-switches.ts`, `wiskey-triage.ts`, `wiskey-validation.ts`, `wiskey-visits.ts`. The hand types stay where they narrow on purpose (states, older-server optionals); the door release reply is now the generated type itself. |
| Guard FE2-14 | `tests/unit-fix-fe2-2570.spec.ts` `NOT_IMPORTED_BASELINE` 46 -> 21: the 25 access / intercom / WisKey families are imported now. Left: `wire-access-station-permissions` and `wire-wiskey-lineage` - no screen calls those routes (nothing to compare). |

## Drift found and fixed

Each drift is a `WireContract` entry that failed `tsc` before the fix and passes after (runner, `tsc --noEmit -p tsconfig.json`), plus
the file checks of `tests/unit-wire-access-2580.spec.ts`. None changes what a screen shows: the screens already coped (they did not read the
field, or read it with a fallback); the client types now say what the server sends.

| Route | Drift (before) | Fix |
|---|---|---|
| `POST /intercom/stations/{id}/release` | No model: the hand type said `state` / `configured` / `last_error` / `fetched_at` always present (the signed transport sends none of them) and had no `door_request_id`. | The backend model (above); `api/intercom.ts` `IntercomReleaseReply` = the generated `AccessControlDoorRelease`. Backend test before: 2 failed of 3 (ImportError); after: 3 passed. |
| `POST /intercom/people/{id}/card-capture`, `POST /intercom/card-capture/{id}/cancel`, `.../confirm` | `$.fetched_at: may be absent` (the client said always present). | `FetchedMaybe<...>`: `fetched_at?` on the three capture replies only (the people writes keep it required - the server always sends it there). No screen reads it. |
| `GET /wiskey/managed` (and the switch / adopt answers) | `$.job.steps[].state` / `.code` may be absent or null, `.at` may be null; `$.job.plan` / `started_at` / `origin` / `risk_accepted` / `storage_restored` may be null. | `ManagedStep` / `ManagedJob` say so. `screens/system-security-wiskey-managed.ts`: the step icon gets `s?.state ?? undefined` (a null state shows the same "pending" clock as before). |

Reported by the first, stricter comparison and NOT drift (the checker was narrowed, see `api/wire-fit.ts`): optional client keys the
server's model of that route never sends (shared head types - `fresh`, `sync`, the three WisKey visit capabilities share one type), and
client tagged unions (`DisplayZone`, the operations summary part, a grant request's `approval`) against the server's single flattened
model - for those only the keys every member requires are compared.

## Tests (real results)

All on the runner (slot B; `~/work/p2580_wireacc` = this branch, `~/work/p2580_wireacc_base` = the train head `57e454601` at the time (the branch's base
`9e6ba5902` plus other rows; none touches these files) with the new test files copied in for the BEFORE runs). Final checks at `52fad694d` (the tree of `46e141323`).

| What | BEFORE (base) | AFTER (this branch) |
|---|---|---|
| `tsc --noEmit -p tsconfig.json` with the contracts | the drift entries above fail (runs at `02a1f8d3f`: capture `fetched_at` x3; `edacaf375`: the managed job; the first run `aaac24413`, before the checker was narrowed: 13 files) | exit 0 |
| Backend `tests/test_wire_access_2580.py` | 2 failed of 3 (`ImportError: cannot import name 'access_control_door'`); the third - the interim answer's keys - passes on the base too: the answer did not change | 3 passed |
| Backend door / intercom files (`test_intercom`, `test_wiskey_door_signed`, `test_wiskey_door_gate`, `test_security_review_wxd_fixes`, `test_mfa_stepup_gates_2490`, `test_wire_ratchet_2480`, `test_fix_server_clock_2560`, `test_routers_table_2440`) under `SW_WIRE_STRICT=1` | - | 271 passed (a first round had 5 failures: the fake feed's `sync: {}` did not fit a typed `sync`; `sync` is now passed through as `unknown`) |
| Backend `test_wire_routers_*.py`, `test_wire_consumption_2450.py` (run `gen_wire_types --check`) | - | 418 passed |
| `scripts/gen_wire_types.py --check` | - | exit 0 |
| `scripts/wire_ratchet.py` | - | ok; 896 unmodelled (baseline 897; `access_control_door` 1 -> 0, baseline left for the lead's `--ratchet`) |
| `npm run typecheck` (tests; includes the `@ts-expect-error` cases of `unit-wire-access-2580.spec.ts`: the comparison still finds each kind of drift) | - | exit 0 |
| `npm run lint` | - | exit 0 |
| `unused-exports --enforce` | - | exit 1 - only `TariffForm`, `TariffEditPlan` (`src/electricity/tariff-edit.ts`, on the train, not this row); nothing of this row |
| Node unit specs of the area (59 files: access / intercom / WisKey / door / station / grant / visit / bulk / installer / triage / pairing / validation / managed / switches, `unit-fix-fe2-2570`, `unit-wire-access-2580`) | `unit-wire-access-2580.spec.ts`: 4 failed of 4 (no contract, no generated door family, the old capture / managed types); `unit-fix-fe2-2570.spec.ts` FE2-14 with the shrunk list: failed ("a new generated family nobody imports") | 591 passed, 4 skipped |

NOT_RUN: the full node unit lane, the page-unit lane, the evidence / layout / pixel suites, the full backend suite, a production build, any
browser run against the real app or the lab. No look changed (no pixel baselines, no compare page).
