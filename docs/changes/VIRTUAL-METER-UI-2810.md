# VIRTUAL-METER-UI-2810 - the screens of the virtual meters

Row `VIRTUAL-METER-UI-2810`, version 2.81. Branch `pilot/VIRTUAL-METER-UI-2810` on `pilot/VIRTUAL-METER-2810` (the server, `docs/changes/VIRTUAL-METER-2810.md`), with 2.80.0 (`647109dc5`) merged
in. No server code and no migration of its own. The owner approved the mockup on 2026-12-23.

A virtual meter is a sum of meters with a name: "all the shops", "the main meter less the units". There is no device behind it, so it says "virtual" wherever it stands.

## Where it stands

| Address | What | Permission |
| --- | --- | --- |
| `#/infra/electricity/meters` | a group on top of the list, an entry among the areas (`area=_virtual`), the button that makes one (`dlg=virtual`) | `energy.view`; the button `energy.manage` |
| `#/infra/electricity/control` | a group on top of the list and of the tiles, an entry among the places (`place=_virtual`), the comparison (`ids=vm-...`) | `energy.view` |
| `#/infra/electricity/control?meter=vm-...` | the page of one: `part` = now, charts, use. `dlg=virtual` opens the dialog on it | `energy.view`; the dialog `energy.manage` |
| the formula step of the account wizard | a menu "virtual meter" that copies the formula | as the wizard |
| the page of an account | "show as a virtual meter" | `energy.manage` |

It is the address of a meter (`href.meter`), so no new page is in the catalogue. The id tells the two apart: a virtual meter begins with `vm-`.

**It is never counted with meters.** Not in the tiles of the meters page, "reporting", the numbers on top of meter control, the scale of the tiles, the counts of a floor, the diagram or the alerts. The modules that count
meters do not import it, and a test keeps it so (`tests/unit-virtual-meters-2810.spec.ts`).

## The modules

| File | What |
| --- | --- |
| `api/electricity-virtual.ts` | the only module that asks `/energy/virtual-meters*`; the types are the generated ones |
| `virtual-meters/store.ts` | the list, read once for every page and again every minute; the lines every five minutes. 404, 501 and 403 are "there are none" |
| `virtual-meters/model.ts`, `words.ts` | the shapes and the sentences, with no DOM |
| `virtual-meters/marks.ts` | the word "virtual" and "7 of 8 counted" |
| `virtual-meters/dialog.ts`, `page.ts`, `bars.ts` | making and changing one; its page; its days |
| `electricity/virtual-mock.ts` | the demo without a server, by the contract |

The frontend adds no meters up: every sum is the server's. The two exceptions are inside one virtual meter: a meter times its factor, and the line "apartments, 48" of "what is counted" when it has more than twelve meters.

## What is said about a number

- `counted` of `of`, orange when somebody is missing. Under it: who, why, since when, and which way the real number lies (`actual`).
- The chart of its load tints the time in which a meter is missing and names it. In a chart of several lines its own line is broken there (`ChartLine.lacks`). A meter that was not measured in the whole time is said once, under the chart.
- A day in which not every meter is counted is hatched. A day nobody read has no bar.
- Nothing known is a dash. A value below zero is shown as it is.
- After a change of the meters the charts of the past follow the new definition, and a line under them says when it was changed.

## Decisions made here

1. **The group comes first in every grouping** (floor, kind, board): a sum belongs to no board.
2. **A state filter hides them.** "Not reporting" is a state of a meter; a sum has "7 of 8".
3. **Under "phases" and "quality" they are not in the list.** In their own entry the page says why and offers the load.
4. **"All the shops" stands as one mark** in the dialog while all of it is there, and leaves with one press.
5. **The name an offer gave is replaced by the next offer; a name a person typed stays.**
6. **The offer is sent as the source only while the sum still is that offer.** With other meters it is a sum of its own, and the system has nothing to ask about it later.
7. **A sum with a meter counted twice can be saved.** The dialog warns and offers to take the meter out, and the page goes on saying it. What goes is the
   meters inside; where only their board would be left, which is no sum, the offer is to take the board out.
8. **Copying into an account keeps the meters of step 1** beside those that came with the formula. When the copied formula counts a meter twice, the step says what would be charged twice, for as long as
   both stand in the formula on the same side. It does not block. The last choice wins, and a copy that comes after the step was left, or after the formula was
   changed by hand, changes nothing. **The same is said about meters that a person chooses one by one** (the owner, 2026-12-24): a meter and one behind it, at any depth, in a new account and in one that is
   changed. It is a warning only, and saving is not blocked. The sentence is the one of the copied formula. The step asks the server (`POST /energy/virtual-meters/check`, nothing is saved) a quarter of a
   second after the last choice; when there is no answer there is no warning, and nothing waits for it. Where the meter between two others is taken out, the lowest is held against the next one above it.
9. **The dialog that removes a meter says in which virtual meters it is counted.**
10. **The invented building has no virtual meters unless the address asks** (`?mockup=meters&virtual=some|new|twice|off`), so the pictures and the tests of the other rows did not change.

## Against the mockup

Every picture of the mockup has its screen: the meters page, the list, the tiles, the comparison, the page of one with its charts, the dialog with its offers and its warning, a building with none, and the longest names.

The three approved pictures (the meters page at three sizes) beside the built page, and every sentence of the mockup against the catalogue. What differs:

- The offers are named by the server, so "main less the units" of the picture is "main board less the units": the name of the main meter is in it.
- The virtual meters stand by name. In the picture they stood in the order in which they were made.
- "87 of 90" where the picture says "86 of 90": on the meters page the number is of the day, and a meter that went silent at noon has a part of the day. On its own page "now" says 86.
- More than the mockup, by the approved plan and the contract: a new meter that fits a virtual one is offered on its page (add, or leave out for good), an account can be shown as a virtual meter, and the dialog that removes a meter names the
  virtual meters it is counted in.
- Not in 2.81, by the approved plan: water, alerts on a virtual meter, and readings, phases and voltage of one.

## Known limits

- The days and the hours of the charts are those of the clock of the browser, as in every chart of meter control (`meter-control/when.ts`, `model.ts`), while the server cuts its days by the clock of the
  site. In a browser of another time zone a day can stand without its bar. To change it is a matter of all these charts together.
- On a tablet held upright the summary strip of the meters page is 8 px too wide with a number of six digits, and in English the list of the energy is 2 px too wide. Both are so in a building without
  virtual meters too, and are not changed here.
- "8 of 8" of a month beside a marked day in its chart: `VIRTUAL-METER-2810.md`, "Known limits".

## Tests

| File | What |
| --- | --- |
| `tests/unit-virtual-meters-2810.spec.ts` | the shapes, the sentences in both languages, the demo against the contract, and that no module which counts meters imports the virtual ones |
| `tests/unit-virtual-meters-pages-2810.spec.ts` | the pages in a browser: the meters page, meter control, the page of one, the dialog, an account, a viewer, a server that knows none, 107 meters, and every size in both languages with the names that break a screen (`SW_UNIT_PAGES=1`) |
| `tests/evidence-virtual-meters-2810.spec.ts` | the pictures (`SW_EVIDENCE=1`) |

The layout tests compare with the same page of a building without virtual meters: what is cut there too belongs to the page, and is not counted here.

## What ran (2026-12-24)

All on the test server unless it says PC.

| Check | At | Result |
| --- | --- | --- |
| Types of the product and of the tests, the generated types, ESLint on the changed files | `f1e1cd1919` | clean |
| The unit tests: the virtual meters, meters, electricity, i18n, and all that scan the sources | `f1e1cd1919` | 955 passed, 1 skipped |
| `unit-virtual-meters-pages-2810`, the whole file | `960ddb10ff` | 38 passed |
| The pages of meter control that were there before | `0c43fbcfb5` | 76 passed; the tabs again at `f1e1cd1919`, 11 passed |
| The existing screens of the meters | `0c43fbcfb5` | 171 passed, 93 skipped |
| The existing screens of the accounts and the dropdowns | `0c43fbcfb5` | 336 passed, 4 failed under load, and cut off at 50 minutes. The four alone: passed |
| `layout-electricity`, which was cut off there | `0c43fbcfb5` | a part of its widths only: 4 passed, 8 skipped. The rest is NOT_RUN |
| `layout-audit30-e-infra`, the dropdown layouts, `compare-dropdown` | `0c43fbcfb5` | 67 passed, 1 failed (below); `compare-dropdown` again at `f1e1cd1919`, 24 passed |
| The build and its first load against the budget | `0c43fbcfb5` | within the budget |
| The pictures at three sizes | `0c43fbcfb5` | 72 passed |
| The tests of the server | `0c43fbcfb5` | no failure: `VIRTUAL-METER-2810.md`, "Tests" |
| **The warning about meters chosen by hand**, with the wizard of `960ddb10ff` | `19f6c67acd` | 8 failed as expected (four sizes, two languages). The ninth passed: the dialog of a virtual meter had the warning before |
| The whole of `unit-virtual-meters-pages-2810` | `19f6c67acd` | 46 passed, 1 failed: the test pressed "next" while the step was closed, as it is after every change until the formula was tried on the last month (so in 2.80 too). The test waits for the button now; at `469121fcfb`, which changes only that, the nine tests of the warning ran three times each: 27 passed |
| `electricity-wizard` | `19f6c67acd` | 27 passed |
| Types, and ESLint on the three changed files | `19f6c67acd` | clean |
| The pictures at three sizes | `19f6c67acd` | 75 passed, 24 skipped |
| The baseline images of the screens that changed | | NOT_RUN: with the train |

What the failures were:

- `unit-virtual-meters-pages-2810` at `0c43fbcfb5`, 3 failed: a sum was read while the page still said "loading"; the delete was pressed before the dialog had its meter; the summary strip of "Known limits", which the
  test now compares with a building without virtual meters. Beside the third stood a real fault: the list of virtual meters was cut on a tablet held upright when the numbers are long. Fixed in
  `meter-control/overview.ts`: there it has no column "reading now", and the name gives way.
- At `706f74e962` and `f1e1cd1919` other tests read a list before it had come (`960ddb10ff`).
- `compare-dropdown:175`: two presses inside one drawing. The test waits for each press.
- What the scans of the merged tree found (words, exports that nobody uses, three sizes in px) is fixed in `f1e1cd1919`.

The answers to the independent review have tests: the probable double count on the page and a chain of three levels were red on the old code (PC). The warning about a copied formula and the late answer were confirmed by
reading the code, and their tests ran only on the fixed code.
