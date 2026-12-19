# DEVICES-MOCK-VIEWPORTS - the mocked devices fixture group runs evidence-devices on the tablet and the phone as well as the desktop

## State and next step (18.12)

**Stands:** one data line changed on `pilot/DEVICES-MOCK-VIEWPORTS-2720` (from `origin/release/2710-all`, `6e65fd33c`):
`frontend/tests/fixtures/fixture_specs.json`, group `devices`, `evidence-devices.spec.ts` now lists `["desktop", "tablet", "mobile"]`
(`gate` stays `false`). No product file, no gate engine file (`scripts/gate/*`), no pixel baseline changed. The consumers of the JSON
(`scripts/fixture_job.py`, `scripts/gate/release_gate.py`) read the `projects` list generically, so no engine change and no re-install of
the gate on the runner is needed; no `selftest_*` of the gate reads this file (grep), so none was run.

**Not green yet:** on the PC the spec is NOT clean on all three sizes. Four tests are red (section 2); the 4xx-action-route test is red on
all three sizes, so it is a regression of the product or the fixture since 2.66, not a viewport problem. Do not merge the list change as
a "passes on three projects" proof until the lead has run the runner lane and decided about section 2.

**Next step:** the lead runs the group on the runner (section 4) and decides on the findings.

## 1. Change

`"evidence-devices.spec.ts": {"gate": false, "projects": ["desktop"]}` -> `{"gate": false, "projects": ["desktop", "tablet", "mobile"]}`.
JSON parses (checked). `tsc --noEmit` clean, `eslint tests/evidence-devices.spec.ts` clean (both through `run_heavy.sh`).

## 2. Results on the PC (18.12, build of this branch's tree, `vite build` + `vite preview`, the real `devices_fake_ha.py` backend, empty data dir, `SW_LIVE=1 SW_DEVICES_FIXTURE=1`, `--retries=0`, through `run_heavy.sh`)

| run | projects | passed | failed | skipped |
|---|---|---|---|---|
| desktop, `--workers=2` (the config pins one worker with SW_LIVE, so effectively one) | desktop | 41 | 1 | 1 |
| tablet + phone, `--workers=2` | tablet, mobile | 53 | 23 | 10 |
| tablet + phone, `--workers=1` | tablet, mobile | 72 | 4 | 10 |
| desktop, only the 4xx test, `--workers=1` | desktop | (rerun, same test red again; the other 7 matched tests passed) | 1 | 0 |

**The `--workers=2` run of tablet + phone is not valid evidence.** The spec changes installation-wide settings (`home.screen`, the
building layout, bindings), and with two workers the two projects run at the same time against ONE backend and trample each other (23
failures, none of them a product fault). The config already pins `workers: 1` when `SW_LIVE=1`; the lead's `--workers=2` overrides it.
Use one worker per backend (as DEVICES-LIVE-REDS-2670 did: desktop group and tablet+phone group side by side, two backends).

The four red tests of the valid run (`--workers=1`):

1. `through the REAL action route (fixture bridge): a 4xx answer rolls the control back with the reason` (line 930) - **red on desktop,
   tablet and phone.** After the operator's binding is deleted the page ends on "no devices.read permission" and the toggle is detached
   (`element is not stable` / `detached from the DOM`), so the click never reaches the action route. DEVICES-LIVE-REDS-2670 had it green
   on all three sizes on 15-16.12, so it broke between 2.66 and 2.71. The test swallows `/me/ws` so the page keeps its stale view; some
   other path now re-reads `/me` (or re-mounts the screen) after the revoke. Root cause NOT found (see section 3). Not fixed.
2. tablet: `the building screen opens on the mockup layout ...` (line 1180) - test timeout at `ctx.close()` (60 s); the PC was loaded by other
   agents' runs. Suspected load flake, NOT re-run alone.
3. phone: `bulk controls are gated on devices.control_bulk ...` (line 1109) - after Cancel the bulk dialog was still `[open]` for 5 s
   (`devices-bulk-dialog sw-dialog[open]` count 1, expected 0). Possible load flake or a dialog close timing change; NOT re-run alone.

## 3. Findings and recommendation

- **The group list change is right and small**; the three sizes are otherwise as green as in DEVICES-LIVE-REDS-2670 (72 of 76 passed on tablet + phone).
- **Finding A (recommend: a separate row, product or fixture owner).** The 4xx test regressed on all sizes since 2.66. See section 3a for what
  the diagnostic run showed, if it ran.
- **Finding B.** The group needs one worker per backend. Put a comment in the JSON `_schema`/docs or give the `devices` group a
  `workers: 1` rule so the lead's "--workers=2" cannot be applied to a group with shared installation settings (the engine's fixture lane
  runs one Playwright process per group; check that it does not pass `--workers=2` for tablet + phone together).
- Findings 2 and 3 of section 2 need a re-run on the runner, not a change.

### 3a. Diagnostic of the 4xx test

NOT_RUN. A diagnostic copy of the test (request log after the revoke) was queued behind `run_heavy.sh` for over 30 minutes (both slots held by other jobs) and was cancelled. Next step for whoever fixes it: log every `/api/` request and WebSocket of the page after the binding delete, and find what re-reads `/me` or re-mounts the screen (the page snapshot at the timeout shows the no-permission panel, i.e. `/me` was re-read). The recent suspects are not `watchPermissions` (swallowed by the test) but another trigger of `loadSession`.

## 4. NOT_RUN (for the lead, on the runner)

- The runner lane for the group: `GATE_LANE=fixture` / `scripts/gate/fixture_lane.sh pilot/DEVICES-MOCK-VIEWPORTS-2720 --groups devices --now`
  (not started: the server was busy with the 2.71 full gate; nothing was run there).
- Re-run alone, on the runner, of tests 2 and 3 of section 2.
- No pixel baseline refresh (no UI change). No GPU run.
