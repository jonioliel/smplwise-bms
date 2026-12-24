# METER-TREE-MEASURED-2810 - who feeds a meter, by what was measured (research and prototype)

Branch `pilot/METER-TREE-MEASURED-2810`, on `pilot/TRAIN-2800` with METER-TREE-ONLY-MAIN-2800 merged in. Two parts, in commits of their own:

* the prototype: one pure function, `services/meter_tree_measured.py`, and its tests. Nothing in the product calls it: no route, no screen, no
  setting, no migration. All of this note but the next section is about it;
* a correction of the proposals by the names, which the product does use.

## The proposals by the names look at the building

On a site of two buildings with a main meter in each, the second main meter was proposed under the first by its name, and "Take all suggestions"
took it with no question. Now:

* a main meter that is put under another by the name alone is asked about before it is taken, unless both are known to stand in one building. It is
  the question METER-TREE-ONLY-MAIN-2800 added, with a reason of its own. The screen decides it, by the two places it already gets, so the contract
  did not change;
* a board that is chosen by its name for a kind of unit or for a shared system is chosen only among the boards that may be in the building of the
  meter. A shop is not put under the shops' board of another building, and with one such board in each building each shop gets its own.

A site with one building whose main meters were never given a place is asked once as well: nothing says that they stand together.

## The question

The screen "which meter feeds which" proposes a feeder by the names, the floors and the main meter. Where the names say nothing, or a floor has no
main meter, a person places every meter by hand. The meters themselves know more: when the load behind a meter goes up by 3 kW, the meter that
feeds it goes up by 3 kW too.

## How it decides

**What moves together.** The changes of a feeder are the changes of the meters right under it, plus what nobody measures. A regression of its
changes on those of all the smaller meters gives 1 for a meter right under it, and 0 for every other one. That holds for a meter that stands
deeper too: the board between them holds it already, so a grandparent is not taken for the parent. It is looked at in the whole load and phase by
phase, over 5, 15 and 60 minutes. Every slope has a standard error, from leaving out one tenth of the time after the other. What is sure is taken
out of its feeder and the rest is looked at again.

**The module.** Meters on one measuring module sit in one board. When at least two other meters of the module are known to be fed by one meter,
and none by another, that meter is proposed. It is the only thing that can place a meter whose load hardly moves. The module alone is never `sure`.

| Answer | When |
|---|---|
| `sure` | a week or more; exactly one meter fits; slope within 0.15 of 1 with an error up to 0.05; or it moves together and the module says the same |
| `likely` | three days or more; exactly one meter fits; slope within 0.25 of 1 with an error up to 0.10; or only the module says so |
| `unknown` | anything else, and no meter is named: too little was read, the load does not move, two meters measure the same, several fit, none fits, the only one that fits is not known to feed anything, the module and the measurements disagree |

It refuses when the load is seen in a smaller board as well (that one may stand between them), when the proposed feeder moves by clearly more than
the meter does (another machine is switched together with it), and when one view fits and the whole load over the same time does not.

## How often it is right

Invented buildings with a known truth: 111 meters, five boards under the top, boards under boards, loads nobody measures, empty units, every meter
read at its own minute. Twenty buildings that no rule was tuned on. The simulation is rough and was written with the function, so these numbers
say that the method can work, not how often it is right in a real building.

| What is known | Asked | Right | Wrong | Not said |
|---|---|---|---|---|
| 3 days, nothing placed, no module | 2220 | 1354 (61%) | 2 | 864 |
| 7 days, nothing placed, no module | 2220 | 1637 (74%) | 1 | 582 |
| 14 days, nothing placed, no module | 2220 | 1667 (75%) | 0 | 553 |
| 7 days, nothing placed, with the module | 2220 | 1951 (88%) | 7 | 262 |
| 7 days, the boards placed, with the module | 2040 | 1792 (88%) | 7 | 241 |
| 7 days, nothing placed, one meter in ten wired to a module of another board | 2220 | 1824 (82%) | 1 | 395 |
| 3 days, pairs of meters that move together, a third of the load not measured | 2300 | 934 (41%) | 16 | 1350 |

**Every wrong one was `likely`; no `sure` one was wrong.** That is not a promise: in two earlier sets of twelve buildings one `sure` answer in each
was wrong. Each time a rule was made stricter, and this last set was drawn after that and nothing was changed since. Of the seven wrong
answers with the module six are one small board: its meters were put, by the module alone, under the board that feeds it. The seventh is by the
measurements.

A `likely` answer is therefore one to ask about, never one to take unseen.

Two real sites were checked as well, for reading only. Nothing of them is in this repository; the numbers are in the report of the row. On one of
them only half a day of loads exists, on the other none, so **"moves together" was not measured on a real building over the days it needs**. The
module rule was.

## Where the series come from, and what it costs

* The load: `measure.db`, table `detail`, one row for every read (about every 5 minutes), kept `energy.measure_detail_days` (90 by default). Only
  `services/meter_history.py` opens that file, so the reading belongs there. `energy.db` holds energy by the quarter hour and is too coarse.
* The module: **the product does not know it today.** The integration of the meters reports the serial number of the module, but the mirror
  (`ha_sync.ATTR_ALLOW`) drops it on purpose, and a test holds that it is shown nowhere (`test_meters_easy_connect_2780.py`). The address of a
  meter does not say it either: the addresses of one module are not always in a row. The least that would do is an opaque key: at the sync the
  serial is turned into a keyed hash that means nothing outside the installation, and only that is stored. It needs a decision, a place to
  store it and a review.
* numpy is in the product already (`requirements.txt`; the plan detection uses it). No new dependency.

Measured on a busy PC with 4 threads. An installation is slower, and that was not measured.

| Meters | Days | The calculation | Reading the series from an invented `measure.db` |
|---|---|---|---|
| 111 to 118 | 7 | 2 s | 2 s |
| 111 | 30 | 4 to 5 s | not measured |
| 297 to 300 | 7 | 14 to 16 s | 6 s |
| 297 to 300 | 14 | 15 to 18 s | 25 s |

So it cannot run when the page opens. Once a night, in the background, over the last 14 days, with the answers kept, is enough: a tree does not
change by the hour.

## How it would look, in the screen that exists

No new screen. A row that has a proposal has the button "Suggested: X" already, and its reason. Three reasons are added:

* its load changes together with X;
* its load changes together with X, and so do the other meters of its module;
* the other meters of its measuring module are fed by X.

`sure` is taken with "Take all suggestions". `likely` is asked about first, with the names, in the question METER-TREE-ONLY-MAIN-2800 added.
`unknown` has no button, as today. The contract would get three values of `suggestion` and one new field, the level. A proposal by the measurements
goes before one by the name when they disagree, and then it is asked about, whatever its level.

## What the owner has to approve before it is built

1. Proposals that rest on measurements and on the module, and the words of the three reasons.
2. Storing which meters share a module, as an opaque key and never as a serial number.
3. That `sure` is taken together with the others without a question.
4. A calculation once a night, and keeping its answers.
5. Whether a meter without a proposal says why ("its load hardly changes, so there is no way to tell").

## What is still open

* A week or more of 5 minute loads from two real buildings whose tree is known, before "moves together" is switched on anywhere.
* The time on the hardware of an installation, and its memory.
* Solar production or a generator behind a meter: its load goes down when the others go up. The function then says `unknown`, or places the meters
  beside it less often. Not tested.
* A meter that was moved to another board in the middle of the days that are looked at.

## Tests

The names: `smplwise_vms/backend/tests/test_meter_tree_names_2810.py`, one case in `frontend/tests/unit-meter-control-2780.spec.ts` and two in
`frontend/tests/meter-tree-weak-offers-2800.spec.ts`.

* On the server: the two cases of the boards FAILED on the code before the correction, as they should. After it `test_meter_tree_names_2810.py`,
  `test_meter_tree_only_main_2800.py`, `test_meter_control_server_2780.py` and `test_meter_parts_2790.py`: PASS, 101 of 101.
* On the screen: **NOT_RUN** - the unit case and the page cases, before the correction and after it, `tsc` and `eslint`. The work on 2.81 was put on
  hold before their turn in the queue came. They have to run, and the cases have to fail on the code before the correction, before this is merged.

The prototype: `smplwise_vms/backend/tests/test_meter_tree_measured_2810.py`, with invented buildings only. Run on the test server on the code
of `e93797a3d7`, together with `test_gate_hygiene.py` and `test_setting_callers_2440.py`: PASS (exit 0). One of these cases (two meters that
measure exactly the same) crashed an earlier version of the function; it was corrected before the first commit.

NOT_RUN: "moves together" on a real building over the days it needs (no such data); anything in the product (nothing calls the function); the time
on an installation.

## Rows for the register (the lead adds them)

`tasks.json`: `METER-TREE-MEASURED-2810`, "Who feeds a meter, by what was measured: research and a pure function", state REVIEW, release 2.81.0,
depends on METER-TREE-ONLY-MAIN-2800 for the question before weak proposals are taken.
`test_catalog.json`: `METER-TREE-MEASURED-2810-UNIT`, `python -m pytest tests/test_meter_tree_measured_2810.py`, size S; and
`METER-TREE-NAMES-2810-UNIT`, `python -m pytest tests/test_meter_tree_names_2810.py` with the two frontend specs above, size S.

## Rollback

The prototype: delete the two files, nothing calls them. The names: revert the commit; nothing is stored differently.
