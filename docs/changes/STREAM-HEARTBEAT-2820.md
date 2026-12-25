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
  comes after the newer one. The read of the calls ends after 8 seconds (RING-DURING-READ-2820); every other read keeps 60.
- A station's details that did not come in their 8 seconds are read again (`sw-incoming-call`). The failure was kept to the end of the call, so on a slow server every "answer" opened the station's screen without talk.

Not changed: an event stored between the first answer of the list and the first opening of the socket (a moment, when the screen opens) still waits for the next reading. The notification centre does not read
again when `/me/ws` is back; it waits for its poll. No migration, no setting.

## Tests

- `tests/test_stream_heartbeat_2820.py`: a busy socket through the time of four heartbeats, scaled down; `SW_STREAM_REAL=1` runs the real two minutes.
- `tests/evidence-events-reconnect-2820.spec.ts`, `tests/unit-sockets-2439.spec.ts`.
