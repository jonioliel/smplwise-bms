# BILL-CORRECTION-PAID-2820 - the sentence about the difference does not push the graph to a second page

Base: `pilot/TRIAL-2820`. Closes limit 7 of `BILL-CORRECTION-PAID-2810.md`. No migration.

## 1. The findings

- A corrected bill that is to pay (the setting) has the sentence "החשבון הקודם כבר שולם, ולכן מסדירים רק את ההפרש". On the Hebrew file of an electricity bill its line pushed the usage graph to a second page.
- Findings 3, 4 and 5 of `BILL-CORRECTION-PAID-2810` were closed in `BILL-PAID-DIFFERENCE-2820`: the home screen says "corrected after payment" instead of a day, the log says the value that was
  saved, and a draft whose sums or form changed is shown again before it is issued. Nothing more is needed here.

## 2. What changes

`services/bill_pdf_html.py`, only on a file with the sentence (`SETTLES_CSS`): the gaps between the parts of the page are 2.75 mm instead of 4 mm, and 1.5 mm instead of 2.5 mm around the sentence and the line of the
marked bill. No text is smaller and nothing is left out. A file without the sentence is the same to the letter.

A file is drawn at every request. So a bill with the sentence that was issued by 2.81 is drawn closer from now on, with the same sums and the same text.

## 3. Limits

The English file of such a bill was on two pages before the sentence as well (the box that says that it is a translation), and stays so.

## 4. What ran

`test_bill_sentence_page_2820.py` on the shared tree of 2.82 (`7689dbf6c6`), the full round on the runner, 26.12: 16 passed, none skipped.

NOT_RUN: the same file on the code before the change, where it must fail. It waits in the queue of the runner.
