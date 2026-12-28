# SIGN-OUT-WAIT-2850 - what the user sees while a sign-out waits for the server

2.85 row. Branch `local/SIGN-OUT-WAIT-2850`, base `31eaa88525`. Not merged.

## 1. Before

After the press on "sign out" or "sign out everywhere" the page stayed as it was until the server answered: the menu open, the button
grey, and - because the server closes this browser's connections before it answers - a line that says there is no connection. No request
of the sign-out had a time limit, so a server that did not answer kept the user there.

## 2. Now

- **From the press** one cover says "signing out…" (`arx/signing-out.ts`, `role="status"`), in the top layer over the menu and any dialog.
  The page under it is inert: nothing is pressed twice, and its lines are neither seen nor read out. The cover stays until the page is
  loaded again as the sign-in page. It is in the entry chunk with `arx/auth.ts`: signing out never waits for a file.
- **The wait is bounded.** `SIGN_OUT_WAIT_MS` = 10 s from the press: the server gives the deletions of a "sign out everywhere" 8 s together
  (`HA_DELETE_TIMEOUT_S`) and then answers whatever came of them, so a server that works answers within it. Each request of this device's own
  sign-out gets 3 s at least (`SIGN_OUT_STEP_MS`), also when the time is up. A request without an answer is given up, so that an answer
  that comes later cannot take the cookie of a new sign-in with it.
- **The sign-in page says what is known.** Confirmed: the two sentences of before. This device's sign-out not confirmed: "…on this device.
  The server did not confirm the sign-out." No answer to "sign out everywhere": "…on this device. It is not known whether the other devices
  were signed out…".
- **An unconfirmed sign-out holds on this device.** The session cookie is out of the page's reach. A mark in the browser's storage makes the
  next start ask the server once more and show the sign-in page either way; a new sign-in clears it.
- **A refusal** of "sign out everywhere" (or a request that could not be sent) gives the page back with the reason, still signed in.
- While a sign-out runs, a 401 of another request no longer loads the page in the middle of it.

Every place that ends this page's own sign-in uses the same function now (`logoutAfterRevoke`): the user menu, the home screen's account
and Settings › Remote access.

## 3. Where the time goes

Measured on the workstation: the real backend, a fake platform, two signed-in browsers, a clock in the page and in the server.

| "sign out everywhere" | requests open in the page at the press | press to the server | server's own time |
|---|---|---|---|
| no browser (a script) | - | - | 0.07 s |
| base, first page load of a fresh server | 4 | 0.14 s | 0.10 s |
| base, second | 8 | 0.44 s | 0.10 s |
| this branch, first page load of a fresh server | 68 | 3.65 s | 0.10 s |

The server closes the connections and deletes the sign-ins at the platform together and at once. The time was spent in the browser: the
request waits behind the screens' files that the page fetches ahead in the background, on a connection that carries six requests at a time
(HTTP/1.1). An earlier run answered after 8.3 s; it was not measured in this detail, so its cause is not stated here. On a site the
platform's own deletions may add up to 8 s; NOT_RUN there. No change was made for this: neither the server nor the fetching ahead.

## 4. Tests

`tests/sign-out-wait-2850.spec.ts` (built client under `/arx/`, every answer mocked): both presses from the press to the sign-in page, both
without an answer, the refusal, and a new sign-in after an unconfirmed sign-out. `tests/unit-fe-safety-fix-2520.spec.ts` reads the source for
the order push, token, session; it looks for the session request under its new name.

`tests/evidence-arx-sessions.spec.ts` (live, the fixture backend) looks for "signing out…" after the press, gives the sign-in page 20 s (the
10 s of the wait and its load), and gives a page load from a fresh server 15 s.

Results on the workstation:

- `sign-out-wait-2850`: 18 of 18 (desktop, tablet, phone); on the base build 6 of 6 fail on desktop.
- `entry-budget-2830`: 15 of 15. Node unit specs of the sign-in, the sign-out and the English texts: 46 of 46.
- Build with type check, type check of the tests, `lazy-tags-check`: OK. `bundle-budget --enforce --dir dist`: within, 694,389 B gzip, 4,611 B left.
- `evidence-arx-sessions`: **not green yet**. Three runs on this branch, each stopped at another 5 s wait for a page to load from a server that
  had just started: the second browser's sign-in page (after this browser's sign-out had passed), the first sign-in page, and the
  settings screen (both before any sign-out by the user). These three waits are 15 s now (`PAGE_LOAD_MS`): a wait for a fresh server, not
  a change of what is required. The spec with the last two of them: NOT_RUN. A copy with 60 s waits passed on this branch, twice.
- Backend tests: NOT_RUN (no backend change). Pictures, the full gate: NOT_RUN.

## 5. Not in this row

If the server cannot be reached at all when the page is loaded again, the browser shows its own page or the app's offline page, not the
sign-in page.
