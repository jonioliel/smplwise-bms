# PROOF-WEAKER-COUNT-2670 - `counts.weaker` is 0 while ten cameras carry `weaker: true`: by design, explained and pinned

## State and next step
- **State:** investigated; no code change. The counter works as designed in 2.64.1. Three characterization tests pin the meaning on the
  lab's shape (green on the PC, section 4). Branch `pilot/PROOF-WEAKER-COUNT-2670`, cut from `origin/release/2670-all` at `5b6464cdf`.
- **Next step:** the lead decides whether the screen should also show the number of nights checked only for "something was recorded"
  beside a warning (open question 1). Nothing else is pending.

Source: the lab read of 16.12 (2.64.1, the first night judged by 2.64.1 code). Read-only data from that read; no site, recorder or
home system was touched for this row. All data in the tests is invented (the recorded seconds have the lab's order of size).

## 1. What the lab saw
`GET /recording-proof` for 15.12: all 16 cameras below the 14-day target (the recorder disk is full), so 16 `warn`; cameras 1-10 have
`expect: events` and `weaker: true`; cameras 11-16 `expect: continuous`, `weaker: false`. The counts said `ok 0, warn 16, unknown 0,
below 16, gap 0, weaker 0`.

## 2. What `counts` means (services/recording_proof.py `view`, 2.64.1)
- `counts` has one **state** per camera: `ok`, `warn`, `unknown`, `filling`, `weaker`, and `excluded` / `off`. `state_of` picks exactly
  one. The five judged states add up to `progress.total`. The card's KPI tiles (frontend `recording-proof-card.ts`) show these states.
- A camera with a gap, or below its target, is `warn`. That wins over every other state: a real problem comes before a partial check.
- The state `weaker` means "the target is kept, no gap was found, but gaps within the day were not checked" (wire model comment
  `RecordingProofCounts.weaker`, PROOF-FIX-2641). Its KPI "Partly checked" and the note under the table appear only when this count is
  above 0.
- Only `gap` and `below` are counted **across** states (a camera counted in `warn` is also counted in `gap` and / or `below`).
- The per-camera `weaker` mark is a separate fact: "the night had only the events check and may hide a gap"
  (`weaker_check`). The code sets it "also beside below or filling" on purpose (PROOF-FIX-2641 finding 7). The row's gaps column
  then says "Not checked within the day" instead of "None", so the screen never shows "no gaps" for such a night.
- The monthly view counts these nights across states as `events_days` (the lab: 30 = 10 cameras x 3 nights).
- Health (`summary_counts`) uses the same states, so it agrees with the card.

So for the lab night, `weaker 0` is right: no camera is in the state `weaker`, because all 16 are below the target. The ten events-only
nights are still visible: each row is marked and says "Not checked within the day", and the month counts them in `events_days`.
If the recorder had kept 14 days, the same nights would read `weaker 10, ok 6, warn 0`.

## 3. Decision
By design. No code change (the task: "if intentional, write the explanation and do not change code"). The lab read's guess ("the counter
means weaker AND a problem") is the reverse: it means "weaker and nothing worse".

## 4. Tests (PC, through `run_heavy.sh`)
New `smplwise_vms/backend/tests/test_proof_weaker_count_2670.py` (characterization, 3 tests; it reuses the 16-camera `site` world of
`test_recording_proof_fix_2641.py`):
1. the lab night: 16 below -> `warn 16, below 16, weaker 0`, every state `warn`, the ten events cameras marked `weaker`, states add up
   to `progress.total`;
2. the same nights with the target kept -> `weaker 10, ok 6, warn 0`, the state `weaker` exactly on the marked cameras;
3. health's `summary_counts` gives the same `weaker` count in both cases.

There is no red phase: the tests describe behavior that is correct today (no defect, so nothing to turn green). The counts are the
`PASSED` lines of `-rA` (the project's pytest setup prints no count line).

| Command | Result |
|---|---|
| `pytest tests/test_proof_weaker_count_2670.py` (twice: alone, then in the neighbor run) | 3 passed, 0 failed, exit 0 both times |
| neighbors, one file per process: `test_recording_proof_review_2641.py`, `test_recording_proof_fix_2641.py` | 99 passed / 3 skipped; 66 passed / 1 skipped; 0 failed, exit 0 (the skips are those files' own) |
| `ruff check` on the new test | All checks passed |

Full backend suite, Playwright: NOT_RUN (no product code changed).

## 5. Open questions (recommendation first)
1. Should the KPI row also show the events-only nights when they sit beside a warning? (a) No, keep it as it is: the row marks them, the
   month counts them, and a warning already asks for action - **recommended**; (b) add a small "of them, N partly checked" under the
   warning tile (a UI change: needs Hebrew and English texts and the pixel baselines of the card).
