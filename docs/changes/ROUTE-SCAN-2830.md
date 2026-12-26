# ROUTE-SCAN-2830 - the scan of the page routes keeps every function that asks for a permission

Release 2.83. Tests alone; no change in the product.

`tests/test_page_routes_2770.py` reads the code behind every route and compares the permissions it asks for with those of the pages. For each permission it
kept the first function that names it. It now keeps all of them (`Asked.of`), and an exception of `INCIDENTAL` removes its own function alone.

- The walk has no memory of a half-read function, so two functions that call each other are read whole, whichever comes first.
- A failure names every function, with the first route that leads to it.
- `INCIDENTAL` got the line of the alarm panel in the view of an automation.
- `test_the_scan_sees_a_check_behind_another_one` shows both on functions made for it.

## Results
NOT_RUN.
