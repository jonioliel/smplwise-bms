# LOAD-FAILED-2820 - a read that failed is told as such

Release: 2.82. Base: `925480bf55`. Screens only; no route, no table and no setting changes.

## The fault

A screen kept only the list a read gave. When the read failed the list was empty, and an empty list was drawn as "nothing here" or
"all is well". In two places the same read was also the base of a write.

## The shared part

- `components/load-state-logic.ts`: `Load<T>` is `loading`, `ready` or `failed`; `readLoad()` never throws and keeps the last value;
  `shownOf()` says `empty` only of a read that came. No element in it, so an API module or a node test may import it.
- `components/load-state.ts`: `loadFailed()` is the row "not loaded - try again", `loadView()` the whole read. Both draw the existing
  `sw-state-panel`, which already had the look, the retry button and the lock of a refusal. The home interface keeps its own look and uses
  the logic only.

## The screens

| Screen | Before | Now |
|---|---|---|
| Users, the drawer's second sign-in step | the state read as "off" | "not loaded", try again |
| Home, alerts | "nothing needs attention", no mark on the bell | "the alerts did not load", a mark on the bell, try again; a list that came before stays |
| Tickets table, the person's layout | the next change stored the defaults over the stored layout | the read is asked again; a change waits until it came; only what changed is stored |
| Outside access, people who wait for an answer | the panel was not there | the panel says that it did not load; a refusal still shows nothing |
| Outside access, the weekly report and the differences | the window stayed on "loading" | "not loaded", try again |
| Event page, events around it | "no more events" | "the events did not load", try again |
| Map at a past time, events around the time | "no events", a count of 0 | "the events did not load", a count of "-" |
| Playback, the marks of the day | a bar without marks | "the events did not load"; the events alone are read again, what plays goes on |
| Home, recordings of a day | "no events were recorded" | "the events did not load", try again |

## Read and left as it is

Water, the leak rules (`api/water.ts`, `readableAlerts`): the settings page already shows no form when its read failed, and its save returns at
once without one (FIX-FE3-2571), so the built-in values are never shown as the stored ones and never stored over them.

## Tests

- `unit-load-state-2820.spec.ts`: the logic, node only.
- `unit-load-failed-2820.spec.ts`: a page spec over a mocked wire, one test or more for each screen above except the map at a past time.
  That screen has no mocked page of its own; it is covered by types and by reading only.
- `unit-tickets-prefs-2820.spec.ts`: the store of the tickets table's layout, node only.

On the PC, 25.12: the two node files 4/4 and 1/1, `unit-tickets-table` 16/16 (the message of `99a9a4bc53` says 17 by mistake),
`unit-i18n-home` 6/6. `unit-tickets-prefs-2820` over the store of the base: red, the defaults were written after the failed read.
`tsc` over the changed files and what they import: clean, except the lock of the playback retry button (second review), which came later.

On the PC, 26.12:

- Over the screens of `0179266980`: the page spec of this row, `home-simple-2420`, `home-simple-2421`, `evidence-tickets-table`,
  `evidence-invrest-polish` and `unit-second-factor-admin-ui`: 72 passed, 1 skipped, 1 failed (`home-simple-2420`, "every screen fits", phone: the first page did not come up within 15 s while a build ran beside it). It did not
  come back: 9 of 9 at three sizes, three times each, 3 of them the phone. That the load caused it is likely and not proven, so look here
  first if it comes back in a full run.
- The page spec on the base `925480bf55`: 10 of 11 failed, as they should. The guard "who may not decide sees no panel" passes there too.
- `0179266980`: the types of the application and of the tests, and the lint of the changed files: clean. All unit tests: 7743 passed, 36 skipped, 4 failed.
  The four looked for the old wording of lines this row changed; `2fa49f2ef5` asks for the same guards in the new wording. The unused exports
  named two option types; they are not exported any more.
- `2fa49f2ef5`: the five unit files it concerns, 33 of 33.

NOT_RUN on `2fa49f2ef5`: types, lint and unused exports again (in the PC queue), and all unit tests again (the reviewer did not ask for it).
