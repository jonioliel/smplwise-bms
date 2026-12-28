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

## 3. Tests

`tests/sign-out-wait-2850.spec.ts` (built client under `/arx/`, every answer mocked): both presses from the press to the sign-in page, both
without an answer, the refusal, and a new sign-in after an unconfirmed sign-out. `tests/unit-fe-safety-fix-2520.spec.ts` reads the source for
the order push, token, session; it looks for the session request under its new name.

Results on the workstation: `lazy-tags-check` OK. NOT_RUN so far: the browser specs above, type check, `bundle-budget --enforce`,
`evidence-arx-sessions` with the fixture backend.

## 4. Not in this row

If the server cannot be reached at all when the page is loaded again, the browser shows its own page or the app's offline page, not the
sign-in page.
