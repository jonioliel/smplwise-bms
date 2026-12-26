# CUSTOMER-RESTORE-ACCESS-2800 - four rules of the customers

Branch `pilot/CUSTOMER-RESTORE-ACCESS-2800`, merged onto the 2.80 train (`1e7831abe`). It goes on in 2.81, after 2.80 is released. No migration, no
route, no setting that anybody sets.

## 1. CUSTOMER-RESTORE-CONTACT-2800: who was taken off a customer stays off

After a merge the people of a customer who is here are the ones of today, with what each of them may see today. A resident who is here and is
not on the customer's card stays off it. A resident or a customer who is not here comes in, and the log of here says who was taken off since
and who does not see the bills any more: the log stays through every restore. The answer, the log and the sentence on the backup screen count
who stayed off (`contacts`) and who came in without the mark that he receives the bills (`marks`): `services/customer_restore.py`
`_Merge.removed`, `_Merge.unmarked`.

A full restore replaces the rows. The mark "receives the bills" is only of the person it was given to, and one place says so after it
(`services/customer_restore.py` `end_marks`, called by `tenants/backup_lists.after_restore`; `today` is read before the rows are replaced). It holds for
every backup, with or without customers of its own:

- it ends where the card says another person than just before the restore (the name or the number, however they are written);
- it ends where the office took it since the backup was made. The log says so, and where the log is not kept that long, the rows of just before do;
- a last day that the mark was given since (a turnover) holds, and is not counted as a mark that ended. The turnover and its undo write it in the log;
- the same person keeps it.

- it ends where the card comes back with another number than the last one it had here, also when a restore in between took the card away, or a merge
  brought it back and it was edited. When the office marked the person of the card since the last restore, that person is who the card is of, and keeps it.

The rows of before are what the office decided only when they were made here. The first restore writes one line in the log (`customers.contacts.replaced`,
ids, days and times only) with what its rows said: who was marked, the last days, and when a number was written on each card. After it only the log counts, and a card that was written since the restore. So an older
backup and then a newer one, also on a new machine, end with the marks of the newer one, without what the office took.

A mark that a new number ended, or a restore, is in the log like one the office took (`customers.contact.set` with `why`), so a second restore, or
another backup, does not bring it back. In a merge, whoever comes in to a customer who is written with another name today comes in without the mark.
The answer and the sentence on the backup screen count who lost it (`marks`), and so does the log (`bill_marks_ended` in `tenants.restore.after`).

Known limit: a full restore brings back the state of the backup, so a turnover that was made since has to be made again.

Known limit: what a restore keeps in the log is there as long as the log is kept (a year, or as it is set). A second restore after that takes the rows of the
first one for what the office decided. A part of it may be gone too: after two restores, the line of the first one was removed and the line of
the second one is still there. Then what the first one kept (who was marked, the last days, when the numbers were written) is not known any more.

Known limit: a card that was given to another person, who was then marked, loses the mark when a backup from before that is restored, and a newer one does not
bring it back: the office marks him again. The backup screen says how many, and the log names the customer and the card of each (`customers.contact.set`, `why`:
`restore`).

## 2. BILLS-PAGE-ACCESS-2800: the pages of the bills, also in the customer's card

A customer is reached from the residents' page and from the pages of the bills. When the pages of the bills are closed to somebody
(PAGE-ACCESS-2770), the card, the list, the unit, the search and the forms answer him as they answer whoever has no permission of the bills,
and a write that belongs to the bills is refused with `page_closed`, in the log like every closed page.

- The rule is the one of the bills' own route (`page_routes.json`: `/energy/bills`, `/infra/water/bills`): open while one of the pages it serves
  is open. The electricity and the water are asked apart.
- The meters and the consumption follow the route of the meters.
- One place asks: `services/customers.py` `Reach.holds` and `Reach.needs`, over `BillsViewer.bills_open`. `services/page_access.py` `routes_open`
  gives the answer of the route layer without refusing.
- The screens: `frontend/src/electricity/access.ts` `billsAccess`, for a customer's card and the turnover.

## 3. CUSTOMER-ERASE-FORMER-2800: an erased resident also leaves the customer he was in before

A resident who is erased, or purged after he left, leaves his customers, and a private customer without bills goes with his last resident. The
same holds for a private customer that was made from his card, or that he was in before, when it has no bills, carries his name, and has his
number or a log row that he was taken off it (`services/customers.py` `_former`). With nobody in it, it goes with him. With somebody else in
it, it stays with its places, takes the name of who stays, and the other details are cleared. When the name became his by a change, the office
is asked about a mail, an identity number and an address that were typed before it (section 4). Whoever went on with the next customer of the unit
(a turnover) was in the one before.

What the erasure does not clear: a customer with bills keeps the name and the details on the bills' own customer card, and the bills that were
issued keep them as they were printed. The window that confirms the erasure says so in one sentence (`frontend/src/tenants/tenants-privacy.ts`).

Somebody who has another card here, with the same name and number (he moved, or he came back), only leaves the customers of the card that went:
what they say is of who is here. A number that somebody there has stays, and the name is of who lives there before anybody who left. What was
written in a customer after the erasure is of who is there now, also when a restore erases him again.

Not touched: whatever has bills, one that only has the same name (also when who stays in it has that name), and one that was made
after the resident was erased. A customer that carries another name, and a business, follow section 4.

## 4. CUSTOMER-ERASE-NUMBER-2800: what a customer with another name still says of him

For a private customer without bills that is not named after the resident who was erased, and has his number or had him in it
(`services/customer_left_over.py`):

| Detail | Goes | Stays | The office is asked |
|---|---|---|---|
| Telephone | it is his number | somebody of the customer, or who lives now in his places (a stay may end at an hour of the day), has the same number; or the log shows that it was typed for who is written there today | - |
| Mail, identity number, address | his telephone goes, and the log shows that they were typed before the name was changed | the log shows that they were typed for who is written there today | the log does not say |
| Name | he was in it until now, his telephone goes, and the name was never changed: it takes the name of who stays | otherwise | - |
| Places, people | - | always | - |

A business is not changed. The office is asked about its telephone when it is his number and nobody else there has it.

- The log keeps the names of the fields that were changed and never a value. It is kept for `audit.retention_days`; after that it does not say.
- The question is one sentence without the details themselves: in the answer of the erasure, with a link to the customer's card, and on the
  card. Whoever may change the detail keeps it or empties it there; saving it in the form is the same decision, and another value counts as
  emptied. Who does not see the detail is not told of it.
- The question and the decision are a settings row of the customer (`customers.left_over.<id>`): the names of the fields, no value. The question
  goes with a backup. A decision outlives the restore of an older one: what was kept is not asked about again, and what was cleared is cleared
  in the rows that came back. A detail that the backup has from after the decision stays. The row says of whose erasure each decision is, so
  the office is asked again only after somebody else of the customer was erased.
- After a restore the same rule runs on the rows that came back. Log rows that are newer than the row of the customer do not count for it.

## Checks

**Second review (24.12).** The review of `3176678662` found that the rule of section 1 did not hold for every backup; corrected with
`tests/test_customer_restore_marks_2810.py`. On a workstation: 13 passed on the correction
(`321685071d`), and on `3176678662` 10 of them failed and the 3 of whoever keeps the mark passed. Also passed on the
correction: all of `test_customer_restore_access_review_2800`, and `test_resident_bills_2790 -k "number or restore"` (6). NOT_RUN on the correction: the rest of the table below.
It runs on the server on `pilot/CUSTOMERS-MERGE-2810`, together with the three other customers' rows.

**Partial: the commit with the one rule of the mark (`17e6f7f93`) ran only in part.** Each rule before it had a test that failed on the code
before it. On the Linux runner:

| What | `fae1c82de` | `17e6f7f93` |
|---|---|---|
| Who goes and who stays, and the restores: `test_customer_erase_*`, `test_customer_left_over_*`, `test_customer_restore*`, `test_restore_erased_2790` | 147 passed, 5 failed | NOT_RUN |
| The other `test_customer*`, `test_page_access*` and `test_site_delete*` | 594 passed, 1 skipped | NOT_RUN |
| `test_tenants_privacy*` and `test_restore_safety` | 216 passed | NOT_RUN |
| `test_resident_bills*`, `test_turnover_*_2800`, `test_backup`, `test_meter_restore_keep_2790`, `test_bill_number_restore_2790`, `test_wire_*` | 903 passed, 3 skipped | NOT_RUN |
| Types, eslint, wire types, design ratchet, the build | clean | NOT_RUN |
| Unit specs of the screens; the screens in a browser | NOT_RUN (230 and 72 passed on `68ad3ca40`, before the address) | NOT_RUN |
| The tests of the mark on the code before it (must fail) | - | NOT_RUN |
| `test_a_number_of_somebody_who_went_out_an_hour_ago_does_not_stay` on the rule without the hour (must fail) | NOT_RUN | NOT_RUN |
| A full gate | NOT_RUN | NOT_RUN |

On the workstation, on `17e6f7f93`: `test_customer_restore_access_review_2800` 35 passed and `test_customer_erase_number_2800` 34 passed. The five that
failed before are in these two files.

The five that failed on `fae1c82de`:

1. `test_whoever_carries_the_erasure_out_is_told`, both cases: the test looked for the customer's address in the answer, and it was also the name of
   the resident's unit there. The test has an address of its own now.
2. `test_a_card_that_was_somebody_else_does_not_get_the_bills[2.78]` and `test_a_card_that_is_written_another_way_still_sees_the_bills`, both cases: two
   places ended the mark "receives the bills", one by the number as it is written and one by the name and the number however they are written. There
   is one place now (section 1). Clause 15 of `RESIDENT-BILLS-2790` stays as it is, also for a merge.
