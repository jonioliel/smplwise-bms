# VIRTUAL-METER-UI-2810 - the screens of the virtual meters

Row `VIRTUAL-METER-UI-2810`, version 2.81. Branch `pilot/VIRTUAL-METER-UI-2810` on `pilot/VIRTUAL-METER-2810` (the server, `docs/changes/VIRTUAL-METER-2810.md`), with `pilot/TRAIN-2800` merged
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
   changed by hand, changes nothing. Where the meter between two others is taken out, the lowest is held against the next one above it.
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
- The wizard warns about a copied formula only. Meters that a person chooses one by one are not checked against the diagram: that is a question to the owner.
- "8 of 8" of a month beside a marked day in its chart: `VIRTUAL-METER-2810.md`, "Known limits".

## Tests

| File | What |
| --- | --- |
| `tests/unit-virtual-meters-2810.spec.ts` | the shapes, the sentences in both languages, the demo against the contract, and that no module which counts meters imports the virtual ones |
| `tests/unit-virtual-meters-pages-2810.spec.ts` | the pages in a browser: the meters page, meter control, the page of one, the dialog, an account, a viewer, a server that knows none, 107 meters, and every size in both languages with the names that break a screen (`SW_UNIT_PAGES=1`) |
| `tests/evidence-virtual-meters-2810.spec.ts` | the pictures (`SW_EVIDENCE=1`) |

The layout tests compare with the same page of a building without virtual meters: what is cut there too belongs to the page, and is not counted here.

## What ran (2026-12-24)

**The answer to the independent review** (at `f6c711a79b`: the warning in the wizard, the late answer, the probable double count on the page) has four new tests. `unit-virtual-meters-2810` ran on the PC: the
probable double count was red with the old `words.ts`, and the whole file passes with the fix (19 passed). The two in `unit-virtual-meters-pages-2810` (the warning in the wizard, the late answer) are
NOT_RUN, neither red nor green: those two faults were confirmed by reading the code only. They run with the rest on the test server.

**The second look of the reviewer** (at `dc6d90637c`): with a board, a shop and a cooler behind the shop in one formula, taking out the shop alone hid the warning. The test of three levels was red on the old
`model.ts`, and the whole of `unit-virtual-meters-2810` passes with the fix (20 passed, PC). A formula that is changed by hand while a copy is on its way now stays; its check in the page test is NOT_RUN.

`pilot/TRAIN-2800` was merged in twice (`6f46ee40d5`, `33ae6a8914`), the last time at its `157eec0f02`.

Then the server branch `pilot/VIRTUAL-METER-2810` was merged in with the train it holds (`36b7b0ebcb`), at `a97b6abb70` and again after its last fixes. Six files were in conflict and both sides are kept. On the
meters page the numbers above the list follow the settings of `METER-SUM-SETTINGS-2800`, and the list of virtual meters is no area for them. **Apart from that one file nothing of the frontend ran on this merge yet: types,
ESLint, the other unit tests, pages, build and pictures are NOT_RUN.** They run on the test server after the full gate of 2.80, with the wide runs of the server.

Before that merge:

| Check | At | Where | Result |
| --- | --- | --- | --- |
| 103 files of unit tests: the virtual meters, meters, electricity, i18n, and all that scan the sources | `ea254eb735` | runner | 930 passed, 1 skipped |
| Types of the product and of the tests, ESLint on the changed files, the generated types | `ea254eb735` | runner | NOT_RUN: in the queue |
| `unit-virtual-meters-pages-2810` and the page tests of meter control | `ea254eb735` | runner, PC | NOT_RUN: in the queue |
| The existing screens of the meters, the accounts and the dropdowns | `ea254eb735` | runner | NOT_RUN: in the queue |
| The build and its first load against the budget | head | PC | NOT_RUN: in the queue |
| The tests of the server: energy, meters, migrations | `ea254eb735` | runner | NOT_RUN: in the queue. Two files of the server were in conflict, and both sides are kept |
| The whole round, and the baseline images of the screens that changed | | runner | NOT_RUN: after 2.80 |

Before the merges, on the PC: types and ESLint clean and 21 unit tests at `6fe55452f4`; the 36 page tests in two rounds; 64 pictures at three sizes at `b2582d5c15`; the pages of meter control that were there before, 45 passed and 1 failed because the
first page did not load in 90 s.
