# ME-SNAPSHOT-WAIT-2880 - a page answers while a slow recorder is asked for many pictures

Found when the tests of wall-clock time were measured beside the full gate of 2.87.0 (31.12.2026, `docs/changes/RELEASE-2870-TRAIN.md`, section 7).

- `test_camwall_snapshot_sec2590.py`, "128 parallel snapshots of a slow recorder do not stall the api": 128 pictures are asked for at once from a recorder that takes a second for each, and then `/me` is asked. It has to
  answer within a second. On the quiet test server it took 3.33 and 3.32 s in 2.86.0, and 3.37 and 3.37 s in 2.87.0. It is not new in 2.87.0. When it began is not known, because no release gate runs this test.
- The number hardly moves between the runs, so it is a wait and not noise.

## What was found (31.12.2026, on a workstation, by reading and by sampling the threads)

- The wait is in opening connections to the database. The server keeps 6 of them between requests (`POOL_IDLE_DURABLE`, `SW_DB_POOL_IDLE`). Every further request at the same moment opens a new one and closes it at its end, and
  a new connection reads the whole schema first: 1,671 objects in 2.86.0. That takes about 30 to 37 ms alone, and it does not go faster side by side: 40 at once took 1.5 to 1.9 s, 120 at once 4.1 to 4.4 s.
- `/me` waits its turn for one of the 40 threads that all the requests share, while these threads open connections. The threads that wait for the recorder itself are few (4 that read a picture, 4 that wait for a turn).
- It is not only the test: with a client in another process, 48 pictures at once held `/me` for 0.6 to 3.1 s, 24 for 0.3 to 0.7 s, 12 for less than 0.1 s. The numbers move between the runs.
- It is not new. The same measurement shows it in 2.59.0, the first version with this test, and in 2.70.0, 2.80.0 and 2.86.0. The limit of 6 is older (2.35.0). The schema grew from 1,369 objects in 2.59.0 to 1,671.
- With 64 connections kept, the second burst of 48 pictures held `/me` for 0.02 s, against 0.61 s with 6. The first burst is not better, because the connections are not open yet.

## Who meets it

A browser that speaks HTTP/1.1 asks for 6 things at a time from one address, so one wall does not reach it. About four screens that open a page of pictures in the same moment do, and eight feel it. Through a remote way in that speaks
HTTP/2, one wall is enough: a page may hold up to 100 cameras, 16 of them live, and the pictures are asked for together. The map asks for the one camera that was chosen. This was read in the code; it was not measured at a site.

## To do

- Keep more connections, 24 for example. A kept connection holds about 1.4 MB (measured in 2.35.0, with a smaller schema), so about 35 to 45 MB. It can be tried without a change of code, through `SW_DB_POOL_IDLE`.
- For the first burst: pictures get a small number of threads of their own, 8 for example, so that they do not take all of the 40 shared ones.

Accepted when the test passes ten times in a row on the quiet test server with the limit of one second as it is, and when a burst of 48 pictures from another process does not hold `/me` for a second.
