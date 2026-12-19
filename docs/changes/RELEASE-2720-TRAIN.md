# RELEASE-2720-TRAIN - the 2.72.0 release train

State: **released** on 2026-12-19 as 2.72.0, after a green release gate at `da23ffb1e`.

## 1. What the train holds

Cut from `v2.71.0`. Merged in this order (first-parent history of `release/2720-all`):

| # | Row | Merge |
|---|---|---|
| 1 | TEST-APP-TIMER-LEAK-2720 | `a6aaed8f4` |
| 2 | RESIDENT-BUNDLE-HEADROOM-2720 | `73b2e7b98` |
| 3 | HA-2701-PREP-2720 | `00318f9cc` |
| 4 | REMOTE-SIGNIN-TESTS-2720 | `108ac53d8`, then `2b9da16f0` (the spec origin fix, review findings 1 and 2) |
| 5 | STUDIO-ROOM-OCCLUDE-2720 | `5002328c9` |
| 6 | DEVICES-ROLLBACK-4XX-2720 | `d39e805eb` (its change note followed after the gate, `c52ba4dfa`, documentation only) |
| 7 | DEVICES-MOCK-VIEWPORTS-2720 | `6ff8030ab` |
| 8 | MIRROR-BIND-ON-START-2720 | `155e5ff13` |
| 9 | TENANTS-PRIVACY-BEHALF-HARDEN-2720 | `0a5e4d77b` |

Train fixes:

- `16f002765`: the residents' page place rule fills its own keys only. This came from finding 5 of the train's security review.
- `c193b85da`, merged at `da23ffb1e` as GATE-FIX-ASGI-2720. Test only: the ASGI test world of the door-station tests now answers the home system's read-only configuration probe. MIRROR-BIND-ON-START-2720 made the add-on send that probe at start-up.

Release commits:

- `bc1e6db95`: version 2.72.0 and the 2.72.0 CHANGELOG section.
- `69fae38c9`: API inventory, 2144 routes, the same as at 2.71.0.
- `bc0652bb2`: the UI rebuilt at `69fae38c9` (www, www-public, www-resident).

No migration in 2.72.0. The highest migration stays 0253.

## 2. Gate runs on the runner

| Run | At | Kind | Result |
|---|---|---|---|
| tr2720r1 | `bc0652bb2` | full (tier L), 191 min 49 s | **fail**: 4 tests, all in `tests/test_asgi_wiskey_295.py` (the start-up probe above); every other lane green |
| tr2720r2 | `da23ffb1e` | targeted `--after` the tr2720r1 report, 11 min 37 s | **pass**: 0 hard, 0 failed, 0 flaky, 0 quarantined |

### tr2720r1 by lane

| Lane | Passed | Failed |
|---|---|---|
| backend | 51,752 | 4 |
| preview | 32,054 | 0 |
| dev | 1,193 | 0 |
| fixture | 324 | 0 |
| pixel | 542 | 0 |
| release_check | ready | 0 |
| add-on build | passed | 0 |

The add-on image built from both base image references and passed import, `create_app`, `/healthz`, tools and `run.sh`.

### tr2720r2 (selection)

| Lane | Passed | Failed |
|---|---|---|
| backend | 5,060 (182 of 1,371 files) | 0 |
| preview | 1,017 | 0 |
| dev | 18 | 0 |
| fixture | 1 | 0 |
| release_check | ready | 0 |
| add-on build | passed | 0 |

- No `frontend/src` change between the two runs, so no pixel specs ran in r2.
- Coverage anchor (TR-09): the full run at `bc0652bb2`, 2 commits behind, with 0 product source files changed since.
- Backend lint lane (ruff F): 0 findings.

## 3. After the gate

Only documentation and registry commits follow `da23ffb1e`. The publish script checks this: `publish_2720.sh` refuses any product file changed after the gated commit.

- **Registry:** follow-up rows for 2.73 and 2.74 were registered, from the reviews and the change notes.
- **Documentation:** the DEVICES-ROLLBACK-4XX-2720 change note was merged.
- **This release commit:**
  - RELEASE-2720-TRAIN goes to DONE, with gated commit `da23ffb1e`.
  - AT-RELEASE-2720-TRAIN-1 goes to PASS.
  - The nine merged rows go to REVIEW, as released rows of earlier trains do. Their acceptance tests go to PASS: their suites ran in the full run, where the only red was the one test file above.
  - The generated views are regenerated.

## 4. Not run

- **A real home system 2027.1:** HA-2701-PREP-2720 is compatibility tests against the fake only. 2027.1 stays blocked from updating on the first field site.
- **Installation:** no install at any site. An install needs the owner's explicit approval.
