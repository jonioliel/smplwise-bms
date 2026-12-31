# FLAKY-WALL-PLAN-2880 - a wall display takes a new plan by itself, also when the machine is busy

Seen in the full gate of 2.87.0 (31.12.2026): `evidence-map-live-2820.spec.ts`, line 126, on a desktop. It fell once and passed when the gate ran it again alone, so the gate counts it as FLAKY and not as a failure.

- What was seen: five seconds after "a plan was published" the map still held the old plan. The test has no longer wait than these five seconds.
- The cause is not known. Two explanations fit, from reading only: the reading of the new plan took longer than five seconds on a busy machine; or two readings of the floor were on their way at once, the one that
  starts when the live connection opens and the one of the message, and the older answer was put on the screen last.
- To do first: decide between the two. Hold back the first answer in a test and let it arrive after the second. If the old plan comes back, the product is corrected: an answer that was asked for earlier does not
  replace a later one. If it does not, the test waits for the reading and not for five seconds.

Accepted when the cause is written here, when the test passes 30 times in a row, and when the case with the two answers in the wrong order has a test of its own.
