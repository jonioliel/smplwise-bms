# SHIFT-AUTO-2670 - the shift summary and the camera viewing report send themselves

Branch `pilot/SHIFT-AUTO-2670` from `origin/release/2641-all` (`b7f874d92`). For a January version, **not** for 2.64.1. Migration **0242**
(reserved for this row; 0240 and 0241 belong to other rows).

## State and next step

| stage | what | state |
|---|---|---|
| 1 | the shift summary by itself: model, migration, routes, janitor pass, tests | done, pushed |
| 2 | its part in the card "סיכום ומסירת משמרת" (he + en, desktop / tablet / phone) | next |
| 3 | the monthly camera viewing report through the monthly building report's mechanism | open |
| 4 | its part in the existing "monthly delivery" card | open |
| 5 | pictures, ratchets, final numbers | open |

**Next step: stage 2** - `frontend/src/shift/` (a delivery card below `shift-settings-form` on `#/system/security/shift`, reading
`GET /shift-handovers/delivery`; types are in `frontend/src/api/generated/wire-shift-handover.ts`).
Design of stage 3 (not started): section 4.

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
