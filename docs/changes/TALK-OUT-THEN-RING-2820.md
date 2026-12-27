# TALK-OUT-THEN-RING-2820 - an entrance rings during a talk this person opened

Approved by the coordinator on 2026-12-25, for 2.82. It stands on `HOME-SECOND-CALL-2820`. In 2.81.1 it is a known limit: "end the open talk first, and then answer".

## The fault (found by reading the code)

A talk can be opened with no call: "talk to the entrance" on the doors screen of the home interface, and "dial the station" (or the talk of the live picture) in the station's drawer. When another entrance rang meanwhile, its call
covered that talk with nothing that said that the microphone was open, and the answer was refused with "you already talk to another station": the call element knew only the talks it had opened itself.

## The change

- `wiskey/page-talks.ts` knows the talks of the page, whoever opened them. The wait of RING-DURING-READ-2820 until the server lets go of a talk moved there from `sw-incoming-call.ts`, unchanged.
- The call that comes says "the microphone is open at {station}" (or "is muted at"), with "disconnect", on the staff card and on the home sheet, in the place of a talk of another call. "Disconnect" ends the talk as its own
  button does; no "hang up" of a call goes to the station, for there is no call.
- The answer ends that talk first, and goes once the server let go of it. If it did not within 5 seconds nothing is sent, and the call says why, as between two calls.
- A talk that the server gave means that it holds no earlier one of this person, so the earlier ones are not asked about again.
- No new words. `wk-talk-button` got the name of its station.

## Known limits

- A talk in another tab or on another device is not known here: the answer is refused and the call says so.
- The other way round is as before: who opens a talk from the drawer during an answered call is told that they already talk to another station.
- While the browser still asks for the microphone, the line already says "open".

## Tests

- `tests/evidence-talk-out-then-ring-2820.spec.ts`, the home interface and the station's drawer, three sizes: the line and "disconnect"; the answer after the server let go of the talk, with one open microphone; a talk that is not let go of.

NOT_RUN so far: every browser test (the runner is kept for 2.81), types, eslint and the ratchets.
