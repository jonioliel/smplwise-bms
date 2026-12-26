# METERS-ROUND-2820 - three groups of meter tests that were red in the round of 2.82

On the train of 2.82 (`7689dbf6c6`). No amount, no expected number and no behaviour changes.

| Test | Kind | Why, and what was done |
| --- | --- | --- |
| `test_meter_sum_settings_2800.py` (11), `test_meter_totals_2790.py` (2) | test | The store they pretend has no `waits_seen`, a field of `EnergyCursor` since METER-REPLAY-2820. It has it now, empty, as a meter with no old reports waiting. The expected numbers are as they were. |
| `test_meter_control_server_2780.py`, the name of a customer | test | The name was hidden (`לקוח 00134`), and the search found it in the id the test had built from the name. In the product an id is random (`db.new_id`). The id of the test does not say the name any more, and the search for the name in the whole answer is as strict as it was. |
| `test_wire_ratchet_2480.py` (3) | register | `GET /infra/water/events.csv` (EXPORTS-CUT-SILENT-2820) answers a file and was not in a `NO_JSON`. It and `consumption.csv` are listed in `wire/water.py`, as the files of the other routers are. The count of water goes down from 1 to 0, and the total from 892 to 891. |
