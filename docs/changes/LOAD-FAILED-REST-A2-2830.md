# LOAD-FAILED-REST-A-2830, second part - bookmarks, shared rooms and "my bookings"

Row: LOAD-FAILED-REST-A-2830 (its first part has its own document; both join on `pilot/LOAD-FAILED-REST-A-2830`). Release: 2.83.
Base: `a6e0619741` (LOAD-FAILED-2820). Screens only: no route, no table, no permission and no setting changes.

| Screen | What a failed read looked like | Now |
|---|---|---|
| Playback, the bookmarks of the day | "no bookmarks yet" | "the bookmarks did not load", try again; the bookmarks alone are read again, what plays goes on |
| Playback, the read after "add to case" | the new flag was missing, without a word | the flags that did come stay, with the same row |
| Home calendar, shared rooms | "no rooms to book" | "the rooms did not load", try again |
| Home calendar, my bookings | "you have not booked a room" | "the bookings did not load", try again |
| Home calendar, the day | the last events, without a word, when a later read failed | "we could not load the calendar" in the head, try again; the last events stay |
| Home, the calendar's tile | "no events soon" also when the calendar was not read | "we could not load the calendar" |

- A refusal (403) is not a failure. Playback then says nothing of bookmarks; the rooms tab shows the refusal's own words without a button.
- What was read before stays under the row. The rooms do so only on the same day: the hours of another day would read as "free now".
  A refusal takes them away. The same holds when the list of calendars itself did not load.
- The row takes the place of one line in its list, because the home interface does not scroll.
- An answer for a camera or a day that was left is dropped (`loadBookmarks` had no such check).

## Tests

`unit-load-failed-rest-a2-2830.spec.ts`: a page spec over a mocked wire, written before the change (the first commit of the branch).

On the PC, over real builds, at `1f9e8d5708`:

- the base (`a6e0619741`): 8 of the spec's first 10 tests fail, as they should; the other two guard what was right before;
- the branch: 13 of 13. `home-v3-p2` 17 of 17. `tsc` over the changed files and what they import, `eslint` on them and `unit-i18n-home`: clean.

NOT_RUN: everything after `1f9e8d5708` - the events that fail alone, the refusal on the day, and their two tests.
