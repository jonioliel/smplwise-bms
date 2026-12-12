# HA-TOKEN-ROTATION-2631 - store the refresh token the sign-in service returns on a refresh

Row HA-TOKEN-ROTATION-2631 (2.63.x). Branch `pilot/HA-TOKEN-ROTATION-2631`, cut from `origin/release/2630-all` (0c348b87f).
Source: the HA 2027.1 early scan (`private/planning/HA_2701_EARLY_SCAN_HE.md`, table row 2).

## 1. Why

From HA 2027.1 (home-assistant/core#195110, merged 2026-11-29, not in 2026.12.x) the answer to
`POST /auth/token` with `grant_type=refresh_token` carries `refresh_token`, and the docstring says clients must store it. Today it
is the same token; it prepares refresh-token rotation (no date announced). home-assistant-js-websocket (#817) and HA's phone apps
already store it.

Arx's remote channel kept the old token: `tokensFrom(data, refreshToken)` put the argument first, the refresh passed the token it
had just used, and the HA seed (`hassTokens`, for the WisKey frame) was only re-written when it still held the same token. Once HA
rotates, the second refresh of a remote sign-in (about 30 minutes in) would present a spent token and the sign-in would end.

## 2. What changed (frontend only)

| file | change |
|---|---|
| `frontend/src/arx/auth.ts` `tokensFrom` | a non-empty `refresh_token` in the answer always wins; the token just used is kept only when the answer has none (HA up to 2026.12). |
| `auth.ts` `saveTokens` | unchanged storage and key (`arx.auth.v1`, localStorage or sessionStorage in `browser_session` mode): the refresh and the access token are still written together in ONE `setItem`, so no reader sees a half-updated pair. Now returns whether the write succeeded (see 4). |
| `auth.ts` refresh (`refreshOutcome` → `runRefresh`) | single-flight in the page (as before) and across the browser's tabs through a Web Lock (`arx.auth.refresh`); inside the lock the stored entry is read again, so a tab that waited uses the token another tab just stored - still fresh: without spending a token at all. A refusal (`invalid_grant`) waits up to 1 s for a newer token of the same sign-in (a tab without the lock, the WisKey frame) and tries once more before ending the sign-in. |
| `auth.ts` storage watcher (`watchPeers`) | a `storage` event from another tab for our entry adopts it when it is the same user's and not older; a `hassTokens` write by HA's own page (the WisKey frame) that replaced OUR token under OUR client id with a different token is adopted too (the frame refreshed this sign-in and the service rotated it). Another user's sign-in, an older entry, or HA's own login (another client id) are never adopted. |
| `auth.ts` second factor | a refresh that meets the Arx second factor still keeps the new tokens in memory only (security review 2.2.0 I3, unchanged). When the step is answered, the token that refresh replaced is NOT revoked as if it were an older sign-in (it is the same sign-in, rotated; revoking a predecessor could end the successor at a service that tracks token families). |
| `auth.ts` server unreachable after a rotation | the token request succeeded (new token) but the session exchange could not reach the server: the new token is held in memory (never written before the server confirmed it, same rule as before) and the 30 s retry refreshes with it instead of the spent one. |
| `auth.ts` `logout` | revokes the newest token of this sign-in (another tab may have rotated it) and the one this tab held when they differ. |
| `frontend/src/arx/hass-tokens.ts` | `seedHassTokens(t, onlyIfOurs, previous)`: the entry is "ours" when it holds the new token, or the replaced one under our client id. New `rotatedSeed(event, token, clientId)` recognises the frame's rotation. The seed keeps HA's exact `AuthData` shape. |
| `frontend/src/arx/arx-login.ts`, `src/i18n/lang/en/i18n/msg/misc.ts` | one new sign-out reason `unsaved` (Hebrew and English), see 4. |

No token is ever logged: the one new console line (`Arx: this browser could not save the sign-in; it lasts while this page is
open`) carries none; the unit spec fails on any console line with a token value.

Behaviour per HA version:

| HA | refresh answer | Arx |
|---|---|---|
| up to 2026.12 | no `refresh_token` | keeps the stored token (as before) |
| 2027.1 | the same `refresh_token` | stores it (no visible change) |
| rotation (future) | a new `refresh_token`; the old one is spent | stores it in place of the old one, seeds the WisKey entry, every tab moves to it |

## 3. Concurrency

- Two requests in one page (the timer and a 401, or two 401s): one refresh, everyone gets its outcome (unchanged mechanism, now tested with rotation).
- Two tabs: the Web Lock serialises them; the second finds the first one's entry and uses it. Without Web Locks (no secure context;
  the remote channel is HTTPS, so only an old browser) both may present the same token: the refused one adopts the winner's token
  from the storage event and stays signed in.
- The WisKey frame (HA's own page, same origin) refreshes our token by itself when its in-memory access token runs out. If the
  service rotates, the frame stores the new token in `hassTokens`; Arx adopts it (and a refusal that raced the frame waits for it).
- A lock not granted within 20 s (a tab stuck mid-refresh) is not waited for; the refresh then runs without it and the refusal path covers a race.

## 4. A write that fails

`setItem` can throw (full storage, blocked storage, some private modes). Before: silently ignored, the session lasted while the page
was open. Now: the session still goes on (memory holds the tokens, the next refresh presents the live token), the console says so
once, the write is tried again before the next refresh and when the page is hidden, and the tab notes it (`arx.unsaved` in
sessionStorage, removed by the next successful write). If the sign-in later ends with a refusal while the note is set (after a
reload the stored entry may hold a spent token), the sign-in page says why: "הדפדפן לא הצליח לשמור את הכניסה (ייתכן שהאחסון שלו מלא
או חסום). יש להיכנס שוב." / "This browser could not save the sign-in (its storage may be full or blocked). Sign in again." instead
of a plain "expired".

## 5. Backend

Checked: no backend code refreshes HA tokens. `grep grant_type|auth/token|refresh_token` over `smplwise_vms/`, `custom_components/`,
`services/`, `mobile/` finds Arx's own app refresh tokens (`services/app_refresh.py`, which already rotates with reuse detection),
Google Drive / calendar OAuth (not HA), the read-only listing of HA's refresh tokens (`services/access_tokens.py`, websocket
`auth/refresh_tokens`), and the test fake `tests/fake_ha_core.py`. Nothing to change there; no backend test touched.

## 6. Tests (PC, 2026-12-11; Node 24.21.0, Chromium of Playwright 1.63)

New `frontend/tests/unit-ha-token-rotation-2631.spec.ts` (12 tests): `auth.ts` bundled as it is, a fake `/auth/token` in three
modes (legacy / 2027.1 same token / strict rotation where each refresh token is accepted once), a mocked session exchange.

| test | proves |
|---|---|
| legacy, same | no `refresh_token` or the same one: the stored token is unchanged, the seed renewed, the next refresh presents the same token |
| rotate: stored and used next time | the new token replaces the old one in the same write as the access token, the seed follows (exact AuthData keys), the next refresh presents it |
| rotate: HA's own login | a `hassTokens` entry of another sign-in (another client id) is never overwritten |
| rotate: one page, three callers | one token request, all renewed |
| rotate: two tabs, Web Lock (secure origin) | one token request in total; both tabs then present the newest token |
| rotate: two tabs, no Web Lock | one tab is refused, adopts the winner's token, stays signed in |
| rotate: WisKey frame refreshes | Arx adopts the frame's rotated token from `hassTokens` |
| rotate: Arx races the frame | Arx's refused refresh waits, adopts the frame's token, stays signed in |
| rotate: second factor | the rotated token stays out of storage until the step is answered (I3); answering revokes nothing |
| rotate: server unreachable after rotation | nothing unconfirmed stored; the retry presents the new token, not the spent one |
| rotate: storage write fails | session kept, one console line without a token, the write retried on pagehide; after a reload the refusal is named `unsaved` |

Commands and results (the counts are of this branch's final commit):
- `npx playwright test -c playwright.unit.config.ts tests/unit-ha-token-rotation-2631.spec.ts` - 12 passed.
- The race tests repeated: `... --grep "tabs|frame|concurrent" --repeat-each=5` - 25 passed.
- Regression: `tests/unit-arx-resilience-2540.spec.ts tests/unit-arx-pending-tokens.spec.ts tests/unit-fe-safety-fix-2520-signout.spec.ts tests/unit-fe-safety-fix-2520.spec.ts` - 19 passed, 4 skipped (the `SW_SHOTS_DIR` pictures, as before the change).
- Final combined run on the committed tree: the new spec, the four specs above, `unit-no-ha-branding-2443`, `unit-i18n-core`,
  `unit-i18n-en-ratchet-2490`, `unit-i18n-lang-packs-2443` - 60 passed, 4 skipped (the same `SW_SHOTS_DIR` pictures).
- Static (frontend/): `tsc --noEmit -p tsconfig.json` 0, `-p tsconfig.tests.json` 0, `-p tsconfig.scripts.json` 0;
  `eslint src --pass-on-unpruned-suppressions` 0; `node scripts/unused-exports.mjs --enforce` OK (no export outside the baseline,
  46 / 52 as before).
- `py -3.12 scripts/project_status.py` PASS (917 tasks, 1031 requirements); the generated views written with `--write`, then
  converted back to LF (the script writes CRLF on Windows).
- Bundle budget (`gate:budget`, needs a build): NOT_RUN on the PC; the gate builds it.

NOT_RUN:
- A real HA 2027.1 (not released; the beta is expected around 2026-12-30) and any real rotation (not scheduled by HA). The fake
  models rotation strictly (a spent token is refused at once); HA may add a grace period, which only makes it easier.
- `evidence-arx-remote.spec.ts` / `evidence-arx-sessions.spec.ts` (the remote sign-in evidence against the fake HA core) and the
  release gate: runner only, not used for this row.
- No lab, no device, no HA login.

## 7. Known limits

- **The WisKey frame after Arx rotates.** HA's frontend reads `hassTokens` once when the frame loads and keeps its tokens in memory.
  When Arx refreshes first (the usual order: Arx at 5 minutes before the end, the frame only when its token has run out) and the
  service rotates, the frame later presents the spent token and shows HA's own login inside the frame. Arx cannot fix this from
  outside; a frame opened again reads the new token. Only with real rotation; nothing changes on 2027.1.
- **Reload while the second factor is pending, with rotation.** The rotated token waits in memory only (I3), so a reload at that
  moment presents the stored, spent token: the user signs in again fully instead of only typing the code. Today (no rotation): as before.
- **Reload in the 30 s after "server unreachable" right after a rotation:** the same (the unconfirmed token is in memory only).
- **`browser_session` mode:** each tab keeps its own entry (sessionStorage); a duplicated tab shares the token and follows the
  other through the `hassTokens` seed. Separate sign-ins in separate tabs stay separate (as before).

## 8. Draft CHANGELOG line (for the release owner; not in `smplwise_vms/CHANGELOG.md`)

```
- כניסה מרחוק: מערכת הבית תחזיר מגרסה 2027.1 אסימון רענון בכל חידוש כניסה, ובהמשך אסימון חדש בכל פעם. Arx שומר עכשיו את האסימון שחוזר (במקום הישן, באותו אחסון), כל הלשוניות הפתוחות עוברות אליו, ומסך WisKey נשאר מחובר - כך שכניסה מרחוק לא תסתיים אחרי כחצי שעה כשהסבב יתחיל. אם הדפדפן לא מצליח לשמור את הכניסה, היא ממשיכה כל עוד הדף פתוח, ודף הכניסה אומר מה קרה. - Remote sign-in: from 2027.1 the home system returns a refresh token on every renewal, and later a new one each time. Arx now stores the returned token (in place of the old one, in the same storage), every open tab moves to it and the WisKey screen stays signed in - so a remote sign-in will not end after about half an hour once rotation starts. If the browser cannot save the sign-in, it goes on while the page is open and the sign-in page says what happened.
```

## Rollback

Revert the branch's commit. No migration, no stored-data format change (the entry keeps its shape; `arx.unsaved` is a removable
sessionStorage note), nothing on the server.
