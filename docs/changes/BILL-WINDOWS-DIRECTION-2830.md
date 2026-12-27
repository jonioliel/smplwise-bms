# BILL-WINDOWS-DIRECTION-2830 - the windows of a bill in English

Target: 2.83. Found when the pictures of METER-CATCH-UP-HOLD-2820 were read. The faults were in 2.81.2 already.

## What was wrong, in English only

1. The dialog of the issue lists other bills of the same days: customer, number, days. With a Hebrew name the line turned round: "16 · 2026-09-0002 · name to 30 September".
2. The window that takes a jump off showed the change of the usage and of the total with an arrow from the new number to the old one.
3. The same arrow, when a price of a tariff is corrected.

## What changed

- The name of the customer and the names of the meters are isolated (`bdi`) in `before-issue.ts`, for electricity and water.
- The arrow is the one the catalogue already has for each direction (`tr('←')`), in `bill-jump.ts` and `elec-settings.ts`.
- Hebrew looks as before. No number and no sentence changed.

## What ran (PC, 2026-12-27)

| Check | At | Result |
| --- | --- | --- |
| `bill-windows-direction-2830`, every project | the new spec on `05a5edfae7` | 9 failed (all of the English ones), 9 passed (all of the Hebrew ones), as expected |
| The same, `bill-catch-up-hold-2820`, `bill-same-days-2800`, `bill-jump-remove-2800`, `electricity-accounts` | this change | 255 passed, 6 failed. The six are the language tests of `bill-catch-up-hold-2820`: on this base they write the language on an empty page. `1ada2b4dbc`, in the tree of 2.82, corrects that, and it is not in this branch |
| ESLint of the four files | this change | clean |
| Types, the merge into 2.83, the test server | | NOT_RUN |

## Not in this change

The sentence after a corrected price ("the price will be replaced...") comes from the server in Hebrew, also in the English page.

## Release notes

- **עברית:** בממשק באנגלית, שורת החשבון האחר בחלון ההנפקה נקראת בסדר הנכון גם כששם הלקוח בעברית, והחץ בשינוי של חשבון או של תעריף מצביע מהסכום הישן לחדש.
- **English:** In English, the line of another bill in the issue dialog reads in the right order when the customer has a Hebrew name, and the arrow of a changed bill or tariff points from the old amount to the new one.
