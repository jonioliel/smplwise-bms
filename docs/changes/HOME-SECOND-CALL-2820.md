# HOME-SECOND-CALL-2820 - a second entrance that rings during a talk is seen on the home call sheet

Approved by the coordinator on 2026-12-25, for 2.82. It stands on the call element of 2.81.1 (`RING-DURING-READ-2820` and `TALK-MIC-TRUTH-2811`); in 2.81.1 it is a known limit.

## The fault

During a talk on the home call sheet (`sw-home-call`) a call from a second entrance rang with its tone and was not on the screen until the first call ended. The staff card shows "1 more", and says that the microphone of
the call behind is open, with "disconnect"; the home sheet drew neither, although it is the same element.

## The change

- "1 more" goes to the next call, and back. The call in front is never swapped by itself (PHYSICAL-CONFIRM-2540). The key has the accent colour and a bell while somebody waits there, and a phone when only the talk is behind.
- With the second call in front, a line says "the microphone is open at {entrance}" (or "is muted at"), with "disconnect", which ends that call alone.
- Both lie on the picture of the call: no key of the side moves under the finger when a second entrance rings, and nothing scrolls.
- One code for both screens: `micBehind()` and `moreCalls()` of `sw-incoming-call.ts` give the words, the state and the action; each screen only draws them. The staff card draws what it drew before.
- Answering the second call was already shared: the first talk ends, and the answer goes once the server let go of it. No new words: they are those of the staff card.

- SECOND-CALL-SPOKEN-2820: when a second entrance rings, a screen reader hears "1 more: incoming call from {entrance}", on both screens, once. When only the talk
  is behind, nothing is added: the line of the microphone is already read out. The key's name begins with the words that are seen ("1 more, next call"), also on
  the staff card. No new words. Test: `tests/evidence-second-call-spoken-2820.spec.ts` (NOT_RUN so far).

## Known limits

- Two calls that already ring when the card is first drawn: the spoken "1 more" comes together with the card, and a screen reader may skip it. Going to the next
  call while the first still rings says it again, with the other entrance.
- As on the staff card: while the browser still asks for the microphone, the line of the call behind already says "open".
- The outgoing talk of the doors screen ("talk to the entrance") is a sheet of its own and does not know about a call that rings over it.

## Tests

- `tests/evidence-home-second-call-2820.spec.ts`, three sizes: a second ring during a talk in Hebrew and English (the keys of the side stay where they were, nothing scrolls, no key covers another), light and dark, the answer to the
  second with one open microphone, a talk the server does not let go of, the first call that ends while the second still rings, "disconnect" and a muted microphone.

NOT_RUN so far: every browser test (the runner is kept for 2.81), types, eslint and the ratchets.
