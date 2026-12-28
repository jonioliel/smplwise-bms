# CONTACT-COMPANY-2850 - the company of a person, in the list and for the manager of a department

Release 2.85, over SELECT-SAVED-REST-2850. One read of the server and one screen. No migration, no new permission, no new text.

## What was seen
| Where | What happened | Why |
|---|---|---|
| The list of the persons, and a search | The row of a person did not name the company they work for | The server took the names of the companies from the rows of the same answer. The screen asks for persons only, so no company was among them. |
| The card of a person, opened by the manager of a department | The only choice was the saved company or "none" | The screen asked for the companies only for the office. The server gives a manager the companies he reads, and accepts one of them for a person. |

## The change
- `services/tickets/contacts.list_for`: the companies that are not among the rows are read once, by their ids. A name is given for a company that the caller reads, by
  the rule the list already has.
- `tickets/contacts-directory`: the companies are loaded for a manager of a department too. The extra read of one row, which SELECT-SAVED-REST-2850 added for a manager
  because the list had no name, is taken off. A company that he does not read is shown with the existing words "not in the list", and a save of another field leaves it.

## Release notes
- עברית: ברשימת אנשי הקשר מופיע שם החברה של כל אדם, ומנהל מחלקה יכול לבחור לאיש קשר חברה מתוך החברות שברשימה שלו.
- English: The list of contacts names the company of each person, and a department manager can choose a contact's company among those in his list.

## Tests
A workstation, 2026-12-28, one run at a time. The new browser spec opens each case at the size of a desktop, a tablet and a phone.

| What | Result |
|---|---|
| Before: `test_tickets_s4_directory.py` and `test_tickets_dept_handlers.py`, the new case of each | 2 failed as expected: the name is missing. In the second, choosing a company by a manager was already accepted. |
| Before: `unit-contact-company-2850.spec.ts` | 6 failed as expected (the manager), 3 passed (the office) |
| b5d454d017: `unit-contact-company-2850.spec.ts` and `unit-select-saved-rest-2850.spec.ts` | 33 passed |
| b5d454d017: `test_tickets_s4_directory.py`, `test_tickets_dept_handlers.py`, the whole files | 41 and 34 passed |
| b5d454d017: `test_tickets_dept_handlers_decisions.py`, `test_tickets_directory_permission.py`, `test_tickets_handlers_page.py`, `test_vendmark_295.py` | 49, 6, 12 and 8 passed |
| Types of the source and of the tests; eslint on the three files | clean |

NOT_RUN: the screen specs of the contacts, the whole unit suite and the full gate.

## For the register
CONTACT-COMPANY-2850, release 2.85. To REVIEW once merged. Tests: `unit-contact-company-2850.spec.ts` (`npx playwright test -c playwright.unit.config.ts`),
`test_tickets_s4_directory.py`, `test_tickets_dept_handlers.py`.
