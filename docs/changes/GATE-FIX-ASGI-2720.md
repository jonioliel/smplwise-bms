# GATE-FIX-ASGI-2720 - the ASGI WisKey test world answers Home Assistant's read-only config probe (2.72 gate, RELEASE-2720-TRAIN)

## State and next step

- Branch `pilot/GATE-FIX-ASGI-2720`, cut from `origin/release/2720-all` @ `bc0652bb2`. One commit, test-only.
- Fixed: the four failures of the 2.72 full gate at `bc0652bb2`, all in `tests/test_asgi_wiskey_295.py`, all at
  `assert world.refused == []` with `['http GET ha.local']`.
- Next: merge into `release/2720-all`; the targeted re-run of the gate (the file below) on the runner - NOT_RUN here.

## 1. The cause

The 2.72 train carries MIRROR-BIND-ON-START-2720: `main.py` binds `automations.MIRROR` and `schedules.MIRROR` to the app's database at
start-up, before `ha_sync.SYNC.start`. That is the intended fix of that row: the session's first connect now does the full pull.

In `test_asgi_wiskey_295.py` the full application runs its real lifespan with Home Assistant configured (`ha_url`, a token) and a fake
Home Assistant WebSocket session that reaches `connected`. On that connect `HaSync._automations_start("connect")` calls
`MIRROR.pull(None, "connect")`. Before the train the mirror was unbound at that point and the pull answered
`{"skipped": "feature_disabled"}` without a read. Now it is bound, the feature is on by default (`automations.enabled` = `true`), the
fake entity registry holds no automation, script or scene, so the pull asks the config API with an id that cannot exist
(`Mirror._probe`): `GET <ha_url>/api/config/automation/config/arx_probe_not_an_item` through `ha_client.get_config_item` (sync httpx).
The test's network guard answered only go2rtc's host and recorded every other HTTP request as refused.

Traced on the PC with a diagnostic plugin (stack of the request): `ThreadPoolExecutor worker -> automations.Mirror.pull (probe) ->
Mirror._probe -> automation_transport.HaTransport.rest_config -> ha_client.get_config_item -> httpx.Client.get`.

Why only this file: it is the only backend test that combines (1) the real lifespan start-up (`main.py` binds the mirrors), (2) Home
Assistant configured with a fake WebSocket session that connects (so `_automations_start` runs), (3) no automation in the fake registry
(so the pull takes the probe path) and (4) a strict guard that records every refused HTTP request and asserts the list is empty. The
other lifespan tests either do not connect a Home Assistant session, install a fake automations transport
(`automations_fixture.py`, `test_mirror_bind_on_start.py`), or do not record refused requests.

## 2. Product or test

Test. The probe is the existing CR-017 behaviour of every session connect (`Mirror.pull` -> `_probe` when no item has a config id); it
is read-only, it runs in the executor (it does not block the start-up or the event loop), a failure is recorded as the mirror's
`last_error` and keeps the cache, and it already ran in every published version once any automations / schedules request had bound the
mirror. MIRROR-BIND-ON-START-2720 only makes it run from the first connect, which is the point of that row. Nothing to change in the
product.

## 3. The change

`smplwise_vms/backend/tests/test_asgi_wiskey_295.py` only:
- `World.install`: a helper `ha_config_read` answers exactly `GET <HA_URL>/api/config/<automation|script|scene>/config/<id>` (the
  world's Home Assistant, by scheme, host and port) with Home Assistant's own answer for an unknown id, 404
  `{"message": "Resource not found"}`, and records the path in `World.ha_config_reads`. Both the sync and the async httpx handlers ask it
  before refusing.
- Any other request (another method, another Home Assistant path, any other host) is still refused and recorded.
  `assert world.refused == []` is unchanged in all four tests.
- The module docstring's list of fakes names the new answer and why.

No product file, no migration, no setting.

## 4. Tests (PC, Python 3.12, direct pytest from `smplwise_vms/backend`)

- RED at `bc0652bb2` (before the change): the four tests -
  `test_full_app_lifecycle_media_and_talk_with_downlink_leaves_no_task_socket_thread_or_timer`,
  `test_rbac_per_role_on_the_descriptor_the_talk_and_the_live_socket`, `test_station_scope_and_a_station_deny`,
  `test_listen_only_uses_original_signed_provider_and_joins_without_uplink` - 4 failed, each at `world.refused` with the same
  `http GET ha.local` (same as the gate's `backend_retry.log`).
- GREEN after the change: `tests/test_asgi_wiskey_295.py` whole file - 28 passed, 0 failed.
- GREEN, the neighbours of MIRROR-BIND-ON-START-2720 (through `run_heavy.sh`, one run): `tests/test_automations_*.py` (10 files),
  `tests/test_schedule*.py` (14), `tests/test_door_automation_295.py`, `tests/test_mirror_bind_on_start.py`,
  `tests/test_maintenance_215.py`, `tests/test_maintenance_215b.py` (no `test_main*.py` exists; the start-up binding's own test is
  `test_mirror_bind_on_start.py`) - 30 files, 2121 passed, 0 failed, 0 skipped (counted from the progress line: the repository's
  `addopts = "-q"` plus `-q` hides the summary line; no failure section was printed).
- `ruff check tests/test_asgi_wiskey_295.py` (py -3.12, ruff 0.17.5) - all checks passed.

NOT_RUN:
- The runner's targeted gate re-run of `tests/test_asgi_wiskey_295.py` at this branch's head (the lead), e.g.
  `pytest -q tests/test_asgi_wiskey_295.py -o tmp_path_retention_policy=failed -o tmp_path_retention_count=1` from
  `smplwise_vms/backend` in the gate's environment.
- The full backend suite (not run on the PC by rule).
