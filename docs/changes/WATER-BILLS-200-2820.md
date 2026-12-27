# WATER-BILLS-200-2820 - the bills are counted by the server, and their lists go page by page

Base: `pilot/BILL-VOID-AFTER-PAID-2820` (`47bba5f6fb`). Water and electricity. No migration.

## 1. The finding

- **Water bills**: the screen read the first 200 bills and counted them itself. With more, the filters, "drafts" and "late" were too low, a search did not find an older bill, the
  file had 200 rows at most, and nothing said so. The sums beside them were already of all the bills, so the tiles did not agree with each other.
- **Electricity bills**: the same from 500, and the list of months as well.
- **Customers**: the water screens read the first 200 customers and the electricity ones the first 500. Whoever came after them was in neither the list nor the choice of a customer for an account.
- **The customer card**: its sums are of all the bills. It lists up to 60 of each utility, the unpaid ones first, and did not say that there are more.

## 2. What changes

- `GET /infra/water/bills` also answers `late`: issued or sent, with a day to pay by before today at the installation. A correction of a paid bill that has no day to pay by is not late, and
  one that was sealed as a bill to pay (the setting) is. The rule left the browser (`isLate`).
- `GET /energy/bills` also answers `months` (that bills end in) and takes `month=YYYY-MM`.
- `counts`, `sums`, `late` and `months` are of the search and before the state filter, as `counts` and `sums` were.
- **The order of the pages is one**: bills of the same days that were made in the same second had no fixed order, so a bill could be on two pages and another on none. The id decides now.
- **The search** is text only: `%` and `_` are not wildcards. A bill is also found by the name of the customer that is written on it, as the screens did, and not only by the name he has now.
- **The screens** ask for one page at a time, with the filter and the search (`electricity/bill-pages.ts`). The tiles and the counts stay of all the bills while something is searched, as they were. On a desktop a page is
  the rows that the window has room for; on a phone 25; with the long lists set to scroll 200. One bill more than that stands where the pager would, and is not a page of its own (BILLS-FIT-ROWS-2820). An older answer never takes the place of a newer one.
- **What is in the search box counts** also when a filter is pressed, a page is turned or the file is asked for before the typing stopped. The search was lost then, and the list and the
  file were of everybody.
- **The file of the water bills** has every bill of the filter, read in parts of 500. **Customers** are read to the last one (`api/every-page.ts`). Both by a place and not by the number of a page: the four lists answer `next`,
  and `after=<next>` goes on from there (`customer_span.one_answer`). A bill that is made or removed in the middle moves no other one, so none is given twice and none is missing.
- **The customer card** says "60 of 240 electricity bills are shown" when a utility has more than it lists, with a link to the bills of this customer. `GET /customers/{id}/parts` answers `bills.of_all` only then. The
  limit of 60 stays.
- **The bills of one customer**: `#/infra/water/bills?customer=<billing id>` and the same of electricity. Whose bills they are is written over the list, with the way back to all of them, and the numbers are of this customer.
  Drafts and voided bills are there too, and are not on the card, so the list may have more than the card says.
  The name stays when a filter leaves none of them, and a bill that was opened from this list leads back to it.

## 3. By hand

`bills-pages-2820.spec.ts`: 5 bills and 230 older ones. Every third older one is a draft: 77, with the first one 78. The other 153 were sent, with the one that was there 154. Late: 153 + 1 sent + 1 issued = 155.

## 4. Tests that changed

- `unit-water-billing.spec.ts` and `unit-bill-paid-difference-2820.spec.ts`: the four checks of `isLate` left with it. `test_bills_count_all_2820.py` checks the same cases on the server: issued, sent, paid, a later day,
  no day, a correction with and without the setting.
- `test_bills_count_all_2820.py` also has whoever keeps one building (the numbers of its bills alone), the midnight of the installation, and a reading of all of them while bills come and go.
- `wkwater-mocks.ts` answers the bills and the customers as the server does: filter, search, counts, late and pages. It used to give everything with fixed counts.

## 5. Limits

1. The two dialogs that read the bills of one account (`elec-account-page.ts`, `elec-bill-create.ts`) still read up to 500 of it.
2. The rows of a page are computed from the height of the window when the first page is read, not measured. On 26.12 a row was measured in the frame of the application (electricity, demo building): 57px at 1440x900 and 1366x768, and
   69px at 1024x768, where the names take two lines. From a width of 1280 the count takes 57px for a row; under it still 45px, so on a tablet the page scrolls (up to 383px), as it did before the pages. By the
   same measures, electricity at 1440x900: with 11 rows the pager ends 4px under the window, and 12 bills on one page scroll 43px. A list of what residents reported, over the bills, adds to it.
   Measured rows, in all the sizes: BILLS-MEASURED-2830.

## 6. What ran

On the workstation, at `2bb5579415`: `test_bills_count_all_2820.py` 20 passed and 1 failed, and the rest was cut at the limit of 10 minutes.
The failure was in the test (its second round met the warning of a bill that was marked as paid); each setting now has a world of its own.
On the code of this head only the syntax of the 26 screen files was checked (esbuild, no errors).

On the server code and the tests of this head (26 December, workstation, in four parts because of the limit of 10 minutes):
`test_bills_count_all_2820.py`, all 29 passed (6, 16, 3 and 4). This is the branch alone, not the joint head of the bills.

NOT_RUN at this head: the screens, the units, the types, ESLint, and everything on the test server.

Merge into the trial tree of 2.82, by hand; no side is taken whole. `page-bills.ts` conflicts in the three summary tiles:

- from this branch: `sums` of the server, `l.count(...)`, and the line `data-bt="corrected"`;
- from METERS-WIDTH-2820 (`565aa04913`): the import of `longNumber`, `data-money data-long=${longNumber(fmtIls(sums.open).replace('\u00a0₪', ''))}`
  on the `div class="v"` of the open amount, and the same with `sums.paid`;
- `.replace('\u00a0₪', '')` in both tiles. There `fmtIls` writes a no-break space; on this branch alone it writes a plain one, and so do the tiles.

After the merge a tile must show one shekel sign, not two. The conflict of `elec-bill-paper.ts` with METERS-WIDTH-2820 comes from the base of
this branch (BILL-VOID-AFTER-PAID-2820), not from a change made here.

### BILLS-FIT-ROWS-2820, 26.12, on the workstation, over 7689dbf6c6

The round of 2.82 found 11 rows of 12 on the tablet: `elec-existing-abilities-2780.spec.ts`, EB-01. The window gave 11 rows, and the twelfth bill was a second page of one row.

| What | Result |
|---|---|
| The test that failed, on the source, desktop, tablet, phone | 3 passed |
| Before the change, by the round: water at 1366x768, the pager is 47px under the window | failed, desktop. 8 rows; now 6 |
| `bills-pages-2820.spec.ts` without the electricity, three sizes (9c087311fb, PC, built app, 27.12) | 32 passed |
| Its electricity cases, three sizes, development server (413961d9f0, PC, 27.12) | 8 passed, 10 skipped, 3 failed: the way back to all the bills. The page of the tests did not hand a changed query to the screen, as the application does |
| The same file on the merged tree, after the page of the tests was mended there (85b56baeb3, test server, reported by the agent of the merge) | 38 passed, 22 skipped |
| `electricity-bills.spec.ts`, development server | 66 passed |
| `elec-existing-abilities-2780.spec.ts` with EB-01, desktop and tablet, development server | passed |
| Types, and eslint on the changed files, 413961d9f0 (PC, 27.12) | PASS |

The two electricity tests of `bills-pages-2820.spec.ts` need the development server; the round ran them on the built interface. The head of the file says so now.
