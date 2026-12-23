# METER-UNIT-FLIP-2810 - a unit that is wrong for a reading does not stop a meter in silence

Release 2.81. Approved on 23.12 with the conditions below; not written yet. It starts when `METER-LEVEL-MEMORY-2800` is in the train of 2.80. Electricity and water.

## What is wrong in 2.79

A meter whose entity shows another unit (MWh and not kWh) for a single reading is paused until a person starts it again. The pause ends its other alerts, so nothing on the
control page says that it needs a person. No use is lost: started again at 20:00 after a pause at 08:20, the bill of the day is whole (`METERS-DIRTY-DATA-2800.md`).

## The conditions

1. A reading in another unit is never counted, not the first and not the second, and is never converted by a guess.
2. The alert of the control page is there from the first reading that was refused, and not only after three. It says that the use of this time will be counted when the unit is back.
3. The meter goes on by itself only when its own unit is back **and** the number goes on from the last good reading. Otherwise it stays stopped and a person decides.
4. A meter that 2.79 stopped for this reason has the alert after the upgrade, and does not go on by itself before a person saw it.

To settle before the code: "goes on from the last good reading" is the ordinary judgement of a reading after a gap (not lower, and not more than the limit allows in the time).
Whether a person saw the alert of condition 4 has to be stored; the alerts have no such mark today.

## Also in this row, words only

- A lower level that is a thousandth of the last number, or a thousand times it, says so: "shows a thousandth of its number, check its unit".
- A jump after a time in which the number stood still says since when it stood.
- The sentence on the difference between the use and the readings names a calibration or a manual reading only when the meter has one in these days.

Not in this row, because they are not words: a fall that takes a meter back to where it was before a rise of one reading (the counting), and the false silence alert when the clock
of the server jumps (the alert). Both are in `METERS-DIRTY-DATA-2800.md`, not decided.

## The tests

- Each condition, for electricity and for water, and the upgrade of a meter that was stopped by 2.79. The red run on the code before is kept.
- The 35 cases of `METERS-DIRTY-DATA-2800.md` become a permanent test with this row: what is billed, what is said on the bill, the state of the meter and its alerts, for each case.
  The branch of that check itself is not merged.
