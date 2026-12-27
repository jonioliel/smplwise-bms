# ROUTE-SCAN-2830 - the scan of the page routes keeps every function that asks for a permission

Release 2.83. A change of the tests; in the product one line of the page catalogue.

`tests/test_page_routes_2770.py` reads the code behind every route and compares the permissions it asks for with those of the pages. For each permission it
kept the first function that names it. It now keeps all of them (`Asked.of`), and an exception of `INCIDENTAL` removes its own function alone.

- The walk has no memory of a half-read function, so two functions that call each other are read whole, whichever comes first.
- A failure names every function, with the first route that leads to it.
- `INCIDENTAL` got the line of the alarm panel in the view of an automation.
- `test_the_scan_sees_a_check_behind_another_one` shows both on functions made for it.

- `smplwise/page_catalogue.json`: the page of the viewing report no longer lists `video.live` among what it uses: it never asks for it.
- `INCIDENTAL` got two lines of that report, where `video.live` is the name of an action in the audit log.

## Results (27.12, workstation)
- `test_page_routes_2770.py`: 28 passed.
- `test_page_access_2770.py`, `test_page_access_review_2770.py`, `test_page_access_sweep_2770.py`, `test_viewing_auto_2670.py`, `test_viewing_report_2640.py`: 190 passed,
  3 skipped, 1 failed: `test_pdf_names_are_isolated_and_the_fallback_has_every_script` needs the `fpdf` package, which this workstation does not have.
- On a local trial merge of the 2.82 train (f3f1d15f65), `ALARM-AREA-RULES-2830` (d5900e4c89) and this branch, `test_page_routes_2770.py` met the routes that
  branch adds (`PUT /home/area-rule`, `PUT /access/page-access/settings`) and named two functions: `routers.rules._refuse` (`entity.state.read`) and
  `services.page_access_admin.document` (`alarm.view`). With a line for each in `INCIDENTAL` the file is green (28 tests). The two lines belong to the merge: on
  either branch alone they would be exceptions that nothing needs.
- On the same merge: `test_page_access_2770.py` 94 passed and 1 skipped, `test_page_access_review_2770.py` 10, `test_page_access_sweep_2770.py` 30; the unit specs of
  the page catalogue, page access and the viewing report 34 passed; `page-access-screen-2770`, `evidence-viewing-report-2640`, `evidence-viewing-auto-2670` and
  `evidence-rules-devices-2830` 115 passed on three sizes; types and build clean.
- The rest of the server suite, and `test_pdf_names_are_isolated_and_the_fallback_has_every_script`: NOT_RUN here, they run on the server.
