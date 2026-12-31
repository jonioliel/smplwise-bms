# ME-SNAPSHOT-WAIT-2880 - a page answers while a slow recorder is asked for many pictures

Found when the tests of wall-clock time were measured beside the full gate of 2.87.0 (31.12.2026, `docs/changes/RELEASE-2870-TRAIN.md`, section 7).

- `test_camwall_snapshot_sec2590.py`, "128 parallel snapshots of a slow recorder do not stall the api": 128 pictures are asked for at once from a recorder that takes a second for each, and then `/me` is asked. It has to
  answer within a second. On the quiet test server it took 3.33 and 3.32 s in 2.86.0, and 3.37 and 3.37 s in 2.87.0. It is not new in 2.87.0. When it began is not known, because no release gate runs this test.
- The number hardly moves between the runs, so it is a wait and not noise. Where it waits is not known: in the server, or in the test, which sends all 129 requests through one client in one process.
- To do first: measure the same with a client in another process. If the server waits, find for what, and correct it. If the test waits, correct the test and leave the limit of one second.

Accepted when the place of the wait is written here, and when the test passes ten times in a row on the quiet test server with the limit as it is.
