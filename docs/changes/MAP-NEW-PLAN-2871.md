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

## Runs

On the PC, one worker.
