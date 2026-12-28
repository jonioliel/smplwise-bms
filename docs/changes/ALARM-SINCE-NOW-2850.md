# ALARM-SINCE-NOW-2850 - the alarm screen says since when, with a time

Release 2.85, branch `local/ALARM-SINCE-NOW-2850` over OPERATE-ONCE-2850. While the server does not answer, the full alarm screen said "no connection to the server since now",
and later "since 3 min ago". It now says the time of the last good read ("since 10:14"), with the day when it is not today. No new text.

`local/DISARM-NOT-CURRENT-FIX` moves the same line into `staleText`. Whichever comes second: the time in `staleText` is `sinceTime(this.lastOkAt)`, not `when(...)`.

## Release notes
- עברית: כשאין קשר לשרת, מסך האזעקה אומר מאיזו שעה.
- English: When the server does not answer, the alarm screen says since what time.

## Tests
Workstation, mocked data only. `unit-fix-util3-2571-ui.spec.ts` asks for the time; with `unit-physical-press-2830.spec.ts`: 46 pass, 4 skipped. Types and ESLint: no findings.
NOT RUN: the whole unit set, a build, and the page specs on a built application.

## For the register
ALARM-SINCE-NOW-2850. To REVIEW once merged.
