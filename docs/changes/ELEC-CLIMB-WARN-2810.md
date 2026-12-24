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

## 4. Tests

`tests/test_elec_climb_hold_2810.py` (the automatic run: 10 Wh above a tenth, exactly a tenth, both also of a meter that is subtracted, a tariff by the hours of the day, no climb, the other choice, no late issue and no second bill, what an upgrade finds, who may choose
and what the audit log keeps, water and electricity apart), `tests/unit-bill-same-days-2800.spec.ts` (the sentences) and `tests/elec-climb-warn-2810.spec.ts` (the setting, the list,
the page of the bill and the dialog in three sizes, Hebrew and English). The turnover: `tests/test_turnover_jump_hold_2800.py`, an electricity bill.

## 5. What ran

@RAN@

### Beside the other rows of 2.81

A dry merge with pilot/TRIAL-2810 (1e7e7ac5c1): ten files meet, and in each both sides stay. `waitsText` has the medium as its second argument, so its two callers and the unit specs of the other side
need it too, and the case `auto_failed` is kept; in `energy_notify` `auto_failed` belongs in `WAITS_HE`, from which `WATER_WAITS_HE` takes it; the Literal of `waits_for` has both new values; the demo
control has the values of both; then run `gen_wire_types.py`.

## 6. For the owner

Nothing to decide: approved on 24.12.

## 7. Release notes

- **עברית:** חשבון חשמל אוטומטי שבו מונה עלה בבת אחת וגם ירד, והעלייה היא יותר מעשירית מהחשבון, נשאר טיוטה לבדיקה, כמו במים. בהגדרות החשמל, ליד התעריפים, אפשר לבחור לשלוח אותו כרגיל.
- **English:** An automatic electricity bill in which a meter rose at once and also fell, by more than a tenth of the bill, stays a draft to check, as with water. The electricity settings,
  beside the tariffs, can choose to send it as usual.
