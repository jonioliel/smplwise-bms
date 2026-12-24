# BILL-ONE-WORD-2810 - one word for the bill

Target: 2.81. **Not to be merged before the owner has seen the pictures and said yes.**

The owner's answer (2026-12-24, question 5, option a): the document a customer pays is "חשבון" everywhere, and the group of
meters that is billed together gets another name. He asked for pictures of today and after first.

Until now the residents, the printed paper and the customer card called the document "חשבון", and the electricity and water
pages called it "חיוב". On those pages "חשבון" was also the name of the group of meters.

## The rule

| The thing | Hebrew before | Hebrew now | English |
|---|---|---|---|
| The document | "חיוב" in electricity and water, "חשבון" elsewhere | "חשבון" | Bill (as before) |
| The meters that are billed together | "חשבון" | "קבוצת מונים" | Account (as before) |
| How the usage of the group is worked out | "נוסחת החשבון" | "נוסחת החישוב" | Account formula (as before) |

The owner's example for the group was "מוני הלקוח". It is not used because the group has to be counted, opened, paused and
deleted ("the customer has 2 ..."), and "delete the customer's meters" would read as if the meters themselves go.

"חיוב" stays where it says how much is charged and not which document: "לחיוב (קוט״ש)", "סה״כ לחיוב", "ללא חיוב" of a
contractor in the tickets, and the verb ("כבר חויב").

Only words change. The names of fields, permissions, routes, tab ids, error codes and tables are the same, and so is every
sum. An issued bill whose PDF was already stored is served from the stored file, as before. When there is no stored file, the
PDF is drawn from the bill's snapshot, and its headings use the new words. The notes inside an issued bill keep the words
they were written with. The residents' page already said "חשבון" everywhere, so nothing changes there.

## For whoever is used to the old tabs

The tab "חשבונות" moves: until now it was the list of the groups, and now it is the list of the bills. The address of each
page is the same. This belongs in the changelog of 2.81.

Proposed line (Hebrew): במסכי החשמל והמים המסמך נקרא עכשיו "חשבון" ולא "חיוב", כמו באפליקציה ועל הנייר. המונים שמחויבים יחד נקראים "קבוצת מונים". הלשונית "חשבונות" מציגה מעכשיו את החשבונות עצמם, והרשימה שהייתה שם נמצאת בלשונית "קבוצות מונים".

Proposed line (English): In Hebrew, the electricity and water pages now call a bill by the same word as the app and the paper. The tab names changed with it; English is the same, except for a few error messages that said charge or invoice for a bill.

## Pictures

`frontend/tests/evidence-bill-one-word-2810.spec.ts` takes the same 19 places in Hebrew and English at three sizes, on the
base and on the branch (`SW_EVIDENCE=1 SW_SHOTS=<folder>`). It looks for places and not for words, so one file serves both.
The pictures and the list of words are kept outside the repository until the owner decides.

## Register rows (for the lead; `management/*.json` is not edited on this branch)

`management/tasks.json`:

```json
{"id": "BILL-ONE-WORD-2810", "title": "One word for the bill, and a name of its own for the group of meters", "epic": "ENERGY",
 "phase": "V2", "dependencies": ["BILL-WORDS-CLEAR-2800", "WATER-BILL-WORDS-2800"], "chapters": [], "screens": [], "owner_role": "fullstack",
 "requires_hardware": false,
 "acceptance": ["The owner approved the pictures of today and after", "The document is called by one Hebrew word on the electricity and water pages, the customer card, the printed paper, the notifications and the server's answers", "The group of meters has its own name, and ids, routes, permissions and sums are unchanged"],
 "requirement_ids": ["R-BILL-ONE-WORD-2810-1"], "test_ids": ["AT-BILL-ONE-WORD-2810-1"], "status": "IN_PROGRESS", "blocker": "the owner's approval of the pictures",
 "priority": "P2", "deliverables": ["frontend/src/shell/nav.ts", "frontend/src/water/i18n.ts", "frontend/tests/unit-bill-one-word-2810.spec.ts", "smplwise_vms/backend/tests/test_bill_one_word_2810.py", "docs/changes/BILL-ONE-WORD-2810.md"],
 "evidence": [], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-BILL-ONE-WORD-2810-1", "requirement_ids": ["R-BILL-ONE-WORD-2810-1"], "task_ids": ["BILL-ONE-WORD-2810"],
 "title": "No text of the screens or of the server calls the bill by the other word, and the tabs keep their addresses", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["npx playwright test -c playwright.unit.config.ts tests/unit-bill-one-word-2810.spec.ts", "python -m pytest smplwise_vms/backend/tests/test_bill_one_word_2810.py"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-24.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```

## What ran

State: **partial**, 24.12.2026, on the PC. `749ab9c4d` for the branch, `aef8844e6` (the base of the pictures) for today.

| what | result |
|---|---|
| pictures, 19 places, Hebrew and English, three sizes, today and after | taken, none missing, looked at. A first run lost four to a cold start (retaken), and the customers' list was taken before its rows came (the spec now waits for them; retaken) |
| backend `test_bill_one_word_2810.py` | 3 passed, on `749ab9c4d` |
| the other six server files that quote the words, types, eslint, unit, the changed screen specs, count forms | NOT_RUN, they run on the test server after the gate of 2.80 |
| the full gate | NOT_RUN |

Seen in the pictures, to decide with the words:

* the customers' list on a desktop shows 9 cards on a page and not 12: "קבוצות מונים" is wider than "חשבונות", so phone and mail wrap;
* the table of the water groups is already cut at its side on a tablet today, and the longer headings cut a little more of the last column.
