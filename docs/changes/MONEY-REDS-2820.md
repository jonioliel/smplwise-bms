# MONEY-REDS-2820 - bill tests that failed on the merged tree of 2.82

No product code changes. Each expectation was changed only after the new behaviour was explained and compared with 2.81.0.

## The recorded statements of an automatic run (`bill_ledger_b_sql_golden.json`)

`test_automatic_generation_statements_labels_logs_and_outcomes_are_unchanged`, electricity and water. The whole difference was read, not only the first line:
116 lines were added (58 for each medium), and none was removed or changed.

- **78 lines** are three statements, 26 times, once for each notice that opens (SHIFT-ALERT-2820): `SAVEPOINT shift_alert`, the question whether there is a
  shift team, `RELEASE shift_alert`. There is no team in the scenario, so nothing else happens.
- **38 lines** are the default settings of 19 new kinds of notices of 2.82, for each medium. They are writes, to `notify_policies` only, made the first time the
  notices are used.

The bills at the end (state, number, quantity, total), the runs at the end, the counts of every pass (created, issued, failed, skipped), and the sections of
drafts and retention are the same as before. So what waited for a person in the recording still waits.

## The example of the reported payments (`resident-bills.example.json`)

`BillReport` has two fields since BILL-CORRECTED-LIST-2820, `paid_total` and `difference`; the example had neither. They stay required: only the office reads this
answer, the server always sends both, and the page is delivered with the server. The app of the residents does not read it. In the example both are null: the bill
corrects nothing.

## The bill of a meter that is taken off and said nothing (`test_unbilled_change_2820.py`)

Three tests issue the last bill of a customer who left: the main meter less the meter of a unit, which said nothing in the last four hours. The server now answers
409 `issue_needs_confirmation`, with one line: `subtracted_silent` (BILL-SUBTRACTED-SILENT-2820). It is right: 12.67 kWh of those hours were not taken off, so the
bill is too high by that. The tests now approve it with a reason, and assert that this is the only thing that is asked.

The same story in 2.81.0 (v2.81.0, both sizes of the main meter, 358.42 and 4.17 kWh): nothing waits, and the bill is issued with 200; only the message about the
unbilled hours is there. So these bills wait in 2.82 and did not in 2.81.0, and none that waited there is let go here.

A sum (1058.58 kWh) and half of a meter (175.04 kWh), run in 2.81.0 in the same way: nothing waits, and both are issued with 200. In 2.82 they ask nothing either,
and the tests now assert it.
