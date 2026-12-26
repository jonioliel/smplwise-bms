# STREAM-HEARTBEAT-2820 - one heartbeat for the push sockets, and no event lost at a reconnect

Approved by the coordinator on 2026-12-25. On top of `MAP-LIVE-STATE-2820`. The ring fix is a commit of its own: `RING-DURING-READ-2820.md`.

## What happened on a busy site

| Socket | Kept from this person | Heartbeat before | What the screen did |
| --- | --- | --- | --- |
| `/events/ws` | events of cameras he may not see | 30 s after the last item in the queue, sent or not | silent for 75 s, so the browser replaced it, every 75 to 95 s |
| `/intercom/ws` | nothing: every notice is sent | same wait, but every item is a frame | no fault |
| `/ha/ws` | devices and maps he may not see | fixed in `MAP-LIVE-STATE-2820` | - |
| `/me/ws`, `/wall/ws` | - | by the clock | no fault |

While the events socket was away its events were not told, and both event lists did not read again, so those events were missing until the page was loaded again. No event was shown twice: the lists are by id.

## The change

- `services/page_sources.PushLine`: what is sent on a socket, and when a heartbeat is due - 30 seconds after the last frame SENT. `/ha/ws`, `/events/ws` and `/intercom/ws` use it.
- `/events/ws` subscribes before it accepts the socket: no event falls between the two.
- Both event lists (security events, sensor events) read again when the socket is back. The first opening reads nothing more.
- An event told while a list is on its way is put on the list that arrives (security events), or the list is read once more (sensor events).

- A read of the ringing calls that hangs (`sw-incoming-call`): when a notice waits for a read that is open for 5 seconds, a new read goes beside it, two at most. The older answer is dropped when it
  comes after the newer one. When the newer one failed, the older answer is shown and the list is read again at once, and an older answer never ends the quick tries of a notice. The read of the calls ends after 8 seconds (RING-DURING-READ-2820); every other read keeps 60.

Not changed: an event stored between the first answer of the list and the first opening of the socket (a moment, when the screen opens) still waits for the next reading. The notification centre does not read
again when `/me/ws` is back; it waits for its poll. No migration, no setting.

## One head for the calls of 2.82

This branch carries `TALK-OUT-THEN-RING-2820`, `HOME-SECOND-CALL-2820` and `SECOND-CALL-SPOKEN-2820` too, on 2.81.1. All of them change `sw-incoming-call.ts`, so they are reviewed, tested and put on the train
together. The reads of the list are of this row; the talks of the page, the line of the microphone behind and the answer are of the others.

## Tests

- `tests/test_stream_heartbeat_2820.py`: a busy socket through the time of four heartbeats, scaled down; `SW_STREAM_REAL=1` runs the real two minutes.
- `tests/evidence-ring-during-read-2820.spec.ts`: the storm of notices runs on the clock of the page, at most 10 reads in three seconds whatever the machine does; a read hangs, the one beside it brings a call,
  the late answer ends nothing, and a later read without the call closes the microphone; the older answer comes before or after the newer read failed, and the ring does not wait for the usual poll.
- `tests/evidence-events-reconnect-2820.spec.ts`, `tests/unit-sockets-2439.spec.ts`.

NOT_RUN on the joined head so far: every browser test, the full unit pack, types, eslint, the build and the ratchets. In plain node, on
this head, for the staff card and the home sheet: the talks, the stuck read and the order of the two reads passed (the last one failed before the fix, 4 checks of 4).
