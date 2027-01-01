# MAP-NEW-PLAN-2871 - a plan that is published while the map is being read is not missed

Branch `local/MAP-NEW-PLAN-2871`, over the train of 2.87.1. Found by a spec that failed once in the gate of 2.87 and passed alone (`evidence-map-live-2820`,
a wall display takes the new plan by itself). In the product since 2.82 (MAP-LIVE-STATE-2820).

The open map reads its floor again when the live connection opens, and when a plan of the floor is published. Plain reads of one address that are on their way
together share one answer (`api()`, PERF-HOME-DEVICES-2342). So a plan that was published while an earlier reading was still on its way got the answer of before: a
wall display stayed on the old plan, and a viewer got no note, until something else made the map read again.

The map now reads its floor one reading at a time (`OneReading`, `screens/floor-map-live.ts`). Whoever asks while one is on its way gets one more when it is
over, the same one for all who asked, so a row of messages costs one reading and not one each. That reading is a request of its own (`own`, `api/client.ts`), so
that it does not join one that another part of the screen has sent. The press on "load the new plan" goes the same way and is kept while it waits. Opening
another floor waits for nothing: whoever asks on the new floor waits for its reading alone, and what waited on the floor before asks for nothing more.

A reading that fails leaves the map as it is, and the next heartbeat of the connection asks again. One that is never answered ends at the deadline of plain
reads (60 seconds), and the one that waits goes out.

Left as it is: a floor that is loaded again on purpose and fails (the retry, a change of who shares a room) shows the error with "try again", as before.

## What the tests show

These two fail on the code of before, and are the proof of the fix (`evidence-map-live-2820`):
- a plan that is published while the floor is read is not missed: a wall display;
- the same, a viewer. Both also hold that five messages in a row cost one more reading.

These pass on the code of before as well. They keep what was there, now that the readings go one at a time, and prove nothing about the fault:
- a reading that fails leaves the map, and the next heartbeat brings the new plan (a wall display, a viewer);
- the new plan is asked for while the floor is read: the press is kept;
- another floor is opened while this one is read: it waits for nothing and gets its own plan;
- a map that is opened reads its floor twice. Counted before and after, on a viewer's map and on a wall display, with a quick answer and with one of 400 ms: two
  readings of the floor and 17 requests in all, the same.

`unit-map-live-2820` holds the parts that are new: one reading and one that waits, another floor, a reading that is never answered (its deadline, with the real client),
a reading of its own that does not join another.

## Runs

On the server, on a tree that joins eaa85777b0 with LANDING-KEEPS-CHOICE-2880 (6190d73823), where nothing else is said. The commits after eaa85777b0 change tests and
this page only.

- `evidence-map-live-2820`: phone 15, tablet 15, desktop 15 passed. On the code of before (PC, desktop) the two of the proof failed.
- The 122 specs of the map, the wall display and the plan editor, tablet: 121 files green (394 tests passed). `evidence-plan-stills` failed on the built page, which has no
  `/src` files for it to read; on a development server its two tests passed, tablet and desktop. 795 tests were skipped by their own conditions: another size, or a
  backend that is running (`SW_LIVE=1`), which this round did not have. They are NOT_RUN here.
- The same specs, desktop, when this was written: 46 of 122 files, no other failure. The other 76: NOT_RUN on this head yet.
- Unit: 205 of the 206 specs that touch the shell, the routes, the client or the map: 2110 passed, 2 failed, both from tests of this branch and mended:
  `unit-floor-map-state` looked for the load of the floor by its old name, and `unit-map-live-2820` left an empty `document` that `unit-media-players` found. After that
  the part of the second, `unit-floor-map-state` and `unit-page-globals-2800`: 137 passed. Both parts are green on 3a9638cdd9. `unit-operate-once-2850`: NOT_RUN.
- Types of the product and of the tests, on the train at 16c6424958 with both branches (855b9cd4ab): no error. eslint of the eight files on that tree: clean. Unused
  exports: none new.
