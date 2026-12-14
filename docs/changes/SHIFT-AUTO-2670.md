# SHIFT-AUTO-2670 - the shift summary and the camera viewing report send themselves

Branch `pilot/SHIFT-AUTO-2670` from `origin/release/2641-all` (`b7f874d92`). For a January version, **not** for 2.64.1. Migration **0242**
(reserved for this row; 0240 and 0241 belong to other rows).

## State and next step

| stage | what | state |
|---|---|---|
| 1 | the shift summary by itself: model, migration, routes, janitor pass, tests | done (`750ac5b95`) |
| 2 | its part in the card "סיכום ומסירת משמרת" (he + en, desktop / tablet / phone) | written, **WIP**: never built or opened in a browser |
| 3 | the monthly camera viewing report through the monthly building report's mechanism | written, **WIP**: its tests have not run |
| 4 | its part in the existing "monthly delivery" card | written, **WIP**: never built or opened in a browser |
| 5 | pictures, ratchets, final numbers | open |

**What ran, with its result** (PC, 14.12):

- `test_shift_auto_2670.py`: before the code a collection error (red, as expected); with the code 52 passed, 1 failed (the test named a
  floor the seed does not have; fixed). After the fixes only 7 selected tests were run again: 7 passed. The whole file has **not** been
  run since.
- `unit-shift-auto-2670.spec.ts` + `unit-shift-handover-2640.spec.ts`: 22 passed (before two icons were removed from the card).

**NOT_RUN**: `test_viewing_auto_2670.py` (also not seen red), `unit-viewing-auto-2670.spec.ts`, the neighbouring backend suites (a PC run
was stopped without a result), type-check, eslint, vite build, every evidence spec and picture, design ratchet, missing i18n keys, unused
exports, pixel baselines, `contracts/API_INVENTORY.md` after stage 3 (regenerate it: the delivery routes' text changed).

**Expected red on this branch alone**: `test_migrations_263_upgrade::test_the_release_numbers_are_contiguous_and_final` - 0240 and 0241 are
other rows' migrations.

**Next command** (runner; scripts `~/work/shift2670-be.sh` and `~/work/shift2670-fe.sh`, worktree `~/work/shift2670`):

    cd ~/work/shift2670 && git fetch origin && git checkout --detach origin/pilot/SHIFT-AUTO-2670
    bash ~/work/slotb.sh bash ~/work/shift2670-be.sh tests/test_viewing_auto_2670.py tests/test_shift_auto_2670.py tests/test_monthly_report_email_2650.py tests/test_monthly_report_review_2650.py tests/test_insight215_slice3.py
    bash ~/work/slotb.sh bash ~/work/shift2670-fe.sh   # type-check, unit specs, vite build to /tmp/shift2670-dist

A run of both was started there on `2248a5cf9` at 21:34 UTC; results in `~/work/shift2670-be.out` and `~/work/shift2670-fe.out`. Then serve
the build and run `tests/evidence-shift-auto-2670.spec.ts` and `tests/evidence-viewing-auto-2670.spec.ts` on the three projects (pictures go
to `docs/evidence/SHIFT-AUTO-2670`), look at them, and finish stage 5. Remove the runner worktree at the end.

## 1. What the user gets

**Settings > Security > סיכום ומסירת משמרת** gets the automatic sending, **off by default**:

- **When**: when a shift is handed over (each handover written with "סיום משמרת"), or every morning at a set hour (07:00 unless changed).
- **To whom**: chosen people, each by e-mail (his own address in Arx) and / or WhatsApp (his own number, with consent, through the
  installation's account). Only people who may open the summary (`reports.shift`) are offered; the others are a count.
- **Also when nobody worked** (off): without it a morning after a day nobody worked sends nothing, and a shift nobody closed sends nothing.
- **Send me a test now**: the last shift's summary to the person who pressed, by e-mail or WhatsApp.
- **The last result**: which shift, and what happened to each person's message, by name and reason.

## 2. The rules

**One message per shift.** Each shift is one row of `shift_deliveries` with a unique key, written in one transaction with the people's rows:

| case | key | what is sent |
|---|---|---|
| a shift handed over | `h:<handover id>` | the handover's own period |
| every morning | `d:<local day>` | from where the last message ended, normally yesterday's hour |
| a shift nobody closed (only when asked) | `e:<UTC instant>` | one hour after its usual end (the default shift length) |

- *Restart*: the plan is in the database; a message claimed but not handed over is tried again after 15 minutes, one that may have left is
  **never** sent again (the monthly report's rules, the same code).
- *Clock change*: the morning hour is a wall clock hour. 27.3.2026 at 02:30 (does not exist) goes out at 03:30; 25.10.2026 at 01:30
  (happens twice) goes out the first time; the periods are then 23 / 25 hours. A clock set back, or the hour moved on a day already sent,
  sends nothing more that day.
- *Late close*: if the message of a shift nobody had closed already went out and the operator closes it afterwards, nothing more is sent
  (`already_sent`); what happened in between opens the next message, so nothing is lost. A handover that reaches half a usual shift or more
  beyond the sent end is a further shift and gets its message, from where the last one ended.
- *Server down*: up to 12 hours late the message still goes out; after that the shift is `missed` (shown on the card) and its period opens
  the next message. A long silence never produces a pile of messages.
- *Not retroactive*: nothing from before the sending was turned on.

**"Nobody worked"** = no one who may read the shift summary did anything in Arx in that period, by the audit log. What a phone, a browser or a
schedule records by itself under a person's name does not count (presence reports, sign-in upkeep, push registration, partner calls,
scenarios and schedules). Watching live video counts.

**Who sees what.** Each message is built when it is sent, with the recipient's own rights at that moment and in the recipient's language. A
person who lost the right, was taken off the list, has no address or gave no consent gets nothing and the card says why. Counts only: no
name, no title, no camera, and **not** the handover's free text (notes, open items). WhatsApp leaves only in the installation's send hours
(07:00-21:00 by default); e-mail at any hour. A message that could not leave for a day is dropped.

## 3. Build

- `services/shift_delivery.py` (new): setup, which shifts, the message, the pass, the card. Settings keys `shift.delivery`,
  `shift.delivery.last_test`. WhatsApp use `shift.summary`, inheriting the notifications' account.
- `services/insights_delivery.py`: the delivery rules (claim, may have left, result, retry, hold, WhatsApp hand-over) take the ledger's table;
  `Ledger` is the small public face. No second copy of them, no change for the monthly report.
- `migrations/0242_shift_delivery.sql`: `shift_deliveries`, `shift_delivery_sends`; new tables only. Rollback: older code never reads them.
- `routers/shift_handover.py`: `GET` / `PUT /shift-handovers/delivery`, `POST /shift-handovers/delivery/test`. All `system.configure` at the
  installation; the test also needs `reports.shift`, 3 a minute (WhatsApp 3 an hour). Audited without addresses
  (`shift.delivery.update`, `shift.delivery.test`). Wire models, API inventory, English texts of the refusals.
- `services/janitors.py`: step "shift delivery", at most once a minute; a read first, so an installation that does not use it takes no lock.
- Rows older than the handover history setting (365 days) leave with it.

## 4. The camera viewing report by e-mail

One mechanism: the monthly building report's (`services/insights_delivery.py`, ledger `insights_report_sends`). The viewing report is its
second document, on the same day, hour and language, with **its own switch (off) and its own readers**; it works with the building delivery
off, and the report switch (`reports.building.enabled`) stops both.

- **Who**: people who may open the report in the product, `audit.read` at the installation, each at his own e-mail. Never a shared
  notification address, never WhatsApp. Checked when the list is saved **and again for every mail**, right before it is built; a person who
  lost the right is skipped (`viewing_not_permitted`) whatever the list says.
- **What**: the previous calendar month, built with the reader's own reach (a camera he is denied is not in it) and language. A mail of its
  own, never attached to the building report. The text holds totals only, no name and no camera; the PDF is the one the screen downloads.
- **Same rules as the building report**: once a month, not retroactive, a missed hour goes out in the first week, retries, "may have
  arrived" is never sent again by itself. A file that cannot be made: the text goes alone and the log says why. More audit rows than one
  report reads: `viewing_too_large`, nothing is sent.
- **The card**: the part exists only for a caller with `audit.read`; for others `viewing` is null and its log rows are left out. Changing
  it needs `audit.read`, turning it on also `system.configure`. The test goes to the caller alone.
- **Trail**: `reports.viewing.mail` for every mail sent (user id, period, counts, digest); no name, no address.
- **Rollback**: its rows are `viewing:<user id>` with no user id column, so the 2.64 code finds no recipient for one and sends nothing.
- New module `services/viewing_delivery.py` (the right, the model, the PDF, the mail). No migration.

## 5. Open questions (recommended option first; it is the one built)

1. Should the shift message carry the handover's notes and open items? **No: counts only, with a link**; the notes may name people.
   Other option: yes, by a switch.
2. What is "nobody worked"? **No action in Arx by a person who may read the shift summary** (background noise excluded). Other option: no
   sign-in at all.
3. A shift nobody closed, when the manager asked for it: **one hour after its usual end**. Other option: at the usual end.
4. The viewing report: **a separate mail, only to people who may open it, at their own address**. Other option: attach it to the building
   report (then its readers would get it without the right).
5. A shift message that failed: **automatic retries only, no "send again" button**. Other option: a button as on the monthly card.
