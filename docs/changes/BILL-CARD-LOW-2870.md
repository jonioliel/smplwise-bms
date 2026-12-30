# BILL-CARD-LOW-2870 - the card of the running bill on a low phone

A fault that 2.86.0 and earlier versions have. In the home interface, the card "so far in this period" of the electricity bill was centred in the place that was left for it, and
what did not fit was cut at both ends. At 360x740 the title and the button were cut; at 320x568 the sum itself was not seen.

## The change
Phones only (up to 700 wide); a higher phone looks as before.

| Height | The card |
|---|---|
| up to 760 | as before; the title of the list under it takes its own height, so the card has room |
| up to 700 | the title and the day stand beside the sum, and the forecast is one line shorter |
| up to 600 | the same, smaller, and "show the last bill" is its icon, with the same name for a screen reader |

When something does not fit all the same, the end of the card is cut and not the sum.

## Tests
`frontend/tests/unit-home-bill-card-2870.spec.ts`: every part of the card is inside it, whole and apart, at 320x568, 320x640, 375x667, 360x740 and 390x844, with a small and a large sum, in
Hebrew and in English.
