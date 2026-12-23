# FLAKY-TENANTS-2790 - the building screen scrolled for a moment after the window changed

Branch `pilot/FLAKY-TENANTS-2790`, base `pilot/TRAIN-2790` (33a3c5745). Version 2.79. Follows FLAKY-LOAD-2790.

`evidence-tenants-structure-building-page-2760`, "a sweep of window heights", Hebrew, failed once on a loaded server: 5 px of scrolling at
1280x720. Alone it passed every time; with the browser's processor slowed six times it failed about once in twenty runs, and a moment later
nothing scrolled. There are two causes, one in the screen and one in the test. Both are fixed.

## 1. What moved

The screen fits itself to the height it is given (TENANTS-STRUCTURE-FLOOR-FIT-BY-HEIGHT-2750, TENANTS-STRUCTURE-BUILDING-PAGE-BY-HEIGHT-2760): it
measures how far the shell scrolls and draws a tighter layout until it fits. Every frame was written down while the window went from 900 px to
600 px in steps of 20:

| What happened | A PC, normal speed | The same PC, processor slowed six times |
|---|---|---|
| The browser tells the screen of the new size | at once | after 80 to 150 ms |
| A frame is painted with the layout of the old size: 16 px too tall at 1280x840, 5 px at 1280x720 | one frame | one frame |
| The fit runs, in the next frame | 33 to 40 ms | 555 to 918 ms |

* **The screen.** It measured in the frame *after* the one in which it was told. So each time a size needed a tighter layout, one frame was
  painted that scrolls, and it stayed on the display until the fit had ended: some 50 ms on a PC, over half a second on a slow one. A person who
  resizes the window sees it, so it is fixed in the screen.
* **The test.** It waited until the layout had stood still for six frames. On the loaded server the page ran 19 frames at the new size before the
  browser told it of that size, all of them alike and 5 px too tall. "Still" was the layout of the old size. This happened in 7 of 896 measurements
  (processor slowed six times, four browsers side by side).

Late fonts were checked and ruled out: with every font 1.2 s late nothing scrolled, on the PC and on the server.

## 2. The fix in the screen

`tenants-structure.ts`, and `tenants-import.ts` which is built the same way: a new size of the scroller is fitted inside the observer's own
callback. The browser runs it after the layout and before the paint, so the layout of the old size is never painted in the new one. A new size of
the panels alone is still measured in the next frame: it is the screen's own drawing.

The scroller is now observed by its border box, as the fit's key already was. The fit may take a scroll bar away, and with the content box that would
count as another new size in the same round, which the browser reports as an error.

## 3. The fix in the tests

* `tests/helpers/window-size.ts`, `sizeTold(page)`: waits until the browser has told the page of the size its scroller has now. An observer is always
  told once after it starts to watch, and after those that watched before it, so no time is guessed.
* `watchPainted(page)`: every size at which a painted frame scrolled.
* A new test in `evidence-tenants-structure-building-page-2760` and in `evidence-tenants-import-building-page-2780`: the window goes lower and higher
  again, and no painted frame scrolls.
* `sizeTold` before every measurement of the three specs that change the window and then measure: the two above and
  `evidence-tenants-floor-fit-by-height-2750`.

The other `evidence-tenants-*` specs that measure scrolling were read. They set the window before the page opens and do not change it, so there is no
late size to wait for, except `evidence-tenants-lobby-poster-2750`, which changes it once for a printed page and does not fit by measurement.

## 4. Another tool in the load lab

`SW_LOAD_RESIZE=<ms>` (`tests/helpers/load-lab.ts`): the browser tells the page of a new size that much later. It makes the late word happen on every
run instead of once in a hundred.

## 5. Proof

Check server, 23 December. "Old interface" is the committed build of 2.78.0; "new interface" is this branch, built there.

| Run | Interface | Result |
|---|---|---|
| `-g "no painted frame scrolls"`, both screens, desktop | old | 2 failed: the building at 840 (16 px), 720 (5), 700 (2), 660 (8) and 600 (4); the import at 860 (8), 720 (15) and 640 (6), each in one frame |
| The same | new | 2 passed |
| The same with real scroll bars, 15 px wide (a temporary copy of the test) | old | failed: up to 18 px |
| The same | new | passed; the page reported no error |
| The sweep of window heights as it was, `SW_LOAD_RESIZE=400` | new | **failed with the gate's own message**: 1280x840 scrolls 16 px, 1280x720 scrolls 5 px |
| The sweep of window heights as it is now, `SW_LOAD_RESIZE=400` | new | passed |
| The sweep and the new tests, processor slowed six times, four browsers side by side, 8 rounds | new | 24 passed |
| `structure-building-page-2760`, `import-building-page-2780`, `floor-fit-by-height-2750`, whole files | new | desktop 59 passed, phone 59, tablet 47 (the others are skipped by their project) |
| `structure-2690`, `floor-paging-phone-2750`, `floor-paging-tablet-2750`, `floor-step-low-phone-2750`, `en-layout-2750` | new | desktop 21 passed, phone 39, tablet 23 |
| `evidence-small-findings-2780`, `evidence-tenants-unit-kind-parking-2740` | new | desktop 4 passed |
| `tsc --noEmit`, `tsc -p tsconfig.tests.json`, eslint of the changed files | - | 0 errors |
| The unit specs of the screens, the load lab and the capture guard | - | 49 passed, 4 skipped |

NOT_RUN: the full gate. No baseline picture of these two screens was found in the `pixel-*` and `visual-*` specs, so none was compared.

## 6. Registry lines

`management/tasks.json`:

```json
{"id": "FLAKY-TENANTS-2790", "title": "The building screen and the file import fit a new window size before it is painted; the tests measure it once the page was told of it", "epic": "QA",
 "phase": "V2", "dependencies": ["FLAKY-LOAD-2790", "TENANTS-STRUCTURE-BUILDING-PAGE-BY-HEIGHT-2760"], "chapters": [], "screens": ["#/tenants/structure"], "owner_role": "frontend",
 "requires_hardware": false,
 "acceptance": ["No painted frame scrolls while the window goes lower and higher", "The sweep of window heights passes when the browser tells of a new size late", "No wait time raised, nothing quarantined"],
 "requirement_ids": ["R-FLAKY-TENANTS-2790-1"], "test_ids": ["AT-FLAKY-TENANTS-2790-1"], "status": "REVIEW", "blocker": null,
 "priority": "P2", "deliverables": ["frontend/src/tenants/tenants-structure.ts", "frontend/src/tenants/tenants-import.ts", "frontend/tests/helpers/window-size.ts", "docs/changes/FLAKY-TENANTS-2790.md"],
 "evidence": ["docs/changes/FLAKY-TENANTS-2790.md"], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-FLAKY-TENANTS-2790-1", "requirement_ids": ["R-FLAKY-TENANTS-2790-1"], "task_ids": ["FLAKY-TENANTS-2790"],
 "title": "The building screen and the file import never paint a frame that scrolls when the window changes", "kind": "integration",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["cd frontend && npx playwright test tests/evidence-tenants-structure-building-page-2760.spec.ts tests/evidence-tenants-import-building-page-2780.spec.ts tests/evidence-tenants-floor-fit-by-height-2750.spec.ts", "cd frontend && npx playwright test -c playwright.unit.config.ts tests/unit-load-lab-2790.spec.ts"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-23; the runs of the branch are in section 5 of the change document.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```

## 7. Line for the add-on's change log (written at the cut)

* Hebrew: "מסך מבנה הבניין ומסך ייבוא הקובץ מתאימים את עצמם לגודל החלון מיד, בלי קפיצה וגלילה לרגע."
* English: "The building structure screen and the file import fit a new window size at once, without a moment of scrolling."
