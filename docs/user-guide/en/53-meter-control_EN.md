# Infrastructure > Electricity meters > Meter control

Source: original (English edition of `docs/user-guide/he/53-meter-control_HE.md`, version 2.78). The pictures of the row are of an invented building.
**Not checked against real meters.**

## What it is

Every meter of the building on one screen, with every value the meters measure: power, voltage and current of each phase, power factor, frequency and the
energy counter. The screen only reads: **nothing is written to a meter**, and it changes no account, bill or reading.

The tab stands beside Meters, Accounts, Bills and Customers. Whoever has `energy.view` for the whole installation sees it.

## How do I... (viewer and operator)

1. **See all the meters:** Infrastructure > Electricity meters > **Meter control**. On top: the power now, today's consumption against yesterday until the same
   hour, how many meters report, and the alerts. Below: the tree of floors and areas and the list of the meters. Choose a group of values (power, phases, energy,
   quality), a grouping (floor, unit type, board) and a state. **All meters at once** shows a tile for every meter.
2. **Open a meter:** press its row. The page of a meter has five parts: now, charts, consumption, readings and calibration, management. The same page opens from the
   side window of the meters page ("All values"), from the account and from the customer card, and Back returns to where you came from.
3. **See what feeds what:** **Line diagram**. Each board shows the difference between what it measures and the sum of the meters under it. A difference is marked
   "computed". From version 2.81.2 there are two views, and the diagram opens on "Whole tree":
   - **Whole tree:** every meter on one screen, without scrolling. A meter that feeds others spans all it feeds, and its line is as thick as its load. Each board shows its load, the percent of the
     board above it, how many meters are under it and how many of them to check. A board that does not report is marked. Every number that is the sum of the meters under a board says "computed". When only some of them are measured the mark says how many, for example 17/18; a very narrow board shows a warning sign in its place. When meters are missing from a difference, it says how many. When there are too many meters for
     one screen the tree goes in pages, whole floors on each. When there are more levels than the screen has room for, a low board is one tile with the number of meters under it, and a press opens
     it. Press a meter to open its page; the arrow keys go from meter to meter.
   - **One board:** a single board with what is under it. "To check" counts all the meters under the board, on every level. The button "This board only" on every board opens it too. The device remembers your choice.
   - **Not placed yet:** in the whole tree, the meters nobody said what feeds them stand outside it. **Place them** (`energy.manage`) opens the setting.
   - **On a phone:** the boards stand one under the other, and a press opens the meters of a board in its place.
4. **Compare meters:** **Compare**, up to four in one chart, in units or as percent of each one's own peak.
5. **Check the alerts:** **Alerts**, the ones that stand now or the ones that ended, with the time they began and how long they lasted.
6. **Set the limit of a meter** (`energy.manage`, for a water meter `water.manage`, from version 2.80): the page of the meter > Management > **Power limit**, for a water meter **Flow limit**. It is
   the highest value the meter can measure. A reading above it waits for the next one before it is counted. For a meter behind a transformer the system offers how much
   the transformer can carry. It is only an offer: nothing changes until it is saved. The new limit holds from the next
   reading, and past days and bills do not change. A number ten times larger or smaller than the limit now is saved only after it is confirmed: it is usually another unit, for
   example MW and not kW, or cubic metres and not litres. The offer is for a transformer with a 5 A output. With a 1 A output it is 5 times too
   high.

The address keeps the choices, so a link opens the same view or the same meter.

## How to read a value

| On the screen | What it says |
|---|---|
| 0 | The meter was read now and the value is 0 |
| A dash | No value. The reason is written next to it. A missing value is never shown as 0 |
| "Late" and a time | The last reading is more than 20 minutes old. This is the last value, from the time written |
| "Not reporting" | No reading within the time that was set: 60 minutes unless changed. The meters list, the control page, the alert and the bill all use it. One meter can have a time of its own |
| "computed" | The system calculated it: an imbalance, a board difference, the sum of a floor |
| "Partial" | The sum lacks meters that were not read |
| "Units 290, difference 10" beside the use | The main meter measured 300 and the units measured 290. The difference is use that has no meter of its own, or a meter without a number. The meters page, the home page and the monthly report say the same number |

A negative power factor is capacitive. It is not an alert, and the check looks at its size.

## Setting: which meter feeds which (`energy.manage`)

Settings > System and infrastructure > Infrastructure > **Which meter feeds which**.

1. For every meter choose the meter that feeds it. A meter fed by the electricity company is "Main supply".
2. The system suggests a place by name, floor and unit type, and says what the suggestion rests on. **A suggestion is never saved by itself:** accept them one by one or all
   at once, then save.
3. **Choose several meters** adds a switch to every row: mark the meters and place them together.
4. All the changes are saved at once. A circle, in which meters feed each other, cannot be saved. If somebody else changed the setting meanwhile, the list is updated and your
   changes stay, to be saved again.

Without this setting the rest of the screen works, and the diagram offers to set it.

## Setting: when an alert opens, and whether a message is sent (`energy.manage`)

Settings > System and infrastructure > Infrastructure > **Meter alerts**.

| Alert | When | Default |
|---|---|---|
| Not reporting | no reading for the time that was set; the meters list, the control page and the bill use the same time | 60 minutes (15 to 1440) |
| Voltage out of range | a phase outside the range | 230 V, 10% |
| Phase imbalance | the current of a phase far from the mean | 40%, from 5 A |
| Low power factor | under the limit, with a real load | 0.92, from 2 kVA |
| Board difference | between a board and the meters under it | 5%, from 1 kW |
| Never counted | the meter reports, and its counter is 0 | no limit; check the wiring |

An alert opens and closes after 10 minutes and is kept for 12 months. These times can be changed.

**A meter that reports at another pace.** A meter that reports once a day was "not reporting" for most of the day. Under "Not reporting after" press **A different time for a
meter**, then choose the meter and a time, 26 hours for example. The same is on the page of the meter: Manage > **Reporting time**. "As all the meters" gives it back to the
general time. One meter can have from 15 minutes to 14 days.

**Messages are off by default.** The alerts always show on the screen, and a message is turned on for each kind apart. Who gets it and how is set in the notification settings of the
system. Only a person with `energy.view` can get one.

## Transformer ratio: what it is, and how to correct it (`energy.manage`)

A meter that is connected through a current transformer counts only a part of the energy. The **transformer ratio** is the number it is multiplied by, and it
is printed on the transformer: 200/5 is 40. The system multiplies, so every consumption and reading on the screens is the real one. A number you type is always the
number written on the meter.

When the ratio was entered wrong, the meter does not have to be replaced (version 2.80):

1. Infrastructure > Electricity meters > Meters, press the meter, **Transformer ratio**.
2. Type the right ratio and the date it is right from.
3. The screen shows what the consumption will be after the correction, month by month. Nothing is saved before **Save the correction**.

**An issued bill does not change.** When the date falls inside a period that has a bill, the screen names the bill and offers the first date the ratio can be corrected
from. Drafts are worked out again. When the place passed to another customer at an hour of that day, and the final bill
of who left was already issued, the ratio can be corrected from the same day (from version 2.81). The correction begins exactly where that bill ends, and the screen says the hour.

**A meter that was replaced in the middle of a day.** A correction from the day of the replacement applies only to what the new meter counted; what the old meter counted that
day stays as it was. When the replacement is old and its readings are not kept any more, the screen and the bill say that the division of that quarter hour is an estimate.
When the hourly data is not kept any more either, the correction starts the day after, and the screen says which day stays at the previous ratio.

**A meter with a calibration that was replaced in the middle of a quarter hour (from version 2.80).** The calibration applies exactly to what the old meter counted, and the new
meter is counted without it. Before, the quarter hour they share was divided by time, and the consumption around the replacement was slightly different. Bills that were
already issued do not change, and replacements made before 2.80 stay as they were.

**A meter with a calibration.** If a calibration was set to put the same wrong ratio right, set a new one with factor 1 from the same date: otherwise the difference is counted twice. The screen reminds you of it
before you save.

**Power and current (from version 2.81).** The charts and the files of power and current show the corrected ratio too, from the date of the correction. In the hour in which the
correction was saved a value can be missing, when its readings were already deleted.

When a meter with a transformer ratio is replaced, the screen also asks for the ratio of the new meter. In a bill of such a meter, the number written on the meter is
beside the reading at the start and at the end of the period.

## The place of a meter

The unit or the floor of an electricity meter is set on the page of the meter: Infrastructure > Electricity meters > Meters, press the meter, **Place** (`energy.manage`). From
version 2.81 it is the same for a water meter: Infrastructure > Water > Meters, press the meter, **Place** (`water.manage`). A meter without a unit is shared, for example irrigation.

## Setting: how long the data is kept (`system.configure`)

Settings > System and infrastructure > Infrastructure > **Data retention**.

| What | How long | Range |
|---|---|---|
| Measurements, every 5 minutes | 90 days | 1 to 366 |
| Hourly summary | 26 months | 1 to 120 |
| Raw readings | 90 days | 7 to 366 |
| Quarter-hour data | 26 months | 3 to 120 |
| Bills and PDF files, electricity and water | 7 years | 1 to 15 |
| Drafts that were not issued | 30 days | 7 to 365 |
| State history of the meters, under "General history" | 30 days | fixed |

At the top: the space in use now, the most it can be when the times are full (by the number of your meters), and the free space on the disk. If the space will not be enough, it
says so.

**A shorter time deletes data.** The date is written next to the field, and a question with the same date comes before it is saved. The data is deleted within the hour and
cannot be restored. The file of the measurements itself does not get smaller: it stops growing, and the space serves the next readings. A longer time does not bring back
what was deleted.

**What is not deleted:** data inside the period of an open draft, and the quarter hours of a day that was split between two customers (a turnover
inside a day, 2.80). The part of each customer is worked out from them. They are in every backup too.

Repeated readings of meters are not kept in the general history any more. What was stored before the update is deleted after 30 days, as before, and until then it can take
more than what is written.

## Who sees what

| What | Who |
|---|---|
| The screen, the charts and the alerts | `energy.view` |
| The name of the customer | `energy.view`. A setting limits it, and then whoever has neither `energy.bills` nor `energy.manage` sees the customer number |
| The diagram of all the meters ("Whole tree") | `energy.view` for the whole installation, so an operator too. To limit a person or a role, close the page **Meter control** in the page permissions |
| Readings and calibration | read only without `energy.manage` |
| Managing a meter, its time, which meter feeds which, and the meter alerts | `energy.manage` |
| How long the data is kept | `system.configure` (the drafts: `energy.manage`) |

## Tabs

The row of the views and the row of the parts of a meter follow Settings > General > Tabs like every other tab row: order, hidden tabs and look (capsule, underline, dropdown).

## Unusual readings on a bill

From version 2.80: when a meter showed unusual numbers in the days of a bill, the dialog before it is issued says what happened and how much, and a note stays on the bill.

| What it says | What it means |
|---|---|
| The jump is counted in the bill | The meter rose faster than its limit, and the amount is inside the bill |
| The jump is not counted in the bill | The jump is too large to be use, for example more than 50 times the limit of the meter. If it was real, it is missing from the bill |
| Showed a low number and went back to its level | If the meter was reset then, the amount was not counted |
| Showed wrong numbers and went back to its level | Up to the amount was counted beyond what the meter measured |
| Fell | The meter fell and stayed low. If the number before that was wrong, up to the amount was counted beyond what the meter measured. If it was right, for example when the meter began again or a phase is no longer measured, part of what the meter measured is missing |
| This meter is subtracted in the bill | The sentences speak about the meter. A meter that the formula subtracts works the other way round: what was counted too much makes the bill lower, and what is missing makes it higher |

**When a bill waits for a person:** in the automatic generation a bill stays a draft when the jumps and the doubts together are more than a hundredth (1%) of the rest of the
bill, and always when the meter fell or began again. It is issued with a reason. **Below a hundredth the bill is issued by itself**, and the amount is still in the dialog and on the
bill. For example, 3.83 m³ missing do not stop a bill with more than 383 m³ of other use, and 63.47 kWh do not stop one with more than 6,347 kWh.

## What is not shown

Harmonics, voltage angles, waveforms and the 15-minute peak demand. The connection to the meters does not read them.

## Going back to version 2.77

Version 2.77 has no mark of a main meter, so its totals count it once more, together with the meters it feeds.

## When something looks wrong

| On the screen | What to check |
|---|---|
| "This meter has no live values" | Only the energy counter is connected. The add meters wizard connects the other values |
| "No history was collected yet" | The charts begin when version 2.78 is installed |
| "There are several main meters" | Several meters are marked as main and nobody set which feeds which. Until they are arranged in **Which meter feeds which** the use is the sum of the units, and the load now is a dash |
| A dash in the place of the use, "Main meter not reporting since..." | There is no number from the main meter. Under the dash stands a **virtual meter**: the sum of the units, not a measurement, until the main meter reports again |
| A large board difference | A meter that was not placed, or a consumer without a meter. When the sum is "partial", a meter under the board was not read. From version 2.81.2 a board that does not report makes no difference in the board above it, as long as the meters under it report |
| "No connection to the infrastructure now" | The values are the last ones received, with their time |
