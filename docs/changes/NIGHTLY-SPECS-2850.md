# NIGHTLY-SPECS-2850 - the browser specs that run only on request get a place to run

Tests and test tooling only; no product code. On `b96f90cf7e` with `7a248120f6` merged.

## Why
134 spec files skip themselves whole in a plain run, because an environment variable switches them on. Nobody sets it, so nobody sees them fail: two were
found stale in one day. Sixteen of them (people and access, bills, customers, the alarm) were run by hand and pass.

## What
1. `fixture_specs.json`: a flag of its own, `"nightly": true`, on 16 specs in five new groups. `scripts/fixture_job.py --nightly` runs exactly those, one size each.
   No gate reads the flag. `test_fixture_job.py` keeps the two sets apart.
2. The job learned `"server": "dev"` (pages that are not in the build), `script_args`, `{data}` and `secs=` in its result line.
   `frontend/scripts/dev-server.mjs` gives a dev server a dependency cache of its own: worktrees share `node_modules`, and with it Vite's cache.
3. `seed_nightly_people.py`: what the older specs looked for in the developer database (people, more than four cameras, events of today).
4. `evidence-page-access-2770` and `evidence-alarm` take `SW_SHOTS`, so a run does not write into `docs/`.
5. ESLint rule `arx/on-request-spec`: a NEW spec file that runs only on request and is in no group fails `lint:tests`. The files of before are in
   `tests/on-request-known.json`, a list that only gets shorter.

`bill-one-word` and `report-sticker` did not get the "needs the vite dev" header: that text moves a file to the gate's dev-server phase, and the gate's list
has to stay as it is. The group says `"server": "dev"` instead.

6. `nightly_tests.sh` runs the set on `main`, after the engine and before the weekly coverage lane. Report only: a line in the summary (PASS, FAIL with the
   groups that failed, TIMEOUT, or NOT_RUN with the reason), never the verdict and never the exit code. At most 45 minutes; not at all with less than 25 left.
   The pictures of a green run are deleted.
7. `fixture_job.py`: a run that is cut ends the browser run it started, and a group that has no time left is reported as a failure instead of being started.

## Not done here
The copy of `nightly_tests.sh` on the test server is replaced after the release; the crontab stays. The other files of the known list are not sorted.

## Checked
| What | Result |
|---|---|
| The gate's plan (`classify` and `v2_jobs`, tiers S, M, L) at `b96f90cf7e` and here | identical, byte for byte |
| `test_fixture_job.py`, `node --test scripts/on-request-rule.test.mjs` | 21 passed; 3 passed |
| The real `nightly_tests.sh` in a throw-away home with a made-up engine and runner (`test_nightly_on_request_2850.py`): green, red, hangs, each with a green and a red engine; under 25 minutes; no set in the tree | 8 passed; exit code 0 each time, as the script of before returns on the same runs |
| `tsc -p tsconfig.tests.json` | exit 0 |
| `nightly_people` and `nightly_alarm` on the workstation | 12 passed; 4 passed, 11 skipped (the demo part, which the gate runs) |
| `npm run lint:tests` (all of tests/); a made-up new spec that runs only on request | exit 0; reported, exit 1 |
| The whole set once on the test server at `cc07e942d0`, one worker | 194 passed, 31 skipped (sizes and the demo part), 0 failed; 1038 s, and 133 s for the build. Point 7 came after that run |

By group, in seconds: pictures 217, dev 56 + 141, people 48, alarm 12, pages 503. The rest is starting and stopping the servers.
