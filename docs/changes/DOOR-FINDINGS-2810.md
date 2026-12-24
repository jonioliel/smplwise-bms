# DOOR-FINDINGS-2810 - the open door question of the call banner waits while its door is not offered

Written on `3970af4e3d`. Target release: 2.81. No migration, no permission, no route, no setting, no change of the command that opens a door.

## What was wrong, and the rule now

A call offers only the doors its station can open (DOOR-NAMES-AND-STALE-2800, rule 2). On the home screen a question that was already open kept
its place and its "yes" waited; in the call banner the "yes" could still be pressed after the station went down or its capabilities changed, and
the opening was sent for the server to refuse. The banner now does as the home screen does: the question stays, "yes" is off, one line says
"אי אפשר לפתוח את הדלת הזו עכשיו", and "cancel" works. When the door is offered again the same question can be answered.

## The other findings of DOOR-NAMES-AND-STALE-2800, read in the code of this base

| Finding | Verdict |
|---|---|
| A guest invitation shows 3 doors with no sign of more | True on this base. Corrected in SMALL-FINDINGS-2810 (point 1); not done again here |
| The name of the lock is missing in a saved invitation | True on this base. Corrected in SMALL-FINDINGS-2810 (point 2) |
| The door key is off after a refresh that failed | True on this base, while an announcement plays: the connection is live and only the copy waits. Corrected in SMALL-FINDINGS-2810 (point 3) |
| Two stations of one name, one unnamed lock each, read alike | True, here and in SMALL-FINDINGS-2810. Needs a decision of the owner; nothing is built |

The question for the owner: when two stations have the same name, (a) add the building the station is placed in, and ask the administrator to
rename one of them when that does not tell them apart either (recommended), or (b) only ask the administrator to rename.

## CHANGELOG line (for the release)

### תוקן - Fixed
- חלון שיחה נכנסת: אם הדלת כבר לא זמינה לפתיחה בזמן שהשאלה פתוחה, מקש הפתיחה כבה והחלון אומר זאת. - Incoming call: when the door can no longer be opened while its question is open, the open key is off and the window says so.

## Verification

Everything is NOT_RUN, on the code before and on the new: the PC and the test server were taken by 2.80. Only the syntax of the changed files was
checked. The tests-first commit is `da3a0d7eac`; the new test is in `frontend/tests/evidence-incoming-call.spec.ts` ("an open question whose door
is not offered any more"), against a mocked backend.

## Register rows (for the lead; `management/*.json` is not edited on this branch)

`management/tasks.json`:

```json
{"id": "DOOR-FINDINGS-2810", "title": "The open door question of the call banner waits while its door is not offered", "epic": "ACCESS",
 "phase": "V2", "dependencies": ["DOOR-NAMES-AND-STALE-2800"], "chapters": [], "screens": [], "owner_role": "fullstack",
 "requires_hardware": false,
 "acceptance": ["While the door of an open question is not offered, its yes is off, the banner says so and nothing is sent", "When the door is offered again the same question can be answered"],
 "requirement_ids": ["R-DOOR-FINDINGS-2810-1"], "test_ids": ["AT-DOOR-FINDINGS-2810-1"], "status": "REVIEW", "blocker": null,
 "priority": "P2", "deliverables": ["frontend/src/components/sw-incoming-call.ts", "docs/changes/DOOR-FINDINGS-2810.md"],
 "evidence": [], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-DOOR-FINDINGS-2810-1", "requirement_ids": ["R-DOOR-FINDINGS-2810-1"], "task_ids": ["DOOR-FINDINGS-2810"],
 "title": "The open door question of the call banner follows what the call offers", "kind": "integration",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["cd frontend && npx playwright test tests/evidence-incoming-call.spec.ts tests/evidence-physical-confirm-2540.spec.ts"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-24.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
