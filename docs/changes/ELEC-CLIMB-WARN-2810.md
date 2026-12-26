# ELEC-CLIMB-WARN-2810 - an automatic electricity bill with a large doubtful climb of a meter stays a draft

Release 2.81, on top of WATER-CLIMB-WARN-2810 (ca8bf71dc9). No migration. No amount changes.

## 1. What was wrong

WATER-CLIMB-WARN-2810 warns whoever issues a bill in which a meter rose at once and, outside of the bill, also fell. Nobody sees the warning of a bill that is issued automatically. An
automatic water bill therefore stays a draft when such climbs are more than a tenth of it. An automatic electricity bill was still issued, and nothing said it. The owner decided on 24.12 that
electricity does the same, with a setting to send it as usual.

## 2. What is done

- **The rule is the one of water**, the same code: which climbs (`meter_climb`), more than a tenth of the bill (`bill_readings.Readings.doubtful`; exactly a tenth is issued), only up to the reading
  that the bill stopped at, held by `before_issue.hold`, told by `before_issue.tell_climbs`. The automatic run of electricity now says that it has the setting; that is the whole switch.
- **The setting** is `auto.hold_climb` of the billing settings (true; an installation that saved its settings before has true as well). It needs `energy.manage`, as the tariffs do. A change is in the
  audit log with the new value. Saving the delay on the other page does not touch it. Water keeps its own setting: neither changes the other.
- **On the screen** it is a card beside the electricity tariffs, the card that water has (`electricity/climb-choice.ts`, now one for both): "Keep a draft to check" or "Send as usual".
- **The draft** says why in the list of bills, on its page, in the notice and in its log; computed again it waits for the same. It is not issued by itself later, not even after the setting was
  changed, and no second one is made. A person issues it with the warning in the dialog and without a reason. A final bill of a customer who left waits in the same way, and the turnover window
  says so to whoever enters the next one (that code is shared, and has been there since the water row).
- **A bill that is issued automatically with a climb**, a small one or by the other choice, says it: `climb_told` in its log and a warning on its page.
- A bill that a person makes is as before.

The words of the reason named water; electricity has its own: "too much electricity may have been counted".

## 3. Known limits

- As in WATER-CLIMB-WARN-2810, part 3: while the counter is still up nobody can know. A bill that is issued before the counter falls has no warning.
- A climb of a meter that the formula subtracts holds the bill as well, by its size. If it is false the bill is too small, and the reason still says that too much may have been counted: that is said
  of the meter. The dialog adds that this meter is subtracted.
- A request to save the settings with an empty `auto` is accepted: it raises the version of the settings and writes a line in the audit log although nothing changed. No amount depends on it; for 2.82.

## 4. Tests

`tests/test_elec_climb_hold_2810.py` (the automatic run: 10 Wh above a tenth, exactly a tenth, both also of a meter that is subtracted, a tariff by the hours of the day, no climb, the other choice, no late issue and no second bill, what an upgrade finds, who may choose
and what the audit log keeps, water and electricity apart), `tests/unit-bill-same-days-2800.spec.ts` (the sentences) and `tests/elec-climb-warn-2810.spec.ts` (the setting, the list,
the page of the bill and the dialog in three sizes, Hebrew and English). The turnover: `tests/test_turnover_jump_hold_2800.py`, an electricity bill.

## 5. What ran

On the runner, 24-25.12. All but the first line on the merged tree 9d6908e953 (this row with pilot/TRIAL-2810 up to 430c5401bb); what came after it changes this document only.

- Red before: `test_elec_climb_hold_2810.py` on the code without this row (ca8bf71dc9) - 12 failed, 4 passed. The bill was issued where a draft is expected, or the setting did not exist.
- The row, water, the late bill, the silent meter, the bills of 2.81, notifications and wire: 1382 passed, 1 failed - see below.
- Wide (bills, energy, water, meters, turnover, resident bills, wire, pay, backup, configuration), six parts: 3781 passed, 3 skipped.
- `ruff` on the changed files and `gen_wire_types.py --check`: clean. `tsc` of the code and of the tests, `eslint` on the changed files: clean.
- Unit specs (the sentences, the dictionaries): 124 passed. The new screens of electricity and water: 48 passed. The screens near them: 252 passed.
- Pictures and layout guards: 201 passed, 183 skipped (specs that run in one project only, or only when a folder for pictures is given).

The one failure: `test_bill_correction_paid_2810.py::test_the_usual_bill_stays_on_one_page[electricity]`, `pdf_timeout` after 20 s, while many other jobs ran. This row changes neither the PDF nor that test.
The file alone, five times: 35 passed each time. The render, eight rounds in turn with the base 430c5401bb, at a load of 14 to 29 on 16 cores:

| | wall, mean / longest | processor, mean / longest |
|---|---|---|
| electricity, this tree | 1.78 / 2.20 s | 1.79 / 2.17 s |
| electricity, base | 1.84 / 2.18 s | 1.79 / 2.16 s |
| water, this tree | 1.73 / 2.21 s | 1.67 / 1.88 s |
| water, base | 1.58 / 1.79 s | 1.59 / 1.81 s |

So a render is about a ninth of the limit at its longest, and this row does not make it slower. The 20 s did not come back; a stall of the busy runner is the likely cause, not a proven one. The limit was not changed.

NOT_RUN: these tests on pilot/ELEC-CLIMB-WARN-2810 by itself (they ran on the merged tree), the full gate, a real site or meter.

### Beside the other rows of 2.81

Merged with pilot/TRIAL-2810 on pilot/ELEC-CLIMB-WARN-MERGED-2810 (c44bd8b163, then up to 430c5401bb). Ten files met, and in each both sides stay: `waitsText` has the medium as its second argument
and all its callers pass it; `auto_failed` stands in `WAITS_HE`, from which `WATER_WAITS_HE` takes it; the Literal of `waits_for` has the values of both. The wire types were generated again.

## 6. For the owner

Nothing to decide: approved on 24.12.

## 7. Release notes

- **עברית:** חשבון חשמל אוטומטי שבו מונה עלה בבת אחת וגם ירד, והעלייה היא יותר מעשירית מהחשבון, נשאר טיוטה לבדיקה, כמו במים. בהגדרות החשמל, ליד התעריפים, אפשר לבחור לשלוח אותו כרגיל.
- **English:** An automatic electricity bill in which a meter rose at once and also fell, by more than a tenth of the bill, stays a draft to check, as with water. The electricity settings,
  beside the tariffs, can choose to send it as usual.
