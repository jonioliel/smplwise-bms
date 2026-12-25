# INTAKE-CAP-URGENT-2812 - room for a message of danger

Branch `pilot/INTAKE-CAP-URGENT-2812`, base `5ae1e35908` (2.81.1). Target release: 2.81.2.
No migration, table, column, permission, route, setting or screen.

## What changed (`services/tickets/intake.py`)

The free-text requests have allowances: a day and a week for each number, an hour and a day for the installation, and the open queue. A message of danger now has room above
all of them. An ordinary message waits for room as before.

| A message of danger, when an allowance is used up | What happens |
|---|---|
| It is the first of its number in the hour; or its number opened fewer than 6, and all numbers together fewer than 30 | It opens a request and rings, also in the quiet hours, like any urgent one |
| Past those bounds, and its number has an urgent request that still waits | It joins the newest of them. A full one (10 messages, 2000 characters) keeps its words, and only its time moves |
| Past those bounds, and there is none (never one that was approved, merged or rejected) | It is not kept |

In the last two rows one notification an hour is made too, "דיווחי סכנה מעבר למכסה: N": it rings once in the hour, also in the quiet hours, and then only its number grows. It is
closed by itself a day later. So a report of another fire is never silent. No text and no number of a person are in it.

* A number counts in the common bound up to its own 6, so that nobody fills the 30 alone.
* Where "urgent" is set not to be critical, the notification follows that setting, like that of a waiting request.
* Nothing that already waits is dropped or changed but the request that is joined.
* An urgent word of the installation's own list counts as a danger, as everywhere.

## Not in this row

* A number that a handler blocked, a number that is not on the list, and an installation that switched the classification off: as before.

## CHANGELOG lines (for the release)

### תוקן - Fixed
- הודעת וואטסאפ על סכנה נקלטת ומצלצלת גם כשמכסת הפניות מלאה. - A WhatsApp message about a danger is taken in and rings also when the allowance of requests is used up.

## Verification

Run on `fb53a79697`, 2026-12-26, one file at a time.

| Check | Result |
|---|---|
| `tests/test_intake_cap_urgent_2812.py` | 15 passed |
| `tests/test_intake_urgent_rings_2811.py` | 15 passed |
| `tests/test_intake_service_098.py`, in two parts | 13 and 15 passed: all 28 |
