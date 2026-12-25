# Infrastructure › Electricity meters › Virtual meter

Source: original (English edition of `docs/user-guide/he/58-virtual-meters_HE.md`)

> **Version 2.81.** Written from the code and from `docs/changes/VIRTUAL-METER-UI-2810.md`. **Not checked against real meters.**

## What it is

A virtual meter is a sum of meters that exist, with a name of its own: "All shops", "Floor 3", "The main meter less the units". There is no device behind it. The system works it out from
its meters, so it always carries the word **"Virtual"**.

It stands beside the meters and is not counted with them: not in the totals of the building, a floor or the home page, not in "reporting", not in the line diagram, and not in an account. Its formula
can be copied into an account, see below.

## How do I… (viewer and operator)

1. **See them:** Infrastructure › Electricity meters › **Meters** or **Meter control**. They come first in the list, under "Virtual meters". The list of areas has an entry that shows them alone.
2. **Open one:** its page has the load now, the use today and this month, what is counted in it, the load (hour, day, week, month) and the use by day (7, 14 or 30 days).
3. **Compare it:** Meter control › **Compare** › add a meter. The virtual meters are the first group of the menu.

It has a load and a use only: no phases, voltage, power factor, readings or calibration.

## "7 of 8 counted"

The number is the sum of the meters that have a reading. When one is missing the mark is orange, and the page says who, since when, and which way the number is wrong.

| What you see | What it means |
|---|---|
| 8 of 8 counted | every meter is counted |
| 7 of 8, "the real number is higher" | a meter that is added is missing |
| "the real number is lower" | a meter that is subtracted is missing |
| a dash | no added meter has a reading. It is not 0 |
| a tinted time in the chart, "without…" | that meter was not measured then |
| a broken line in the comparison | the same, when there are several lines |
| a hatched day | not every meter is counted on that day. Point at it to see who is missing |
| a number below zero | the subtracted meters measured more than the added ones |

## How do I… (`energy.manage`)

- **Make one:** the meters page › **Virtual meter** (on a phone: **New** beside "Virtual meters"). Choose one of the ideas from the building, or choose the meters: **Added** and **Subtracted**. Give
  a name and a place. The result is worked out while you choose, and nothing is kept until **Save**.
- **Counted twice:** when a board and a meter it feeds are both in the sum, the dialog says who would be counted twice and offers to take it out. It can be saved like that too. Before "which meter feeds which"
  was set, it is said as a guess.
- **Change or delete:** **Edit** on its page. A change of the meters changes the charts of the past too: they always follow the definition of now, and a line under the chart says when it was changed. A delete removes
  the sum alone; its meters, the accounts and the bills do not change.
- **A new meter fits this sum:** a sum made from an idea asks about a meter that was connected later. **Do not add** is remembered.
- **Use it in an account:** in the formula step of the account wizard, **Virtual meter**. Its formula is **copied** as it is now, and the screen says so. A later change or a delete does not change the account.
  One with more than 64 meters, or with a meter that was removed, cannot be copied. The other way round: **Show as a virtual meter** on the page of an account.

## Who sees what

| What | Who |
|---|---|
| the virtual meters, their page and charts | `energy.view` |
| making, changing, deleting, and the question about a new meter | `energy.manage` |
