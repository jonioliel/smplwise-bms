# REQUIRED-FIELD-SEEN-2830 - a form that is not saved because of a field goes to that field

Branch `pilot/REQUIRED-FIELD-SEEN-2830`, base cedfc8982b (FORM-ERROR-SEEN-2820, as in 2.81.2). Version 2.83. Interface only, no migration.

## 1. What was met

A field that is missing or wrong is marked where it stands. In a long form that is not where the person is: Save looked as if nothing had happened. It was left open by
FORM-ERROR-SEEN-2820, which took care of what the server says about the whole form.

## 2. The change

`frontend/src/components/first-fault.ts`, loaded once by `main.ts`. No form calls it. When a save key is pressed, the first field that is marked is brought into view with its label
and its message, and gets the focus.

* **A mark** is what the forms already write: `aria-invalid`, the `err` class of an input, or the message of a field that has no mark of its own.
* **Where it looks:** the dialog, the sheet or the `<form>` of the key. Without one, the card of the key, and in the rest of the page only a mark that came with a press.
* **When:** at once, and up to four seconds later for a field that the server names in its answer.
* **The person comes first:** whoever pressed, typed or scrolled since, or was taken elsewhere by the form itself, is not moved. A field that is in view is not moved, it only gets the focus.
* **Less motion:** at once and without an animation, by the same rule as the rest of the application (`motionReduced`).
* A box that only cuts (`overflow: hidden`) is not scrolled, unless it is already out of its place: a browser moves such a box when a field gets the focus, and nobody can scroll it back.

`frontend/src/access-external/request-dialog.ts` had a scroll of its own for this; it is gone.

The issue of a bill (electricity, water) has its test now: it was open in FORM-ERROR-SEEN-2820. That part has no change of code here.

## 3. Runs

On the workstation, 26.12, one worker, no retries. Sizes: tablet 1024x768, phone 390x844, small phone 360x640.

| What | Result |
|---|---|
| `tests/unit-required-field-seen-2830.spec.ts`, six cases at three sizes, on the code before the change (5ae1e35908) | 18 of 18 failed, each because the focus did not go to the field |
| The same on the code after the change | 18 passed, and the 6 of "what stays as it was" |
| The way to the field in a phone's form, with less motion asked for / not asked for | one step / an animation |
| `tests/unit-form-error-seen-2820.spec.ts`, the issue of a bill (electricity, water) at three sizes, on 5ae1e35908 | 6 of 6 failed on the place of the sentence |
| The whole of that file on the code after | 24 passed (before the last change of `first-fault.ts`, which that file does not load) |
| unit-fix-fe3-2571-ui, i18n-lang-packs-2443, home-lazy-2440, diag-tabs-2440, entry-chunk, customer-form-2440, a11y-polished-lint, a11y-rows-2443 (with the 24 above: 88 passed) | passed |
| Types of the application and of the tests, eslint of the changed files, `vite build` | exit 0, each |
| `scripts/bundle-budget.mjs --enforce` | within the budget: 693115 B of 699000 (gzip) |

The first run after the change had 4 failures of 24, on the phones: the test had moved the sheet itself, a box that only cuts, and the component left it there. The component puts such a
box back now; the test did not change for it.

Not run: the specs over the built interface (`evidence-accessreq-293`, whose dialog lost a scroll of its own, and the evidence of the water and the maintenance), and nothing on the test server.

On 2.82 (`f3f1d15f65`), branch `local/REQUIRED-FIELD-2830`, 2026-12-27: the four commits were moved one by one. The last two had brought red tests: a message is a mark only when it
stands inside a field, and a mark that was there before the press is not taken for a new one. `first-fault.ts` was changed for them.

| What | Result |
|---|---|
| `unit-required-field-seen-2830.spec.ts`, "what stays as it was", on the code before that change | 10 failed, 9 passed |
| The whole file and `unit-form-error-seen-2820.spec.ts` on the code after it, on the test server at `4c0e664d37` | 37 and 24 passed. The two cases of the motion measured for 1.5 s; now they measure until the field stands still: NOT_RUN |
| `evidence-accessreq-293.spec.ts`, types, eslint, on the test server at `4c0e664d37` | 27 passed, clean, clean |

## 4. Open

* A form whose Save is disabled until it is complete never gets a press, so nothing leads to the field there.
* The residents' application and the public page of a request are bundles of their own and do not load this.
* A message that belongs to no field (the form as a whole) is not a field; FORM-ERROR-SEEN-2820 is about those.
* Three long forms are in the test. The others are covered by the marks they share, not by a test of each.

## 5. Release notes

* HE: כשחסר שדה או שערך שגוי, הטופס עובר לבד לשדה הראשון שצריך תיקון ומסמן אותו, גם בטופס ארוך ובטלפון.
* EN: When a field is missing or wrong, the form goes to the first field that needs attention and puts the cursor there, also in a long form and on a phone.

## 6. Registry lines

`management/tasks.json`:

```json
{"id": "REQUIRED-FIELD-SEEN-2830", "title": "A form that is not saved because of a field goes to that field", "epic": "UX",
 "phase": "V2", "dependencies": ["FORM-ERROR-SEEN-2820"], "chapters": [], "screens": [], "owner_role": "frontend",
 "requires_hardware": false,
 "acceptance": ["After Save the first field that is marked is whole on the screen with its message, and has the focus, at three sizes", "Whoever asked for less motion gets no animation", "Whoever went on to another field is not moved"],
 "requirement_ids": ["R-REQUIRED-FIELD-SEEN-2830-1"], "test_ids": ["AT-REQUIRED-FIELD-SEEN-2830-1"], "status": "IN_PROGRESS", "blocker": null,
 "priority": "P2", "deliverables": ["frontend/src/components/first-fault.ts", "frontend/src/main.ts", "frontend/tests/helpers/form-page.ts", "frontend/tests/unit-required-field-seen-2830.spec.ts", "frontend/tests/unit-form-error-seen-2820.spec.ts", "docs/changes/REQUIRED-FIELD-SEEN-2830.md"],
 "evidence": ["docs/changes/REQUIRED-FIELD-SEEN-2830.md"], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-REQUIRED-FIELD-SEEN-2830-1", "requirement_ids": ["R-REQUIRED-FIELD-SEEN-2830-1"], "task_ids": ["REQUIRED-FIELD-SEEN-2830"],
 "title": "Three long forms at three sizes: Save goes to the first field that is missing or wrong", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["cd frontend && npx playwright test -c playwright.unit.config.ts tests/unit-required-field-seen-2830.spec.ts"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-26; the runs of the branch are in section 3 of the change document.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
