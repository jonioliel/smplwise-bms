# RELEASE-2641-ALL - 2.64.1, the follow-up release of 2.64.0

Prepared on 2026-12-14. Branch `release/2641-all` (local `train/2641-all`, worktree `C:\cloude\wt-2640next`; `frontend\node_modules` is a
junction, removed only with `cmd /c rmdir`), cut from the tag `v2.64.0` (`c03cca630`). Six rows, all merged. No row adds a
migration (the last one stays `0239`), changes the bridge integration (0.10.12), `frontend/package.json` or the lock file. One full gate,
passed (section 10). No install, no site or device contact.

**State: released on 2026-12-14** as `v2.64.1`. The gate passed at `b7f874d92`; after it only documents, the registry and the CHANGELOG changed. The UI is built
from `95599c178` (release commit `30b93cec8`).

## 1. Contents

| # | row | head | merge | what |
|---|---|---|---|---|
| 1 | `ALARM-FOLLOWUPS-2641` | `8893b42e5` | `5db1c22ba` | The incident pill covers nothing of the first row (`shell/pill-reserve.ts` measures the room), the live event mode's words, calls and jump left the entry chunk, px literals of the procedure became tokens |
| 2 | `REPORTS-FLAKES-2641` | `a1e328fd2` | `159978fe2` | The recording proof can be chosen in the monthly report, an English report on a Hebrew page is English; the causes of three tests that failed only in full gates (`unit-palettes:253`, `unit-mfa-reset-channel-ui-2520:104`, `test_route_cache`) |
| 3 | `HANDOVER-FIX-2641` | `9eb6c4b04` | `e8b43f162` | The site handover PDF: Hebrew camera cards, whole cards, page numbers on one line, no hardware addresses or people's devices, no false time zone / connection findings, grouped open issues |
| 4 | `KIOSK-WALL-2641` | `ce2e163af` | `85c941e1c` | The kiosk wall and the wall display make room on a device short of decoding; a lost camera comes back and is asked for less often |
| 5 | `RECORDER-DOWN-2641` | `cf3150a16` | `a117a9182` | One verdict about a recorder that does not answer, by name; checked live video; one alert; cameras not left online |
| 6 | `PROOF-FIX-2641` (contains row 2) | `b7e3de2ab` | `7affcd666` | The strict check for cameras that record around the clock (the recorder's own recording plan is evidence too), partly checked nights, one alert per cause, the first check at the check hour, "still filling" |

Routes: none added or removed (2046, as 2.64.0). Wire types: no change from rows 1-5 (`gen_wire_types.py --check` 0; row 5
changes comments in `wire/health.py`); row 6 adds fields to `wire/recording_proof.py` and `wire/recording_certificate.py`.

## 2. Merge log

Rows 1-4 were merged by the lead with `--no-ff`, in the order of the table, without conflicts; rows 5 and 6 on this branch after the lead's approval.
The other commits on the release branch:

| commit | what |
|---|---|
| `4f8c2be4d` | Version 2.64.1 (`config.yaml`, Dockerfile label, backend `__version__`), the CHANGELOG section, the date of 2.64.0, `contracts/API_INVENTORY.md` regenerated (only the version line changed) |
| `ee1998db3` | Registry (section 5) |
| `fb7b2091f` | Design ratchet px-literal 25527 -> 25506, measured |
| `e428ee394` | Entry budget measured on the combined tree; `layout-alarm-pill-2641` runs on all three projects in the gate |
| `a117a9182` | Merge of RECORDER-DOWN-2641. One conflict: `tests/fixtures/health_report_char_2450.json`, recorded once on the merged tree |
| `b39e5284f` | Readiness counts any recorder that is known to be down (below) |
| `bd70bc5c9` | Registry and changelog for the two |
| `6e49013aa` | Two test fixes (section 6) |
| `7affcd666` | Merge of PROOF-FIX-2641, no conflict |
| `e776c8fac` | Registry and changelog complete; one test fix (section 6) |
| `95599c178` | Entry budget measured with all six rows |
| `30b93cec8` | The release commit: the UI built from `95599c178` on the runner (411 files, no source map shipped) |
| `de9d5d537` | One test fix after the last re-run (section 6); no file of the product or of the UI build |
| `740586c0f` | The server uses one HTTP parser in every configuration; the default configuration does not change. Backend only |

**The recorded health report.** Against RECORDER-DOWN's recording the merged one differs only where HANDOVER-FIX's note (section 4) says:
`default_no_probe` (recorder and video service "not set up", `configured` beside `unchecked`) and `ha_only_not_probed` (video service
`unknown`, not `warn`). Against v2.64.0 only the keys named in the two notes differ.

**Readiness where rows 3 and 5 meet.** HANDOVER-FIX leaves a connection nobody asked out of the score, RECORDER-DOWN answers "not known" for a
state older than 30 minutes: neither lowers the score, and the first recorder disconnected does. The second or third one did not: the check
read only `nvr`, and RECORDER-DOWN reports the others as `recorder_api_<id>`; the score stayed full while health was red. v2.64.0 has the same
gap. Fixed in `services/readiness.py` (`b39e5284f`, reviewed by the lead). The item exists only while a recorder is known not to answer, so it
adds nothing on a site where all answer. Test: `test_recorder_down_2641.py::test_readiness_goes_down_for_a_dead_recorder_and_never_because_nobody_asked`
(first and third recorder; without the fix it fails for the third).

PROOF-FIX contains REPORTS-FLAKES (`a1e328fd2`), so that part is already here.

## 3. Version and CHANGELOG

- 2.64.1 in the four places of the 2.64.0 bump (`1933bf491`). The section is written from the six final change notes, Hebrew and English. Dated 2026-12-14, the day it was published. Row names are left out of the text.
- 2.64.0 is dated 2026-12-14, the day it was published; the file said 2026-12-12.
- The "What's new" card reads the section: 16 items (6 improved, 10 fixed), each in both languages, nothing cut.

## 4. Baselines, measured on the combined tree

| what | 2.64.0 | rows alone | combined, all six rows (`7affcd666`) |
|---|---|---|---|
| px-literal (`design_ratchet.py`) | 25,542 | ALARM 25,527; REPORTS 25,521 | **25,506**; the other seven counts are at their baseline |
| entry chunk, gzip / raw (`vite build`, Linux runner) | 672,413 / 2,301,674 | ALARM 663,829 / 2,277,925 | **664,904 / 2,281,031** (the shipped `www`: 664,859 / 2,280,988) |
| entry budget | 680,000 / 2,325,000 (1 %) | 698,000 / 2,392,000 (5 %) | **699,000 / 2,396,000** (5 %) |
| unused exports | baseline | - | OK, nothing outside the baseline |
| wire types | - | - | no difference |
| API inventory | 2046 routes | - | 2046 routes |

## 5. Registry

New rows `ALARM-FOLLOWUPS-2641` (three requirements and tests), `REPORTS-FLAKES-2641`, `HANDOVER-FIX-2641`, `KIOSK-WALL-2641`,
`RECORDER-DOWN-2641`, `PROOF-FIX-2641`: REVIEW with their merged head. `RELEASE-2641-ALL` and
`RELEASE-2640-ALL`: DONE, their catalog records PASS from the gate results. The catalog records of the six rows are NOT_RUN.
`project_status.py --write` PASS (957 tasks, 1073 requirements). The rows of 2.64.0 keep their status.

## 6. Pre-check results

Linux runner, one checkout (the pictures under `docs/` left out). "Final tree" is `95599c178`, the source of the UI build, with the new `www`.

| check | tree | result |
|---|---|---|
| backend lint, spec lint, design ratchet, wire types, API inventory | `7affcd666` | 0 findings / at the baseline / no difference |
| tsc (app, tests, scripts), eslint, lazy tags, unused exports, `vite build`, entry budget | `7affcd666` | exit 0 each |
| node unit lane, whole | `7affcd666` | 6652 passed, 34 skipped, 0 failed |
| `build:addon`, `release_check.py` | final tree | exit 0; "ready for the owner's approval", the tag alone is missing |
| 94 backend files: proof, certificate, reports, storage, recorder health, notifications, wire, i18n and the four failures below (`SW_WIRE_STRICT=1`) | final tree | 2442 passed, 5 skipped, 1 failed: F |
| browser specs of the changed screens (pill, proof, certificate, insights, recorder, readiness, health), three projects | final tree | 264 passed, 48 skipped, 0 failed |
| pixel lane (`pixel-stable`), three projects | final tree | 622 passed, 366 skipped, 0 failed |
| the four screenshot specs outside that lane; `visual-matrix` | final tree | 52 passed, 26 skipped; 75 passed |
| the browser group that runs with one worker, desktop only | final tree | 209 passed, 27 skipped, 0 failed |
| the server's start-up, crash guard and playback tests, the release-consistency tests, the test fixes below: 14 files; backend lint; `release_check.py` | `740586c0f` | 322 passed, 0 failed; 0 findings; ready, the tag alone is missing |
| 250 backend files around all rows but the last | `b39e5284f` | 6717 passed, 9 skipped, 3 xfailed, 4 failed: A, A, B, C |
| the other browser specs around the rows: 59 specs on three projects, 16 on two | `b39e5284f` | 1307 passed, 1027 skipped, 6 failed: D (4), E (2) |
| specs that need the dev server, and three desktop-only ones | `e428ee394` | 234 passed, 21 skipped, 0 failed |
| registry (`project_status.py`) | PC | PASS |

Every red has a known cause except E:

- **A** `test_release_check`, `test_release_bundle_version_2520`: the shipped UI was still the 2.64.0 build. Both pass on the final tree and at `740586c0f`.
- **B** `test_soak_edges_2450` (D2): a stale test. It looked for "NVR disconnected", and RECORDER-DOWN names the recorder in that sentence on
  purpose. Fixed in `6e49013aa`; every sentence the row removed was searched in all tests, there is no other one. Passes.
- **C** `test_notify_whatsapp` (opt-in): a fault of the test, as old as v2.64.0. It asserted that four given digits are not in a random 64-digit
  hash; they are, about once in 1,070 runs. With such a hash it fails on the v2.64.0 code too. Fixed in `e776c8fac`.
- **D** `layout-alarm-pill-2641`, the jump pill on desktop: a fault of the test. It advanced the faked clock before the browser had reported the
  new window size. Same load, 48 cases each: 9 failed before the fix, 0 after it (`6e49013aa`). Passes on the final tree.
- **E** `layout-alarm-procedure-worst-2660:134` (desktop he 412x915, mobile en 360x740): the checklist measured itself once more within 1.5 s after
  it had settled. The spec and the panel's logic are v2.64.0's (only size tokens changed). **The cause is not proven.** ALARM-FOLLOWUPS saw it once as well, under load,
  and 40 repeats on v2.64.0 passed. It is being examined in `pilot/TEXTS-FLAKES-2660`, whose first traces show the panel at 0x0 for a moment and measured again
  when it has its size; that row has not concluded. It did not appear in the gate.
- **F** `test_notify_channels` (rule alerts), in the last re-run: a fault of the test, as old as v2.64.0. It took the first inbox row, and two
  notifications of the same second stand there in random order. Forced, it fails on the v2.64.0 code at the same line. Fixed in `de9d5d537`; the file passes on the runner, also at `740586c0f`.

Not in this pre-check, covered by the gate (section 10): the whole backend suite, the whole evidence lane, the specs that need the fixture backend.
NOT_RUN: a real recorder, wall tablet or installation.

## 7. Decisions

- **The gate's spec header rule.** The gate reads "one project" in a spec's header comment as "run on one project only", and "phone project"
  contains those words. `layout-alarm-pill-2641` was planned for desktop only, so its tablet and phone cases would not have run. The comment
  was reworded. Eight released specs have the same wording and have been planned for one project since they were written
  (`a11y-sweep-2490`, `evidence-automations-list`, `evidence-ha-events`, `evidence-kavarnit`, `evidence-media-players`, `evidence-pwa-push`,
  `evidence-system-multimedia`, `evidence-tickets-delete`); not changed here: it is a fault of the gate's rule
  (`scripts/gate/release_gate.py` `classify`, `one project` without a word boundary) and belongs in an engine change with its own check.
- The budget margin is 5 % as the lead asked. The ceiling (699,000) is higher than that of 2.64.0 (680,000 at 1 %) although the entry is smaller.

## 8. Limits

- The limits of each row are in its own note. What was not run is at the end of section 6.
- The text of the fast network setting on the diagnostics screen still names the former parser; it is corrected in 2.66.

## 9. Rollback

Each row reverts with its merge commit (`git revert -m 1 <merge>`) and its CHANGELOG lines by hand; after reverting ALARM-FOLLOWUPS or
REPORTS-FLAKES the px baseline and, for the first, the entry budget are measured again. An installation goes back to 2.64.0 with the backup whose
note reads "before upgrade 2.64.0 -> 2.64.1"; there is no migration to undo.

## 10. Release gate

**Gate 2641r1 - PASS** (2026-12-14, 20:03-23:18 local, 194 min), full tier at `b7f874d92` on the Linux runner, one attempt: 0 hard failures,
0 test failures, nothing quarantined, backend lint 0 findings, the add-on image built.

| lane | passed | skipped |
|---|---|---|
| backend | 49,981 | 34 |
| browser, built UI | 30,178 | 10,905 |
| browser, dev server | 1,191 | 186 |
| browser, fixture backend | 323 | 173 |
| visual matrix | 72 | 0 |
| pixel | 526 | 89 |

Five tests failed once and passed alone. Their cause was not examined before the release:

- `evidence-fix-video-2570.spec.ts:173` (desktop, the schedules bulk bar); also flaky in the gates of 2.64.0
- `evidence-media-screens.spec.ts:490` (desktop, the multimedia editor)
- `layout-dd-first-paint.spec.ts:108` (desktop, tickets, placement 3)
- `evidence-local-user-create-2438.spec.ts:204` (desktop, the page navigated during an evaluate)
- `test_f3a_doorwin_dw03_295.py::test_four_hung_doors_do_not_hold_back_the_other_four`

After the gate: three CHANGELOG lines were made exact (the report's `no_night` answer, the old proof alerts of a recorder that is down, its cameras
in readiness and the emergency camera check), the date, this note and the registry. No file of the product or of the UI build.
