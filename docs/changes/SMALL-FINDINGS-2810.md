# SMALL-FINDINGS-2810 - a guest is invited to any permitted door; small corrections

Written on `pilot/TRAIN-2800` (`5abd46cbcd`) with `DOOR-NAMES-AND-STALE-2800` (`b4bf21db42`) merged in: the list of doors uses its words. Target release: 2.81.
No migration, no new permission, no new route, no new setting, no change of the command that opens a door.

## What was wrong, and the rule now

1. **A guest could be invited to the first three doors only** (home interface, אינטרקום > אורחים). The form showed three keys, whatever the
   number of the permitted doors, and the server's list ended at 24 doors.
   * Up to three doors: keys on the invitation, as before.
   * From four: one key that says the chosen door. It opens the list of all of them **inside the same sheet**: 8 to a page on a computer and
     a tablet, 4 on a phone, with the pager of the home interface. Nothing scrolls, and the sheet keeps its height while the list gets shorter.
   * With more than one page there is a search. Every word that is typed has to be in the name of the door or of its entrance.
   * What was typed in the invitation stays. The back key, Escape and a press outside the sheet go back to the invitation, not out of it. After
     a key press the focus goes to the chosen door, and back to the key of the door.
   * The server lists every door the person may invite to. The permission is checked for every station, as before, and again when the
     invitation is saved.
2. **The invitation did not say which lock.** Its details and the list of the guests named the station alone. They now say the door in the
   words it was chosen by ("מנעול 2 · כניסה 17"). A door that is not offered any more is the number of its lock and its station. In the
   details the hours have a line of their own, so a long name of a door never cuts them.
3. **The open key of the stations screen waited for an announcement to end.** While an announcement plays, the copy of the stations waits to be
   read again and is not fresh; the server opens a door then (DOOR-NAMES-AND-STALE-2800, rule 1), and only the screen refused. The key and its
   question now follow the live connection. A last-known copy (no live connection) still opens nothing, and calls, announcements and the
   maintenance follow the fresh copy as before.
4. **Somebody whose last day has passed was still counted** in the buildings list and in the structure editor until the nightly pass removed the
   card, while the residents page did not count them. One rule for every number of people: the card is not removed, and its last day, if it has one,
   is today or later (`_LIVES` in `services/tenants/store.py`). What a removal, a merge or the wizard asks about is every card that stands in the
   unit, as before: such a unit reads "occupied", and it is removed only with a target.
5. **The answer of a unit write, and the header of a resident's file, did not count residents who hold the unit as an extra unit**, so the two
   parts of one answer could say two numbers. Both now count as the editor does.
6. **What was typed in the name or the area of a unit while it was being saved was lost** when the answer came. The two fields are read-only
   until then; the focus stays where it is.
7. **Less than 5 litres of water was "0 מ״ק"** in the window of a turnover (the empty days, a reading), and a month of less than half a cubic metre
   was "0" on the customer card. A small amount is never shown as zero now: when the digits of the place would say 0, it is said by its first digit
   ("0.004 מ״ק"). Zero itself, and less than half a thousandth, stay "0". One function: `figureOf` in `frontend/src/customer-card/words.ts`. No amount
   on a bill and no price changes: these are figures on a screen only.
8. **Two keys of the residents' screen had no name on a phone** (the filter, a new resident card): the words are hidden there and the icon says
   nothing to a reader. They have a name and a tooltip at every width, and the filter says how many filters are on.
9. **The number of a vacant unit in the picture of the building was pale** (the whole box was let through at 55%). The box is paler now and the
   number is not.

## Left as it is

* `GET /tenants/buildings/{id}/structure` (the picker of the messages) counts the cards that stand in the units: a message is sent by the
  cards, and the nightly pass is what ends them.
* The list of residents in the file of a unit is of its cards.

## CHANGELOG lines (for the release)

### תוקן - Fixed
- דף הבית, הזמנת אורח: אפשר לבחור מכל הדלתות שמותר להזמין אליהן, ולא רק משלוש, עם חיפוש כשיש הרבה. פרטי ההזמנה אומרים איזה מנעול. - Home interface, inviting a guest: any door you may invite to can be chosen, not only three, with a search when there are many. The invitation says which lock.
- עמדות: מקש הפתיחה פעיל גם בזמן שהכרזה מתנגנת. - Stations: the open key works while an announcement plays too.
- קשרי דיירים: מי שתאריך העזיבה שלו עבר כבר לא נספר ברשימת הבניינים ובמבנה הבניין. מה שמקלידים בשם או בשטח של יחידה לא אובד בזמן השמירה. - Tenant Relations: whoever left is not counted in the buildings list and in the building structure. What is typed in the name or the area of a unit is not lost while it is saved.
- כרטיס הלקוח והחלפת דייר: צריכה קטנה, למשל 4 ליטר מים, כבר לא מוצגת כ־0. - The customer card and a turnover: a small consumption, such as 4 litres of water, is not shown as 0.
- מסך הדיירים: למקשי הסינון והכרטיס החדש יש שם גם בטלפון, ומספר של יחידה פנויה נקרא היטב. - The residents' screen: the filter and new-card keys have a name on a phone too, and the number of a vacant unit is easy to read.

## Verification

2026-12-24 20:30. The runs of `ef2334e382` are on the PC, the screens over the built app.

| What | On | Result |
|---|---|---|
| `test_small_findings_2810.py` | the code before | 6 of 6 failed, as they should |
| `test_small_findings_2810.py` | `17ddc23c48` | 6 passed |
| `evidence-small-findings-2810.spec.ts`, the guest's doors | the code before, desktop | failed, as they should |
| `evidence-small-findings-2810.spec.ts`, the guest's doors | `aeff611573` with the styles of `5ef589f779`, three sizes | 10 passed, 2 skipped (a keyboard on a tablet and a phone) |
| the same file, the open key of a station | `11fb4d789a` | passed on a tablet and a phone; on a computer the page did not load in time then; it passed in the later run below |
| the same test | the code before (`38fd56f7c1`), three sizes | 3 failed, as they should: the open key is off while the copy waits |
| `scripts/design_ratchet.py` | `5ef589f779` | no count above the baseline |
| `evidence-tenants-structure-2690.spec.ts`, `evidence-door-names-2800.spec.ts`, three sizes | `5ef589f779` | 43 passed, 2 skipped |
| the unit specs of the doors, the stations, the home interface and the residents | `5ef589f779` | 121 passed |
| `evidence-wiskey-stations`, `fix-fe-2570`, `evidence-announce-target-2790`, desktop | `5ef589f779` | no failure |
| `home-v3-p1.spec.ts`, desktop | `5ef589f779` | one timed out ("recordings", not a part of this row), and the time limit of the run cut the guests' test and what follows, with `evidence-fix-mh4-2572` and `modal-stack-b-2442`; see the next line |
| these three and all of `evidence-tenants-residents-2690.spec.ts`, desktop, on the test server | `6230cdb2ae` | 48 passed, 3 skipped |
| point 7: `unit-small-findings-2810.spec.ts` | the code before | failed, as it should |
| the same, with the unit specs of the residents, the doors and the customers | `ef2334e382` | 72 passed |
| points 8, 9: the new test of `evidence-tenants-residents-2690.spec.ts`, three sizes | the code before (`38fd56f7c1`) | 3 failed, as they should |
| all of `evidence-tenants-residents-2690.spec.ts` and `evidence-small-findings-2810.spec.ts`, three sizes | `ef2334e382` | 76 passed, 2 skipped (a keyboard on a tablet and a phone) |
| `test_small_findings_2810.py` | `ef2334e382` | 6 passed |
| types (app and tests) | `9fcb9b1577` | failed: one missing import in `customer-card/meter-use.ts`; corrected in `054b74b16e`. The app, the tests and eslint of points 7 to 9 are clean on `6230cdb2ae` |
| types and eslint of points 1 to 6 | `aeff611573` | clean |
| the server tests that scan the source | `11fb4d789a` | all passed (exit 0) |
| the API inventory, the design and language ratchets, the count forms, the wire types | `11fb4d789a` | no change and no rise |
| the server tests of the tenants, the customers and the doors (73 files) | `6230cdb2ae` | 1746 passed, 1 skipped, 1 failed: `test_tenants_wa_2690.py::test_the_share_holds_under_parallel_senders_next_to_ticket_traffic`, threads that did not meet in time. The row does not touch that code; alone it passed three times of three |

Pictures: `docs/design/evidence/SMALL-FINDINGS-2810/` (invented stations and names).

## Register rows (for the lead; `management/*.json` is not edited on this branch)

`management/tasks.json`:

```json
{"id": "SMALL-FINDINGS-2810", "title": "A guest is invited to any permitted door, and the invitation says which lock; four small corrections", "epic": "ACCESS",
 "phase": "V2", "dependencies": ["DOOR-NAMES-AND-STALE-2800"], "chapters": [], "screens": ["#/home/intercom/guests", "#/wiskey/devices", "#/tenants/structure", "#/tenants/residents", "#/customers"], "owner_role": "fullstack",
 "requires_hardware": false,
 "acceptance": ["A guest can be invited to every door the person may invite to, without scrolling, with a search when there is more than one page", "The invitation and the list of the guests say which lock", "The open key of a station follows the live connection, also while the copy waits for an announcement to end; a last-known copy opens nothing", "Whoever does not live in the building any more is in no total of people", "The answer of a unit write and the header of a resident's file count as the editor does", "Nothing typed in the name or the area of a unit is lost while it is saved", "A small amount of water or electricity is never shown as zero", "Every key of the residents' screen has a name at every width, and the numbers in the picture of the building have a contrast of 4.5 at least"],
 "requirement_ids": ["R-SMALL-FINDINGS-2810-1"], "test_ids": ["AT-SMALL-FINDINGS-2810-1"], "status": "REVIEW", "blocker": null,
 "priority": "P2", "deliverables": ["frontend/src/home/home-intercom.ts", "frontend/src/access-control/door-question.ts", "frontend/src/screens/wiskey-stations.ts", "frontend/src/tenants/tenants-structure.ts", "smplwise_vms/backend/smplwise/services/home_v3.py", "smplwise_vms/backend/smplwise/services/tenants/store.py", "docs/changes/SMALL-FINDINGS-2810.md"],
 "evidence": ["docs/design/evidence/SMALL-FINDINGS-2810"], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-SMALL-FINDINGS-2810-1", "requirement_ids": ["R-SMALL-FINDINGS-2810-1"], "task_ids": ["SMALL-FINDINGS-2810"],
 "title": "Every permitted door of a guest invitation; the open key over a live connection; one rule of who lives in a building; the fields of a unit while it is saved", "kind": "integration",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["cd smplwise_vms/backend && python -m pytest tests/test_small_findings_2810.py tests/test_guest_doors_2800.py tests/test_tenants_people_count_2800.py -q", "cd frontend && npx playwright test tests/evidence-small-findings-2810.spec.ts tests/evidence-tenants-structure-2690.spec.ts tests/evidence-tenants-residents-2690.spec.ts && npx playwright test -c playwright.unit.config.ts tests/unit-small-findings-2810.spec.ts"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-24; the runs of the branch are in the Verification section of the change document.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
