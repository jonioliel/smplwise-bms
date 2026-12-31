# FLAKY-ARX-DEFAULT-2880 - the spec of the administrators' default says which step was slow

Seen in the full gate of 2.87.0 (31.12.2026): `evidence-arx-admin-default.spec.ts`, line 27, on the fixture server. It fell once and passed when the gate ran it again alone, so the gate counts it as FLAKY and not as a failure.

- What was seen: the whole test ran out of its 60 seconds. The message names the last line, which puts the setting back after the test (`finally`), because the page was closed by then. It does not say which step was slow.
- The cause is not known.
- To do: put the setting back through a request of its own, and not through the page, so that the real step is named and the next test starts from the right state. Then find the slow step under load, and correct the test
  or the screen according to what is found.

Accepted when a step that is held back is the one that the failure names, when the setting is back also after a failure, and when the test passes 30 times in a row.
