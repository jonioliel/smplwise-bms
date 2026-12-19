# GATE-PUBLIC-HARDEN-2730 - the residents' gate's join and link-read limits, the administrator's join code, the add-on option text

Branch `pilot/GATE-PUBLIC-HARDEN-2730` (worktree `C:\cloude\wt-gatepub-2730`), cut from `v2.71.0` (`57d805184`). Four rows for 2.73, one
branch: **GATE-JOIN-LINK-SHARE**, **GATE-LINK-READ-COUNT**, **GATE-JOIN-CODE-EDGES**, **ADDON-OPTION-TEXT**. Source: an internal review of
the public surface of 2.71 (findings M1, M2, M3 and an information note). Backend and add-on text only: no UI file, no migration, no device or
site contact. `management/*.json` is not edited (the registry lines are in the lead's report).

## State and next step

**State: done and pushed; not merged.** All four rows are implemented with tests written red first (section 5). The PC runs listed in
section 5 are real; the runner entry check runs by itself after the push (push_watch).

Next step: the lead merges the branch into the 2.73 train. Nothing else waits on it. Open points for the owner are in section 6 (each built
with the recommendation).

## 1. GATE-JOIN-LINK-SHARE - one client network never fills a building's join window by itself

**Root cause.** The per-network join limit was widened by owner answer Q5 (2.69: 20 in ten minutes, 100 a day, settings up to 200 / 2000),
while a building link's join window (60 an hour) and the installation's (300 an hour) stayed as they were. One network could therefore take a
building's whole hour, and every other resident of that building waited. IPv6 clients were counted by their /64, of which one host usually
has many.

**Change.**

- `services/tenants/gate_limits.py`
  - a new window `start_link_net`: one client network's share of a building link's join window. It lives in the fixed store with the
    per-link and installation windows (a series is only made by a start whose link resolved, so their number is bounded by the
    installation's window); the edge reads it, the route counts it once the link resolved - a made-up link spends none of it (as G5).
  - `join_key(net)`: joining counts an IPv6 client by its /56 (`start_net` and the share); IPv4 stays the /24. (The /48 since
    GATE-JOIN-LIMITS-2730.)
  - `join_windows(per_10min, per_day)`: the join windows follow the per-network settings - the building's is three times the ten-minute
    setting and at least 60 an hour, one network takes a third of it (never less than its own ten-minute limit), the installation's is
    five times the building's and at least 300 an hour. At the default settings nothing moves (20 / 60 / 300), except the new share.
    **Correction (GATE-JOIN-LIMITS-2730):** this note said that a raised setting then "means what it says". It did for ten minutes only:
    the share is counted over an hour, so one network could join 20 an hour where before this row it could join 20 in ten minutes and 60
    an hour, and a refusal by the share was shown nowhere. GATE-JOIN-LIMITS-2730 makes the share two thirds of the building's hour (40 at
    the default settings, beside the network's own 20 in ten minutes), counts IPv6 joining by the /48 instead of the /56, and tells the
    health page about share refusals (docs/changes/GATE-JOIN-LIMITS-2730.md).
  - `join_problem(limits)`: the consistency check of the join windows (network limit inside its share, share at most a third of a building,
    building at most a fifth of the installation).
  - the limiter remembers which building links (a count only, never a link) and whether the installation found their join window full,
    for 24 hours (`join_windows_full`).
- `services/tenants/settings_doc.py`: the settings run `join_problem` over the windows a set would give, as a cross rule
  (`gate.join_per_10min: join_windows`), before they save. With the derivation above no value in range fails it; it guards a later change.
- `services/tenants/gate_app.py`: `_tune` applies `join_windows` after the same check (a set that failed would keep the windows in use and
  log a warning); the edge counts `start_net` under `join_key` and reads the share; `r_pair_start` counts the share with the link's and
  the installation's windows.
- `services/health_report.py` + `health_report_text.py`: the existing line "Shared networks at the residents' gate" also tells, as an
  orange warning, how many buildings found their join window full in the last 24 hours and whether the whole system's was full. Counts
  only; never a link or an address (owner rule 10.12: no banner).
- `docs/security/TENANTS_RESIDENT_GATE.md` section 7: the table and the paragraph above it follow.

## 2. GATE-LINK-READ-COUNT - the installation's link-read window counts only found links

**Root cause.** The installation-wide window of building-link reads (300 a minute) was counted at the edge, before the link was looked up,
for the first screen (`GET /api/building`) and the download offer (`GET /api/app/release`). Links that do not exist spent it like real
ones. Round 3 (G5) had closed the same pattern for pairing starts only.

**Change.** `gate_app.py` (edge and `r_building`) and `gate_download.py` (`app_release_offer`): the network's read window is counted at the
edge as before; the installation's is only read there and counted by the route once the link was found (429 with `Retry-After` when it is
full). An unknown link still pays the network's unknown-link window.

## 3. GATE-JOIN-CODE-EDGES - the administrator's join code (owner answer Q58)

**Root cause.**

- a. The join code was marked used in the same step that matched it, before the browser-pairing switch and the device limit were checked.
  A refusal after the match (403 `browser_off`, 409 `device_limit`) therefore spent a code the resident never got a device for.
- b. The administrator's route made a code for a number whose pairing was paused (three dead attempts in a day) or at its cap. While a
  number is paused or capped every attempt of it is a decoy, so the code could not work - and nobody was told.

**Change.**

- `services/tenants/gate_pairing.py` `_complete`: the join code is marked used only after the refusals, right before the device is made
  (the transaction has written nothing but the attempt at that point, so a code used meanwhile still ends the attempt cleanly).
- `services/tenants/gate_devices.py` `number_state`: also returns `capped_until` (when every per-number cap has room again), computed from
  the rows it already reads - no new statement, the same work for every number.
- `services/tenants/gate_join_codes.py` `blocked_until`: until when the number's pairing is paused or capped; a block that ends within two
  minutes (the one-a-minute cap right after the resident's own try) does not count.
- `routers/tenants_devices.py` `join_code`: while blocked, 409 `tenants_join_code_paused` with the site-local time it ends (in the sentence)
  and `details.until` (UTC). Checked after the permission and before the step-up and the reveal window: nothing is made, nothing is spent.
  The card's existing error line shows the sentence; no UI change. The pause is not lifted by this route: it is what keeps a code from
  being guessed. The management's existing `pairing/resume` route lifts it (see section 6, question 2).
- `services/tenants/text.py`: the sentence, Hebrew and English.

## 4. ADDON-OPTION-TEXT - `tickets_public` names the residents' page too

`smplwise_vms/config.yaml` (the comment of port 18093, its `ports_description`, and the comment above the option) and the option's entry in
`smplwise_vms/DOCS.md` / `DOCS_HE.md`: the option opens the public listener of the tickets handler page AND the residents' page, which also
needs Tenant Relations and its own switch. The add-on has no `translations/` folder; the English and Hebrew add-on guides are where the option
is described (section 6, question 3).

## 5. Tests

New file `smplwise_vms/backend/tests/test_gate_public_harden_2730.py` (16 tests), written first and run red against the unchanged code:
**14 failed, 2 passed** (the two that passed hold behaviour that must not change: a found link still counts in the read window).

| Run | Where | Result |
|---|---|---|
| New file, red, before the fix | PC, one file | 14 failed, 2 passed |
| New file after the fix, first run | PC, one file | 14 passed, 2 failed - a test word (the catalogue writes "one building" in the singular) and a real finding: the number's one-a-minute cap right after a try refused the code; fixed by the two-minute grace (section 3) |
| The four tests touched by that fix | PC, one file, `-k` | 3 passed, 1 failed on the test's own query (two codes made in the same second); after that fix the device-limit test passed alone |
| Row files in one run at commit `937165b4d`: the new file + `test_tenants_answers_a_2690.py`, `test_tenants_gate_2690.py`, `test_tenants_gate_attacks_2690.py`, `test_tenants_link_2690.py`, `test_docs_config_consistency.py`, `test_tickets_s4_wiring.py`, `test_provision_push_addon.py`, `test_i18n_backend_2490.py` | PC, `run_heavy.sh`, one run | **356 passed, 1 skipped, 0 failed** (exit 0; the skip is one of the files' existing environment skips) |
| `ruff check smplwise` (rule set F) + the new test file | PC | All checks passed |

Corrections to the tests themselves after the red run (none weakens a check): the settings range fields are `lo` / `hi`; the add-on
comment check reads the comment block above the option; the health sentence is checked for "בניין" (the catalogue's singular form for one);
the device-limit test counts the live codes instead of ordering two rows made in the same second, and asserts that the one-a-minute cap does
not refuse a code.

NOT_RUN: the full backend suite (the PC rule: only the row's files), the runner entry check (it runs by itself after the push), any UI lane
(no UI file changed), any timing measurement, anything against a real tunnel, browser or site.

## 6. Open points (built with the recommendation)

1. **The building's join window follows the per-network setting** (three times its ten-minute value, at least 60 an hour) instead of
   becoming a setting of its own. Recommended: (a) derived, as built - no new screen field, and the share keeps a raised setting meaningful;
   (b) a separate setting `gate.join_per_building_hour` with a cross rule.
2. **Lifting a pause from the card.** The management route `pairing/resume` exists since 2.69 but the card has no button for it, so today the
   administrator learns the pause and its end time, and waits. Recommended: (a) a small UI row - show "paused until" on the card's phones
   panel with a "resume pairing" button (`tenants.manage`, audited); (b) leave it.
3. **Add-on option translations.** The add-on has no `translations/en.yaml` / `he.yaml`, so Home Assistant shows option keys only.
   Recommended: (a) a separate row that adds both files for every option; (b) leave the guides as the only description.
4. **The installation's link-read window can still be filled by holders of a real link** from several networks (each network 60 a minute).
   Recommended: (a) leave as is - a real link is replaceable at once and the read is cheap; (b) a per-link share as in section 1.

## 7. Migration and rollback

No migration, no stored data, no setting added. Rollback: revert the branch's commits; the limiter's memory is rebuilt at the next start.
