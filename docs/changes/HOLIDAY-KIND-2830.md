# HOLIDAY-KIND-2830 - the lists of the door calendar show the kind that is saved

Release 2.83. One screen file; no server change, no migration, no new text. The screen file is the same in 2.82.

## What was wrong
In the holiday list of the door windows:
- **Adding days in a row:** somebody picked "closed", went back to "holiday", picked "closed" again and saved. The form returned to "holiday" and its list still showed
  "closed", so the next day was saved as a holiday. With one pick the list was right. The question before the save named the real kind in both cases.
- **Changing a day in the list:** after the save the label of the day was right, and the list beside it showed the kind before. One change was enough.

The kind decides when doors open on that date. A closed day opens nothing; on a holiday a door may still open, by the rule of its window.

## The cause and the change
The options marked the value with the `selected` attribute. An option that was picked by hand, or set through the value of its list, no longer follows that attribute.
Both lists now set the `selected` property against what the list really shows (`live`). The question before the save and the first choice, "holiday", are unchanged.

## Where
`frontend/src/door-windows/holidays.ts`.

## Release notes
- עברית: בלוח החגים של חלונות הדלתות, הרשימות מציגות תמיד את סוג היום שנשמר או שיישמר: גם אחרי שינוי של יום קיים, וגם כשמוסיפים כמה ימים ברצף.
- English: In the holiday list of the door windows, the lists always show the kind of day that was saved or will be saved: after an existing day was changed, and when
  several days are added in a row.

## Tests
`frontend/tests/unit-holiday-kind-2830.spec.ts`, on a workstation, 2026-12-28:

| What | Result |
|---|---|
| on the code before | 2 of 5 failed, as expected: the pick, the first kind, the pick again, and the list of a row after a save |
| on the change | 5 passed |

## For the register
HOLIDAY-KIND-2830, release 2.83. To REVIEW once merged.
