# TENANT-COUNT-REST-2810 - what TENANT-COUNT-2800 left open: where each point stands

Read on `3970af4e3d`, 2026-12-24. This row changes no code: three of the four points are corrected in SMALL-FINDINGS-2810 (`ef2334e382`), and
doing them here again would only make two versions of the same lines. The fourth is a choice of words for the owner.

| Finding | Read in the code of this base | Where it is corrected |
|---|---|---|
| The area of a unit is not locked while it is saved, and what is typed meanwhile is lost | True: the field has no `readonly`, and the answer writes `areaDraft` again (`tenants-structure.ts`). The name of the unit had the same fault | SMALL-FINDINGS-2810, point 6: both fields are read-only until the answer |
| A last day that has passed is counted in the building and not in the tree | True: `store.held` and `store.counts` ask only that the card is not removed; the tree leaves out a former resident | SMALL-FINDINGS-2810, point 4: one rule, `_LIVES` in `store.py` |
| The `unit` of an answer leaves out who holds it as an extra unit | True: `router_store.live_card_count` reads the home unit only; the header of a resident's file used it too | SMALL-FINDINGS-2810, point 5: `store.unit_people` |
| The words "N כרטיסים מתאימים" over the results of a search | The number is right: a person is one card, also in several rows, and the further rows say "יחידה נוספת". One result already reads in the singular, by `i18n/count-words.ts` | Nowhere: a choice of words |

The question for the owner: over the results of a search, (a) keep "2 כרטיסים מתאימים", or (b) say "2 דיירים" ("עסקים" in a commercial site), as the
rest of the screen does (recommended: the list may show three rows for two people, and "cards" reads as the rows).

## Verification

The tests of the three points are in SMALL-FINDINGS-2810 (`test_small_findings_2810.py`, `evidence-tenants-structure-2690.spec.ts`); its document
says what ran. Nothing ran for this row, and there is nothing of its own to run. No register rows: the points belong to SMALL-FINDINGS-2810.
