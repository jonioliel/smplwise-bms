# RING-DURING-READ-2820 - a ring is not lost while the list of calls is being read

Approved by the coordinator on 2026-12-25. First commit of `STREAM-HEARTBEAT-2820`, independent of the rest: it touches the call element alone, whose file is the same in 2.81.

## The fault (in every version since the call banner)

A ring reaches the screen in two steps: the notice `intercom_refresh` says "something changed", and the screen reads `GET /intercom/calls/active`. A notice that came while another read was on its way was
dropped (`if (this.loading) return`). When the answer on its way was older than the ring, the banner and the ring tone waited for the next poll: 20 seconds. A shorter ring never appeared on that screen.
The end of a call waited for the 3-second poll. The staff banner (`sw-incoming-call`) and the home sheet (`sw-home-call`) are one element, so both had it.

Not affected: the call log, the notification to the phone (`door.ring`), and a reconnect of the socket (the screen reads the list again when it opens, and every 4 seconds while it is down).

## The change

- A notice during a read is kept, and one more read follows. However many notices came, one read waits, never more, and only a new notice starts another.
- Reads because of a notice start at most twice a second (`NOTICE_GAP_MS`). A ring after a quiet moment is read at once, as before.
- An element that left the page during a read (staff screen to home screen) starts nothing when the answer comes. It went on reading every 20 seconds and rang beside the new one, and mute did not reach it.
- The same for the read after answer, decline and hang up.
- The read of the calls has a deadline of its own, 8 seconds (`CALLS_DEADLINE_MS`; every other read keeps 60): a ring no longer waits a minute for a read that hangs.
- A read that failed after a notice is tried again after 4 seconds, not after 20 or 60: five reads for a notice (`RETRY_READS`), then the usual pace, so a long outage makes no load. A refusal (403) is not tried again.
- Privacy: who pressed "answer" and left the screen before the station's details came got an open microphone with no button to end it. After every wait `answer()` checks that the element did not leave the page
  (also when it came back): no microphone is opened, no answer is sent, and what was opened is closed. The same when the call itself left the list, was hidden, or its station's own screen opened meanwhile: a microphone is never opened for a call that is not drawn.
- One talk at a time. Answering a second call during a talk sent the answer while the server still held the first talk: the second station was answered with no sound, and the first went on hearing. Now the open
  talk ends first, and the answer goes once the server let go of it (`stopTalk` says 404 `intercom_talk_not_found`; asked every 300 ms, 5 seconds at most). If it did not, nothing is sent and the call says
  "you already talk to another station". The first station gets no hang up: its call stays in the list as answered, with "talk ended" and its own end button.
- A talk of a call that is not in front has a line of its own over the picture, "the microphone is open at {station}", with "disconnect".
- The answer button is busy from the press: a second press while the details of the station were on their way sent a second answer.
- The banner's read of a station's details ends after 8 seconds (`DETAILS_DEADLINE_MS`): a pressed answer keeps "decline" busy while it waits. Details that did not come in time are read again: the first press says so and stays, the next one has a read of
  its own, and only when that one is late too the station's screen opens, with the line that there is no talk from here. Any other failure opens it at once, as before.

## Known limits

- For 2.82: a talk opened from the station's own drawer or in another tab is not known here; the server refuses the second one, and the call says so.
- A talk request that reached the server and whose answer was lost counts as "no talk": the server may hold the place for 15 seconds more, and a second call answered then has no sound.
- While the browser still asks for the microphone, the line of the call behind already says "open".

## Tests

- `tests/evidence-ring-during-read-2820.spec.ts`: both screens, an answer held back with a ring and with an end of a call in the middle, a storm of notices, an element that leaves (and comes back), a read that hangs, a read that failed, an answer whose screen was left or whose call ended or was left with the answer on its way, details that come at the second press or never, and two calls: answered in turn, not let go of, the second one ends meanwhile, and "disconnect".
- `tests/unit-incoming-calls.spec.ts`: the wait of a notice.
