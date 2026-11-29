# WIRE-ACCESS-2580 - the access-control, intercom and WisKey screens on the generated wire types (review FE2-14)

Base: `origin/release/2570-train` (`9e6ba5902`). Branch `pilot/WIRE-ACCESS-2580`. For 2.58 (not the 2.57 train).
Source: FIX-FE2-2570's report (`docs/changes/FIX-FE2-2570.md`, FE2-14: "moving the access-control / intercom / WisKey clients to the
generated types and modelling the door release routes is left as a recommendation").

## What changed

| Part | Change |
|---|---|
| Backend (additive, ADR-015) | `smplwise/wire/access_control_door.py`: `AccessControlDoorRelease`, the response model of `POST /intercom/stations/{station_id}/release` (the one JSON route of `routers/access_control_door.py` without a model). Both transports' answers key for key, in the order the route builds them: the interim transport's feed keys (`state`, `configured`, `last_error`, `fetched_at`, `sync`) are optional (absent - never null - on the signed transport); `release`, `command_id`, `door_request_id`, `note` always. Nothing in the answer changes; no physical behaviour changes. `wire_ratchet`: `access_control_door` 1 -> 0 (baseline not lowered here, per the ratchet's own rule). |
| Generated | `frontend/src/api/generated/wire-access-control-door.ts` (new family, `gen_wire_types`). |
| `api/wire-fit.ts` (new) | A compile-time comparison: `WireFit<Server, Client>` is `true` when every field the client type reads is sent by the server's generated type as typed, else `{ wire_drift: '<path>: <what>' }`; `WireFits<[...]>` fails `tsc` on any entry that is not `true`. Drift = a key the server never sends, a key the server may leave out but the client calls always present, a null the client does not allow, another kind of value. Not drift: a server `unknown` (the client narrows it), a client literal union over a server `string` / `number`, index signatures. |
| The clients | Each access-control / intercom / WisKey client declares `export type WireContract = WireFits<[...]>` with one entry per route it calls (keyed by the generated `<Family>Routes['METHOD /api/v1/...']`, so a renamed route fails too): `intercom.ts`, `intercom-calls.ts`, `intercom-ops.ts`, `station-media.ts`, `station-listen.ts`, `station-ops.ts`, `station-people.ts`, `bulk-people.ts`, `wa-installed.ts`, `door-tech.ts`, `installer.ts`, `access-diag.ts`, `access-events.ts`, `access-grants.ts`, `access-messaging.ts`, `access-people.ts`, `access-profiles.ts`, `access-schedules.ts`, `access-stations.ts`, `access-status.ts`, `access-writes.ts`, `wiskey-managed.ts`, `wiskey-pairing.ts`, `wiskey-switches.ts`, `wiskey-triage.ts`, `wiskey-validation.ts`, `wiskey-visits.ts`. The hand types stay where they narrow on purpose (states, older-server optionals); the door release reply is now the generated type itself. |
| Guard FE2-14 | `tests/unit-fix-fe2-2570.spec.ts` `NOT_IMPORTED_BASELINE` 46 -> 21: the 25 access / intercom / WisKey families are imported now. Left: `wire-access-station-permissions` and `wire-wiskey-lineage` - no screen calls those routes (nothing to compare). |

## Drift found and fixed

DRIFT_TABLE

## Tests (real results)

TESTS_TABLE
