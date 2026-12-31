# TIMING-LANE-GATE2-2880 - the tests of wall-clock time run by themselves after every gate

Found in the full gate of 2.87.0 (31.12.2026). Nothing of the gate is changed by this document.

- Every gate leaves out the tests that measure time (`timing_lane` in pytest, `@timing-lane` in Playwright): on a busy machine they fail for reasons of their own. A run of their own takes them after the gate, when the
  machine is quiet, and never blocks (`docs/testing/GATE_LANES.md`).
- Only `release_gate.sh` starts that run. The releases go through `release_gate2.sh`, which leaves the tests out and starts nothing after it. So no release gate is followed by them, and no report says so.
- `timing_lane.sh` brings the branch from GitHub. A train that waits for its publish on the private mirror is not there.

To do:

- `release_gate2.sh` starts the run after its verdict, as `release_gate.sh` does, and gives it the commit that was gated, not the name of a branch. A commit that is not on GitHub is taken from where the gate took it.
- The run waits until the gate has let go of the machine. A second gate, the nightly and the hold after a red gate go before it.
- The report of the gate has a line about these tests: the result, or NOT_RUN with the reason. The closing of a release does not go on without that line.
- A test that fails is measured on the release before as well, in turns. Only a failure that is new asks for a decision.
- The tests of time in the browser are part of it: five files under `frontend/tests` carry the tag.

Accepted when a gate on a branch that is only in the mirror is followed by the run without a hand, when the result is in the report of that gate, and when a run that did not start is written as NOT_RUN.
