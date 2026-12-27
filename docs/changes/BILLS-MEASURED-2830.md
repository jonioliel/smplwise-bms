# BILLS-MEASURED-2830 - a page of the bills is the rows that are drawn whole

Electricity and water, the list of the bills. No server change, no migration, no new text. The sums and the periods of the bills are not touched: only which bills are on which page.

## 1. What changes

- On a desktop the number of bills on a page was a guess by the height of the window and of a row (45 or 57 pixels). A row is 69 when a name goes on in a second line, so the page scrolled and the pager was under its end.
- Now it is measured: the first answer has more bills than fit, they are drawn, and the page keeps those that are whole in the page area. When the window or the area changes it is measured again, and the bill that was
  first on the screen stays on it.
- When all the bills fit without a pager there is one page.
- A phone and a tablet without the fitted page are as before (25 or 200 rows).

## 2. How

- `electricity/bill-room.ts` measures the place of the rows, with a pager and without one. `components/fit-rows.ts` says how many fit.
- `electricity/bill-pages.ts` asks once for the first page and cuts the answer. Another request is made only when the page that is shown is not the first one, or when more fit than were asked for.
- `BillPages.pages` is of the rows that are on the screen and changes together with them. While another answer is on its way the pager stays as it was, so a part of the list never looks like all of it.
- `components/scroll-parent.ts` was moved out of `screens/devices-shared.ts`, which still exports it.

## 3. Over 2.82

2.82 has a correction of the same guess (`BILLS-FIT-ROWS-2820`): a row of 57 in a wide window, one more bill than a page holds, and 270 pixels beside the rows. The measure replaces all three.
In the merge `bill-pages.ts` and the constructor call in `elec-bills-list.ts` are of this row, and `tests/bills-pages-2820.spec.ts` is of 2.82 as it is: its expectations hold here too.

## 4. What ran

NOT_RUN on this branch: it stands over an old commit of 2.82. The results of the trial merge over `f3f1d15f65` are written here when they are there.
