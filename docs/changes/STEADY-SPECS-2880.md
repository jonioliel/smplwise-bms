# STEADY-SPECS-2880 - specs that failed now and then beside other work

Branch `local/STEADY-SPECS-2880`, base 16ad8cc8de (2.87). Version 2.88. Tests only: no wait was made longer and no retry was added. Follows FLAKY-WAITS-2810.

## 1. The words of the alarm (`layout-alarm-state-full-2870`)

The test writes a state into the cards and measures whether its words fit. The home screen can read its data again between the write and the
measurement, and then the words of the demo data were measured. The state is written until it is still there once the words were fitted.
The test, not the product.

## 2. The payments of a tenant (`evidence-tenants-payments-2690`, "RESULTS-FIT-2830")

The first look at the list came before the list was read. "The first demand is another one now" was then true at once, the test took the first page for the
second, and a click landed on the row that took the place of the one it had looked at. `fitted()` waits until the page that was asked for last is
read, drawn and measured at the size its panel has, and is still so a frame later. It replaces two fixed waits of 700 ms.

The test. The same click by a person is a fault of the product, and has a branch of its own: OLD-ROWS-NO-PRESS-2880.

## 3. "Turn everything off" of a building (`evidence-mb-home-2500`, line 117)

`openHome` waited for `.hs.v2`. The screen that says the home is loading carries that class too (with `bare`), so with a late first answer the test went on
before there was a home, and pressed a key that was not there: `null`. `openHome` waits for `.hs.v2:not(.bare)`, for every test of the file: "Q64 / Q65"
read the name of the building at the same moment. The key is pressed by an ordinary press once it is enabled; it is disabled while nothing is lit, and a
press from a script on a disabled key sends nothing and says nothing.

The other press from a script in the file (the second row of the building sheet) follows a check that saw all three rows, and stays. The other specs of the
home (`*home*`, `*mb-*` and all that use the home's mocks) have no press from a script on an element that was not waited for.

Left as it is: other specs of the home wait for `.hs.v2` as well. Most go on with locators, which wait by themselves; none was changed without a failure.

## 4. Two more, whose cause is in the product by the code and the log of the gate

`evidence-map-live-2820` (line 126) and `evidence-arx-admin-default` (line 27) failed once in the same gate. Both are mended in the product and have a branch and
a note of their own: STALE-SCREEN-2880. Neither spec needs a change here.

## 5. Runs

On the PC, one worker.
"Late" and "slower" are the switches of FLAKY-LOAD-2790 (`SW_LOAD_FETCH`, `SW_LOAD_CPU`) or the same by hand; "old" is the spec of 16ad8cc8de.

| Spec | Old, disturbed | New, disturbed | New, whole file |
|---|---|---|---|
| alarm | 5 of 6 failed | 6 of 6 passed; page 4 times slower 4 of 4 | tablet, desktop and phone 8 of 8 |
| payments | failed with a late list | late list 15 of 15; late sizes 10 of 10; page 4 times slower 10 of 10 | desktop 19 passed; tablet and phone 13 passed, 6 skipped |
| home | 4 of 4 failed with a late first answer, with the message of the gate | 8 of 8 passed; page 4 times slower 6 of 6 | desktop 6 passed (the file skips the other sizes) |

`lost-edits-2820` "members of a group" with a late answer: 3 of 3. It was mended in 2.86 and has no change here. Types of the tests and eslint of the three
files: clean. NOT_RUN: the full gate, and these three specs on the test server.
