# TENANTS-DEMO-2730 - Tenant Relations in demo mode

## State and next step

| | |
|---|---|
| Branch | `pilot/TENANTS-DEMO-2730`, from `origin/release/2720-all` (`bc0652bb2`) |
| Status | **Built.** Red first (10 of 10 new tests failed with the implementation set aside), then green. Every number in "Tests" is from a real run; anything not run says NOT_RUN |
| Migration | **None.** Only data on the separate demo file; the demo file is built from the existing migrations |
| Next step | 1. the train merges this branch; 2. the registry line at the end goes into `management/*.json` (this row does not edit them); 3. a human look at the demo screens (see NOT_RUN) |

## What changed

Demo mode (`services/demo_mode.py`, CR-READY96) builds a separate database file and deletes it when the demo stops, expires or the process
restarts. Tenant Relations now has data in it, and nothing in it can reach a person.

* `services/tenants/demo_seed.py` (new): `seed(conn, dataset, now)`, called from `demo_mode._seed`. It turns the module on (`tenants.enabled`,
  on the demo file only) and creates, through the module's own writers (`structure.add_unit`, `store.create_card`, `payments.create_charge` /
  `payments.mark`), so every row is one the product would have made:
  * three buildings (the demo site's main building plus two added ones, one named in English) with floors and units; one vacant unit per
    building; the unit kind follows the dataset (apartments, offices, shops);
  * 15 residents (committee chair and treasurer, owners, tenants), names marked as examples, half Hebrew and half English (`lang` of the card);
  * 5 inquiries in the four states (new, open, answered, closed), to the committee and to the management, in both languages, with replies;
  * 3 sent messages (one urgent) that reached the in-app inbox only, a third of them read;
  * 3 payment requests (monthly and one-off) with paid, "I paid" reported and unpaid rows; no payment link.
  Scenario `new_installation`: the module is on and empty. Nothing is random: a demo is the same every time.
* **The test range.** There was no test range in the code (the tests use an invented `050-000-0xxx` block that is not reserved). Defined in
  `services/tenants/model.py`: `TEST_PHONE_PREFIX = "1202555"`, i.e. +1 202 555 0100 to 0199, the North American block reserved for fiction
  and never assigned to a subscriber, with `is_test_phone(digits)`. The seed uses only this block (`demo_seed._phone`).
* **No real number in a demo.** `store.demo_phone_guard` (called by `create_card` and by `update_card` when the number changes) refuses
  any other number while the database handle is in demo mode: 422, field `phone`, code `demo_range`. The file import reads numbers through
  the same guard, so a preview marks such a row `phone_invalid` instead of failing at apply. Outside a demo nothing changes.
* **No outgoing message.** `wa.send_message` and `wa.send_code` (the single choke point of every WhatsApp message and every pairing code)
  end `not_sent / channel_unavailable` at once while the handle is in demo mode, before any sender, real or a test's fake, is reached.
  The reason is the closed vocabulary's existing one, so no screen, wire type or text changed. The residents' links and pairing codes
  therefore also go nowhere.
* **Reset with the demo.** The tenant rows live only in the demo file. The real database never gets a row (checked by a test that starts and
  stops a demo). The file is deleted by `demo_mode._leave` (best effort on Windows, where an open reader can hold it) and certainly by the
  next start (`clear_on_boot`). The messaging key the phone hashes use is created inside the demo folder and goes with it.
* Hebrew and English: seed texts in both languages; the module's own screens already carry both.

Files: `services/tenants/demo_seed.py` (new), `services/tenants/model.py`, `store.py`, `wa.py`, `importer.py`, `services/demo_mode.py`,
`tests/test_tenants_demo_2730.py` (new), `tests/test_demo_rooms_2631.py` (two floor queries scoped to the main building). Not touched: `privacy.py`, `gate_*.py`, the payments files (`payments.py` is only called), the
committee UI files.

## Tests

| What | Result |
|---|---|
| Red: `tests/test_tenants_demo_2730.py` against the tree without the implementation (single file, PC) | 10 failed, 0 passed |
| Green: the same file with the implementation (single file, PC) | 10 passed (the import-guard test was added after this run; it is in the second combined run) |
| `tests/test_demo_rooms_2631.py` alone after the fix (single file, PC) | 6 passed |
| Combined run, second (demo file, import, wa, wa_budget, messages, link, readiness_96), one `run_heavy.sh` run | 255 passed, 1 skipped |

### Combined run

* First combined run (13 files, `run_heavy.sh`): the wait in the queue plus the run exceeded the 50-minute `timeout`; it was cut after about 40%
  (about 175 tests, all dots except the 4 below). Its failures were all in `tests/test_demo_rooms_2631.py` (5 of its 6 tests):
  that file assumes every floor of the demo tree is a camera floor (it compares all floors with the home-platform links, and groups
  rooms by floor name). The two extra buildings added floors, and two of their names equalled the office dataset's floors. Fixed by
  unique floor names in the seed and by scoping the two floor queries of that old test to the main building (the camera floors).
  Re-run of that file alone: 6 passed.
* Second combined run (`run_heavy.sh`, after the fix): `test_tenants_demo_2730.py`, `test_tenants_import_2690.py`, `test_tenants_wa_2690.py`,
  `test_tenants_wa_budget_2690.py`, `test_tenants_messages_2690.py`, `test_tenants_link_2690.py`, `test_readiness_96.py`:
  **256 tests: 255 passed, 1 skipped (a pre-existing skip), 0 failed.**
* The files after the cut of the first run and not in the second (`test_tenants_core`, `residents`, `structure`, `payments`, `inquiries`)
  were not completed in any single run after the final change: NOT_RUN in their final form (core and residents were inside the first 40% and
  passed there, before the floor-name fix, which does not touch them).

## NOT_RUN

* The test server was not used (a full gate runs there). The runner watch was not read for a result (no file for this row appeared when looked at).
* No Playwright, no screenshot, no pixel baseline: no UI file was changed. A human look at the module's screens inside a started demo
  (`POST /demo/start`) is still to do.
* `tsc` / eslint / unit: no frontend change.
* The rest of the backend suite.

## Open questions (recommendation first)

1. A demo that is "walked through" shows the residents' app link and pairing codes as undelivered. Recommended: leave as is (nothing
   leaves a demo). Alternative: a banner text on the link screen saying "demo - nothing is sent".
2. The demo blocks only numbers the module reads or writes. Recommended: also add `tenants.messages.send` to the demo's blocked
   permissions if the owner wants the send button disabled instead of ending "not sent". Not done: the in-app inbox send is harmless and
   useful in a walk-through.

## Registry lines for `management/*.json`

* `tasks.json` row `TENANTS-DEMO-2730`: status DONE-pending-train, evidence: this note, commit of the branch, tests above.
* `test_catalog.json`: `AT-TENANTS-DEMO-2730-1` -> `smplwise_vms/backend/tests/test_tenants_demo_2730.py`.
