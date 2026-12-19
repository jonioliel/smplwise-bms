# COOKIE-HOST-PREFIX-2740 - moving the product's cookies from `__Secure-` to `__Host-` (design only)

| | |
|---|---|
| Row | `COOKIE-HOST-PREFIX-2740` (version 2.74 candidate) |
| Kind | Design document. **No code, test, setting or migration changes in this row.** |
| Base | `pilot/PUBLIC-ORIGIN-SPLIT-2730` at `9df7e5103` (the follow-up named in its "Not done here" list) |
| Status | Proposal for the owner. Section 8 holds the recommendation and the question. |
| Evidence | Code reading only. Nothing was run, no site, tunnel, browser or device was contacted. |
| Implementation | Option C, part 1 (the public pages' cookies) and the shared name list of R1: `COOKIE-HOST-PREFIX-PUBLIC-2740` (`docs/changes/COOKIE-HOST-PREFIX-PUBLIC-2740.md`). One deviation from section 6.3, recorded there: the legacy cookie is expired when it is moved, not left in place for a release. |

## 1. Why this document exists

The Arx session cookies and the residents' gate cookie carry the `__Secure-` prefix, not `__Host-`, because their `Path` is not `/`.
The difference matters in one scenario: **cookie tossing**. `__Secure-` only requires the `Secure` flag; a script or a server on a
*sibling hostname* of the same site may still set a cookie of that name with `Domain=<parent>`. The browser then sends both the
legitimate cookie and the planted one, and the server reads whichever it sees first. `__Host-` forbids `Domain`, forbids any `Path`
other than `/`, and requires `Secure`, so a sibling hostname can neither set nor overwrite such a cookie. The public-origin row
(2730) therefore tells installers to place the public pages in another zone rather than a sibling hostname. This design asks whether
the product should remove that dependency.

## 2. Inventory of the product's cookies

All cookies are host-only (no `Domain` attribute is ever set), `HttpOnly`, and `SameSite=Strict`. Over plain http (development, or a
non-add-on run) the name loses its prefix and the `Secure` flag; the add-on always serves its remote channel over https behind the
tunnel, so production always uses the prefixed names.

| # | Cookie (name) | Surface | Path today | Domain | SameSite | Lifetime | Set / read in |
|---|---|---|---|---|---|---|---|
| 1 | `__Secure-arx_session` (`arx_session` over plain http) | Arx remote channel (operators in a browser and the operator app's WebView) | `<remote_path>/`, default `/arx/` | none | Strict | per session: HA-token exchange = token lifetime; local identity = policy (default rolling 30 days, admins at most 7); app-redeemed = short (admin 1 h) | set: `routers/remote.py` (HA exchange), `routers/local_identity.py` and `services/local_identity.py` (`cookie_header`, `queue_cookie`: sign-in and rotation), `routers/app_refresh.py` (redeem, 303); cleared: `routers/remote.py`; read: `services/ha_user_auth.py` (`cookie_name`, `session_id_of`), `remote_channel.py` (`SESSION_COOKIES`) |
| 2 | `__Secure-arx_pending` (`arx_pending`) | Arx remote channel, second step of a local sign-in | `<remote_path>/api/v1/auth/local/sign-in` | none | Strict | minutes (cleared when the step ends) | set and cleared: `routers/local_identity.py`; read: `routers/local_identity.py`, `routers/local_passkeys.py`; name: `services/local_identity.py` |
| 3 | `__Secure-arx_res` | Residents' gate (the public listener, web page of a resident) | `/<gate prefix>/api/session` | none | Strict | the browser credential's lifetime | set and cleared: `services/tenants/gate_app.py` (`_cookie`); read: the same file |
| 4 | `__Secure-arx_vp` | Vendor portal (the public listener) | `/<tickets prefix>/api/portal` | none | Strict | 30 minutes (`Max-Age=1800`) | set and cleared: `services/tickets/public_portal.py`; name, strict parsing and the Set-Cookie allow-list: `services/tickets/public_http.py` (`PORTAL_COOKIE`, `PORTAL_COOKIE_SETTERS`) |

Notes:

- **The operator app (Android) and the residents' app do not hold their own cookie jar of record.** The operator app's WebView receives
  cookie 1 from the server's redeem redirect (the value prefix `a.` marks a session born from the app; `l.` marks a local identity
  session; no prefix marks an HA-token session). All three kinds share the one cookie name. The residents' app is a native client: it
  sends its credential in a header and holds no cookie (cookie 3 is for the resident's web page only).
- **The Arx interface behind the home system's own ingress sets no cookie** of its own; the home system authenticates it.
- **No product page sets a cookie from script.** The frontend contains no `document.cookie` use; every cookie above is a server
  `Set-Cookie` and `HttpOnly`.
- **The partner API, the tickets pages and the documents/evidence links set no cookie**, and the partner API refuses a request that
  carries a session cookie (so it must keep recognizing every session cookie name, old and new).
- **Outbound only:** the server holds a token cookie it receives from a camera-recorder service and replays it in a `Cookie` header to
  that service. That is the product acting as a client, not a cookie the browser holds; it is out of scope.
- **Not ours but present on the same hostnames:** the tunnel provider's own cookies (bot-management and challenge cookies) and the
  home system's own cookies (its ingress cookie under its ingress path). They live in other name spaces; the only interaction is
  size and the `Path=/` consideration in section 3.
- The Android shell's "forget this site" code ends every cookie it finds at every ancestor path including `/`, with the `Secure` flag
  for https, and discovers names from the cookie store, so it already covers a `__Host-` name (its own comment names `__Host-`).

## 3. What changes with `__Host-` and `Path=/`

The target names would be `__Host-arx_session`, `__Host-arx_pending`, `__Host-arx_res`, `__Host-arx_vp`, each with `Secure; HttpOnly;
SameSite=Strict; Path=/` and no `Domain`. Over plain http the unprefixed names stay (a `__Host-` cookie cannot exist without `Secure`).

### 3.1 What the change buys

- A sibling hostname can no longer plant or shadow any product cookie (the cookie-tossing case). Hostname placement of the public pages
  stops being a security choice for cookies; "a sibling hostname is enough" becomes true.
- The browser enforces the properties (`Secure`, host-only, root path) instead of the product relying on the server only.
- `Path` was never a security boundary against script on the same origin: a same-origin script can call any path of its own origin and
  the browser attaches the cookie for that path. Path scoping only limited *where the cookie is sent*, not who may cause it to be sent.
  So giving it up costs defense-in-depth against **leakage**, not isolation.

### 3.2 Collisions between surfaces that share a hostname

- **Names are distinct** per cookie, so two surfaces on one hostname do not overwrite each other. This stays true after the change;
  the four new names must remain unique and must never be reused by another feature.
- **Before:** the path kept each cookie out of other surfaces' requests. **After:** a `Path=/` cookie is sent with *every* request to the
  hostname. Consequences by hostname:
  - *Home hostname* (the home system, `/arx` for Arx, the app-links file): cookies 1 and 2 would be sent to the home system's own web
    server and to any other add-on or service published on that hostname, and appear in their request logs. They are `HttpOnly`, so page
    script cannot read them, but **a server that receives the header could replay the session**. Today only requests under `/arx/`
    carry it. This is the largest behavioural change and the main reason the choice is not free.
  - *Public hostname* (the dedicated hostname of 2730): cookies 3 and 4 would be sent to the tickets pages, the partner API and the
    other gate routes. The public listener is the only server on that hostname and already drops everything but the one expected
    cookie (`public_http` parses exactly one `__Secure-arx_vp` pair on its session routes and never forwards the header elsewhere), so
    the new exposure is small; the gate's routes would need the same strict parsing (a `Cookie` header with extra names must not be
    an error and the header must never be logged).
  - *One shared hostname* (the layout 2730 warns against, still allowed with the orange warning): all four cookies end up on every
    request of all surfaces. This layout becomes strictly worse for leakage and is another reason to keep the dedicated hostname.
- **Cache and tunnel behaviour:** a cookie on every path can change what the tunnel provider and any cache treat as cacheable for
  static assets of the home hostname. Static Arx assets under `/arx/` are already requested with the cookie today; assets elsewhere on
  the hostname are not product-controlled. The documented cache rule for public document links (`DOCLINKS_CLOUDFLARE_CACHE_RULE.md`)
  must be rechecked: a rule that bypasses the cache "when a cookie is present" would start bypassing for every request.
- **Size:** each request carries up to four product cookies; their values are short random strings, so the size is small. Servers behind
  the tunnel keep a header limit; this is not a concern at these sizes.

### 3.3 The home system's ingress

- The Arx UI shown inside the home system through its own ingress is **not** the cookie's surface; it is authenticated by the home
  system and sets no Arx cookie. No change there.
- The remote channel (port 8099) is reached through the home hostname's `/arx` route. With `Path=/` the browser also attaches the
  cookie to requests for the home system's own pages on that hostname. The home system ignores unknown cookies, so nothing breaks, but
  see the leakage point above. A deployment that publishes *other* services on the same hostname must either accept this or keep
  `__Secure-` with `Path=<remote_path>/` (section 5, option B).
- `remote_path` is configurable (a single safe segment). Under `Path=/` it no longer scopes the cookie, but it still scopes the
  server's own routing; nothing about `remote_path` handling changes.
- Anything that derives a cookie path from `remote_path` (the redeem redirect's cookie, the pending-step path, the forget-site code in
  the operator app) must be revisited together, because a half-moved path leaves a cookie that is set but never sent.

### 3.4 The separate hostname for the public pages

- `__Host-` makes the dedicated hostname's cookies independent of whether it is a sibling hostname or another zone. The 2730 guidance
  "another zone is best, a sibling hostname is enough" would become "any dedicated hostname", and the first sentence of the
  cookie-tossing caveat in the 2730 note would be closed.
- Cookie tossing on the home hostname is also closed by the same change; this is a benefit for the operator surface, which is the more
  valuable target.
- It does **not** replace the dedicated hostname: the dedicated hostname still isolates *script* (origin isolation), which no cookie
  prefix provides. The prefix only closes the *cookie planting* route.

## 4. Behaviour of related checks that must change together

These are the places where forgetting one name silently weakens a rule. Any implementation row must list and test each of them:

1. **The CSRF rule of the remote channel** applies when a request carries the session cookie (`SESSION_COOKIES`). If the new name were
   missing from that list, a request with only the new cookie would be treated as cookie-less and **skip the cross-site check**.
   Highest-risk item; needs a test that fails when the new name is absent.
2. **The partner API's refusal of session cookies** and the public listener's cookie handling (names recognised, Set-Cookie
   allow-list `PORTAL_COOKIE_SETTERS` keyed on the cookie name).
3. **Session-id lookup** (`session_id_of`), the pending-step reads (two routers), the gate's cookie read, and the portal's strict parse.
4. **Logout / clear paths** (`remote.py` clear, the pending-step clear, the gate's sign-out, the portal's logout).
5. **The remote-access checklist script and the fixtures/contract files** that assert the cookie name, flags and `Path` (the
   checklist asserts `path=/arx/`; the app-session fixtures match on the name by pattern). They are expected to change by design.
6. **The operator app's forget-site code** (already name-agnostic and Secure-aware) and its unit tests (they use `__Secure-` names as
   examples; they stay valid).
7. **User guides and the tunnel guide**, which describe the cookie flags.

## 5. Options

- **A. Move all four cookies to `__Host-` with `Path=/`**, with a dual-read transition (section 6).
- **B. Keep `__Secure-` and `Path` as today.** Keep the guidance "dedicated hostname in another zone". No code change.
- **C. Split by surface.** Move only the cookies on the **dedicated public hostname** (3 and 4) to `__Host-`, where `Path=/` costs almost
  nothing (the public listener is the only server there), and leave the operator cookies (1 and 2) with `__Secure-` and
  `Path=<remote_path>/` because the home hostname is shared with the home system and possibly other services. Add a later row for 1
  and 2 once a decision about shared hostnames exists.
- **D. Move 1 and 2 to a `__Host-` cookie with `Path=/` only when the installer declares that the home hostname serves nothing but the
  Arx remote channel and the home system** (a setting). More code paths and a new setting; not recommended now.

## 6. Moving existing sessions without signing everyone out

Principle: **the session identifier is independent of the cookie's name.** The server looks the session up by value; renaming the
cookie never needs a new session, only a way for the browser to learn the new name.

1. **Release N (dual read, new write).**
   - Reading: look for the new name first, then the legacy `__Secure-` name, then (outside the add-on, plain http) the unprefixed name.
     Choose **by name, not by order of appearance**: a browser holding both cookies sends the legacy one first (longer path), so
     "first cookie wins" would be wrong. If both are present and name different sessions, the new name wins and the legacy one is
     ended in the answer.
   - Writing: every newly created session and every rotation sets only the new name. When a request authenticated by the **legacy**
     name arrives, the answer also (a) sets the new cookie with the *same* value and the session's *remaining* lifetime (no extension of
     the session's absolute limit, no new session) and (b) expires the legacy cookie at its old path. The browser migrates on its next
     request; nobody signs in again. For local sessions the existing rotation hook (`queue_cookie`) is the natural place; for
     HA-token sessions the exchange route; for app-redeemed sessions only the redeem route (their sessions are short).
   - Clearing (logout, session end, "forget site"): expire **both** names, each at its own path (`/` for the new, `<remote_path>/` for
     the legacy).
   - The pending (second-step) cookie lasts minutes: write the new name only, read both; no migration logic is needed.
   - The residents' gate and the vendor portal: same shape (read both, write new, expire legacy at its old path). The portal's 30
     minutes and the residents' browser credential are the sessions to carry over; the portal may simply be allowed to lapse.
2. **Release N+1 or later (cleanup).** Remove the legacy read after the longest legacy session has certainly ended. The longest is
   the default local-identity policy, **30 days**, so the legacy read stays for at least one release cycle and no less than 30 days
   after N reaches the last installation. A health or log counter ("sessions still on the legacy name", memory only, no identifiers)
   would let the owner see when it reaches zero; a counter is optional and would be its own small piece of work.
3. **Rollback.** If N is rolled back to N-1 after browsers received the new cookie, N-1 does not know the new name: those browsers
   look signed out and sign in again (the legacy cookie was already expired). Mitigation: in N, keep the legacy cookie **in place**
   for one release when migrating (set the new one, do not yet expire the old one), and expire it in N+1. The cost is two cookies for
   a while; the benefit is a rollback that signs nobody out. Recommended.
4. **The operator app's WebView** needs nothing special: it keeps the cookie store, receives the new cookie from an ordinary response
   and the forget-site code already clears by discovered name. An app older than N still works because the server accepts both names.

## 7. Risks

| # | Risk | Likelihood / impact | Mitigation |
|---|---|---|---|
| R1 | A name is missed in the CSRF recognition list or the partner API's refusal, so a request carrying only the new cookie skips a check | Medium / **High** | One shared constant for all session-cookie names, used by every check; a test that enumerates the names and fails when a check ignores one; a review of every consumer in section 4 |
| R2 | `Path=/` sends the operator session to other services published on the home hostname | Depends on the installation / Medium | Option C or B for the operator cookies; guide text warning; the installer declares "nothing else on the home hostname" before option A is used for them |
| R3 | A half-migrated path: cookie set at `/` but cleared at the old path (or the reverse), leaving zombie cookies that survive logout | Medium / High (a session that does not end) | Logout clears both names at both paths; a test per surface that asserts the exact `Set-Cookie` list on logout; the operator app's forget-site code already covers `/` |
| R4 | Both cookies present with different values; server picks the legacy one | Medium (during the window) / Medium | Select by name, new wins; test with both orders of the `Cookie` header |
| R5 | Rollback signs everyone out | Low / Low-Medium | Keep the legacy cookie in release N (section 6.3) |
| R6 | Tunnel or cache rules keyed on "a cookie is present" change behaviour for static assets and public document links | Low-Medium / Low-Medium | Recheck the documented rules before release; installer note |
| R7 | The browser refuses a `__Host-` cookie if any required attribute is wrong (for instance a `Domain`, a path other than `/`, a missing `Secure`, or being set over http) and the failure is silent (no cookie, user sees "signed out") | Medium / Medium | The 2730-style flag checks in the remote checklist script updated for the new attribute set; a unit test over the exact `Set-Cookie` string; never emit the prefixed name without all three attributes (over plain http emit the unprefixed name) |
| R8 | The gate's routes read the `Cookie` header on a surface that previously never saw it, widening what the public listener parses | Low / Medium | The gate keeps its own strict parse (one pair, shape-checked) and the header is never logged or forwarded; the vendor portal's existing rule is the template |
| R9 | Tests, fixtures and contract files assert the old names and path | Certain / Low | Expected churn; regenerate fixtures through the same scripts, list them in the change note |
| R10 | Multiple installations on one hostname with different `remote_path` values would now share the `Path=/` cookie name and overwrite each other | Low / Medium | Not supported today for one browser anyway; state it in the guide, or include the path in the name only if that layout is ever needed |
| R11 | An implementation that is correct for the add-on forgets the non-add-on and plain-http names (development, lab) | Medium / Low | The plain names stay unchanged and keep their tests |

Residual risk that this change **does not** address: script injection on a shared origin (origin isolation is the dedicated hostname's
job), cookie theft on the user's device, and a malicious server on a hostname that the user's browser already trusts for the same cookie
(an attacker who controls the home hostname itself).

## 8. Recommendation and question for the owner

**Recommendation: option C, in this order.**

1. **2.74:** move the cookies of the dedicated public hostname (the residents' gate and the vendor portal) to `__Host-` with `Path=/`,
   with the dual-read transition of section 6 and the legacy cookie left in place for one release. This closes cookie tossing on the
   surface that residents and vendors use, makes "a sibling hostname for the public pages" safe, and costs almost nothing in
   leakage because that hostname serves only the public listener.
2. **Operator cookies (Arx session, pending step): keep `__Secure-` and `Path=<remote_path>/` for now.** Their hostname usually also
   carries the home system, and `Path=/` would then send the operator session to it. Revisit as its own row when the owner confirms
   which services share his home hostname, or move them under option A if the owner prefers one uniform rule.
3. **In every case:** introduce one shared list of session-cookie names for all checks (risk R1) as the first step, even before any
   name changes.

**Question for the owner (recommendation first):**

1. Which cookies should move to `__Host-` in 2.74?
   - **a. Only the public-pages cookies (residents' gate, vendor portal); keep the operator cookies as they are.** (recommended)
   - b. All four, including the Arx session. This closes cookie tossing everywhere but sends the operator session to every service
     on the home hostname.
   - c. None; keep the dedicated hostname in another zone as the only protection.

   Additional fact needed only if the answer is b: whether any service other than the home system and Arx is published on the home
   hostname.
