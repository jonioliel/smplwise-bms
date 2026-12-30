# BILL-YEAR-2870 - the dates of a bill in the home interface always say the year

Decision of the owner, 30.12.2026 (question 40, option b). The home interface said the year only when it was not the current one.

- The period of a bill that is not a whole month: `15.11.2026 - 14.12.2026`. A whole month is as before: the name of the month and the year.
- The day to pay by: `עד 5.1.2027` (EN `by 5.1.2027`), without a leading zero, like the period.
- On a phone up to 380 wide the dates have a line of their own, and under it the state and the sum. Nothing is cut.

The app of the residents says the year already and did not change.

## Tests
`tests/unit-home-bill-year-2870.spec.ts` measures the lines at 320, 360, 390, 768 and 1440 wide, in Hebrew and in English. The specs that named dates without a year were updated.
