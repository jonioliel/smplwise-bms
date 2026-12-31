# STEADY-SPECS-2870 - two specs that failed only on a busy server

Both are races of the test. The screens do what they should. No wait was made longer and nothing is checked less.

| Test | Cause | Failed on demand | After |
|---|---|---|---|
| `bill-catch-up-setting-2820` "water in English ...", three devices in the 2.85 gate | The language came only from the server, so the page started in Hebrew and loaded itself again. The card had 5 seconds, and the second start of the application fell inside them | with late answers, and with a page six times slower: the message of the gate, `toBeVisible` with a navigation in its log | 10 of 10 with late answers, 2 of 2 on the slow page |
| `unit-load-failed-rest-a2-2830` "events alone ...", phone | The server "came back" while the read that entering the tab had started was still running. That read succeeded, the row and its button left, and the press waited 60 seconds for a button that was gone | with calendar answers 700 ms late | 10 of 10 with the same delay |
| the same file, "bookings that did not load ..." (failed once in the 2.83.1 gate) | the same, with the read that the opening of the home starts | with the first reads of the home late | 3 of 3 with the same delay |

## The change
- **The bill setting.** The browser knows the language as well, so the page starts once, and the spec waits for the first load of the shell (`gotoApp`). Its last step is now stricter: "a server
  without the settings has no card" was counted once, possibly before the settings had come. It now waits for the card that comes with the same answer.
- **The home calendar.** `serverBack` waits until "try again" can be pressed, and only then brings the server back: the button is locked while a read runs. `openRooms` also waits until the
  home has opened, since that starts one more read. The four places that press the button after the server came back use it.

## Release notes
None: tests only.

## Tests
Workstation, a dev server and mocked answers, `SW_LOAD_FETCH` / `SW_LOAD_CPU` of FLAKY-LOAD-2790. The runs in the table are in the phone size.
- Both files in full, desktop, tablet and phone, no delay: 75 pass. Lint and the type check of the tests pass.
- With the product broken on purpose, one fault at a time, in the phone size, each spec fails at the assertion that guards it: the choice is open to whoever may not change it; the card is
  drawn without its settings; the failure stays after a good read; the rooms leave when only the events failed; the failure is not told. The sources were put back.

NOT RUN: a full gate with this change.

## For the register
STEADY-SPECS-2870. To REVIEW once merged.
