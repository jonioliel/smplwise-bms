# WEBRTC-REACH-2590 - WebRTC from outside the site: the diagnosis, the player's fallback to MSE, and a TURN design note

Branch `pilot/WEBRTC-REACH-2590`, cut from `origin/release/2580-train` (5f38a480f). Target 2.59.

## The field case (a site reached through a Cloudflare tunnel, 08.12)

Live video over WebRTC never connected for a viewer outside the site; MSE worked. The signalling goes through Arx's relay
(`/media/live/{camera}/ws`: go2rtc's `webrtc/offer`, `webrtc/answer`, `webrtc/candidate`), but the media of a WebRTC session flows
directly between the browser and go2rtc. go2rtc 1.10 offered host candidates on its WebRTC port 8555 (the site LAN, a VPN address in
100.64.0.0/10, IPv6 ULAs) and one server-reflexive candidate on a port the router chose at random. None of these is reachable from
outside, so ICE stayed "checking" for 15 s. The cause: port 8555 is not forwarded, and go2rtc has no `webrtc.candidates` entry.

The player made it worse on the remote channel (`/arx/`): a WebRTC step of the remote plan waited its full 30 s first-frame cap before
the plan's MSE step, and every new player waited again. On the ordinary interface an `auto` player already moved to MSE after 5 s and
remembered the miss for the tab (owner decision 2026-10-05).

## 1. The diagnosis in the product: "WebRTC מחוץ לאתר"

Settings › וידאו ומדיה › the "שירות וידאו" card has a new section below the service picker (`components/sw-webrtc-reach.ts`), for
administrators only. `GET /api/v1/system/video-services/webrtc-reach[?fresh=true]` needs `system.configure`. Like the rest of
`/system/video-services`, it is blocked on the remote channel (`remote_channel.BLOCKED_ON_REMOTE`, by prefix).

`services/webrtc_reach.py` uses two read-only sources:

- **go2rtc's configuration.** `GET /api/config` through the existing adapter (`Go2rtc.fetch_capped`, 256 KiB cap, 4 s timeout, cached
  30 s, `fresh` re-reads). Only the `webrtc:` section is parsed: `listen`, `candidates` and `ice_servers` URLs. A small indentation
  reader handles go2rtc's documented shapes, with no YAML dependency. The rest of the text holds stream sources with credentials. It
  is dropped unread and is never stored or logged. Possible states: `read`, `no_file` (404/405/501), `forbidden` (401/403),
  `unreachable`, `not_configured`. Nothing is ever written to go2rtc, and no stream is created or touched.
- **What go2rtc actually advertised.** `services/live_diag.LiveDiag` already watches go2rtc's frames on every live socket. It now
  hands each `webrtc/answer` SDP and each `webrtc/candidate` frame to `webrtc_reach.SessionWatch`. That keeps the candidate classes
  only, and files them once per session when the session's audit details are read. The last 20 WebRTC sessions are kept in memory.
  The players' ICE timeouts are counted per channel for 24 h (see 2.).

**Candidate classes** (`classify`):

| Class | Meaning |
|---|---|
| `private` | RFC 1918, link-local, loopback, IPv6 ULA or link-local |
| `cgnat_vpn` | 100.64.0.0/10: carrier NAT or a VPN such as Tailscale |
| `mdns` | a `.local` name |
| `relay` | a TURN relay candidate |
| `public_fixed` | a public address on the WebRTC listen port. Reachable from outside when that port is forwarded |
| `public_random` | a public address on another port, mapped by the router. Generally not reachable from outside |

The ranges are explicit. Python's `is_private` would also hide the RFC 5737 / RFC 3849 documentation ranges, which the tests use as
stand-ins for public addresses. A configured `candidates` entry is classified the same way: `stun:8555`, `host:port` or a bare host
on the listen port.

**Verdicts and steps** (`verdict`). The screen words each code in Hebrew (`api/webrtc-reach.ts`):

| Verdict | When | Steps |
|---|---|---|
| `outside_relay` | a TURN URL is in go2rtc's `ice_servers`, or a relay candidate was offered | - |
| `outside_ok` | a public candidate on the listen port (configured or seen) | `check_forward` |
| `outside_failing` | as `outside_ok`, but players fell back to MSE in the last 24 h because ICE never connected (either channel: a viewer outside may use the ordinary interface over a tunnel) | `check_forward`, `turn_relay` |
| `inside_only` | the configuration was read or sessions were seen, and nothing reachable from outside is offered (the field case) | `forward_port`, `add_candidate`, `turn_relay` |
| `unknown` | no configuration could be read and no WebRTC session has been seen since Arx started | `open_live_once` |

**Privacy.** The answer carries classes, counts, the listen port and times. It never carries an address, not even to administrators
(the test checks the body for the synthetic addresses, the TURN host and the config password). Nothing in this path logs.

## 2. The player: a short ICE bound everywhere, fall back to MSE, remember it, audit why

All of this is in the shared player (`components/sw-live-player.ts`), so it applies to the single camera view, camera cards,
incidents and events, recordings' live tiles, and also the wall's tiles. The pure decisions are in `api/video-policy.ts`:

- `webrtcConnectBound(mode, laddered, later, localMs)` gives the ICE connect bound.
  - An `auto` player outside a remote plan keeps the 5 s LAN bound (unchanged).
  - An `auto` WebRTC step of a remote plan gets `WEBRTC_CONNECT_REMOTE_MS` = 8 s when an MSE step follows it, instead of the 30 s
    first-frame cap. 8 s is longer than the LAN bound because of mobile links.
  - An explicit `webrtc` / `mse` choice gets no bound and never falls back (owner 2026-11-04, unchanged).
  - A plan with no MSE step after it (`remote.mse_fallback` off) has nothing to fall back to and keeps its cap.
- When the bound is missed, the remote plan jumps to its next MSE step (`nextMseIndex`). ICE failure is a fact of the network, not
  of the profile, so it does not wait again on another WebRTC step. The miss is remembered for the tab (`noteWebrtcUnreachable`).
  This is the same memory the ordinary interface already uses: per tab, 10 minutes (owner 2026-10-05).
- `planMseFirst`: while the tab remembers the miss, an `auto` remote plan starts on its MSE step. This is decided once per reconnect,
  so a miss noted half-way through does not reorder the steps under `step`. The "undecodable" message logic still reads the plan's
  own first step (`steps(false)`).
- **Audit.** Every MSE socket that replaces WebRTC says why: `transport_fallback=ice_timeout` the first time after this player's
  miss, and `ice_remembered` while the tab memory is in force (`transportFallbackReason`). `liveWsUrl` and `relayWsUrl` (a standalone
  camera's socket) carry it. `routers/media.py` accepts a closed set on both live sockets (`TRANSPORT_FALLBACK_PATTERN`; anything
  else is refused by validation). It records `transport_fallback: {from: webrtc, to: mse, reason, channel}` on the session's
  `video.live.start` / `.stop` audit rows, with no address. `ice_timeout` also counts towards the reach check.

### Coordination with CAMWALL-SCALE-2590

That branch edits the same three places in `sw-live-player.ts`: `steps()`, the `connectCap` line in `watchFirstFrame`, and
`reconnect()`. It adds the same rule for wall and kiosk tiles only, through a `fastFallback` property, `WEBRTC_CONNECT_WALL_REMOTE_MS`
= 8 s, and `wallMseFirst`. This branch makes that rule the rule for every `auto` player of a remote plan.

Whichever branch merges second gets a textual conflict in those hunks. To resolve it, keep this branch's lines
(`webrtcConnectBound`, `planWebrtcDown`, `nextMseIndex`). The wall's `fastFallback` can stay as an accepted property that adds
nothing on top, or be OR-ed into the conditions. The wall's other change, the explicit-WebRTC wall fallback
(`media.wall_mse_fallback`), is independent of this branch. No file of the wall screens was touched here.

## 3. Optional TURN relay (`media.webrtc_ice_servers`): design note only

Not built here. It is more than a day with the settings UI, the secret, the player wiring, tests and the compare page, while the
runner is held by the 2.58 gate. The design:

- **Settings.**
  - `media.webrtc_ice_servers`: a list of at most 4 URLs, each `stun:` / `turns:` / `turn:` host[:port][?transport=udp|tcp].
    Validated in `settings_store`, admin only (`system.configure`).
  - `media.webrtc_turn_username`: plain text, at most 128 characters.
  - The TURN credential is a new `SecretSpec` `webrtc_turn_credential` in `services/secrets_store.py`. It is encrypted, write-only,
    and listed under Settings › חיבורים › סודות (TKSECRETS2), like the go2rtc password. It is never in a backup export.
- **Serving.** `GET /media/live/{camera}` (`live_info`, already gated by `video.live` on the camera) gains `ice_servers`
  (`RTCIceServer[]`, with the credential included only when a TURN URL is configured). The HA camera card's live info gains the
  same. No other API returns the credential, and no audit row or log carries it. With nothing configured, the field is absent and
  the player keeps `LIVE_ICE_SERVERS`. Recommended: time-limited TURN credentials (the coturn `use-auth-secret` REST scheme). Arx
  would store the shared secret and mint a `username = <expiry>:<user id>`, `credential = HMAC-SHA1` pair per `live_info` call
  (12 h). A leaked credential then expires by itself. A static username and password is the fallback for TURN services without that
  scheme.
- **Player.** `startWebrtc` uses `info.ice_servers ?? LIVE_ICE_SERVERS`. The reach check's `arx_turn` (already a parameter of
  `verdict`) becomes true when a TURN URL is set, so the verdict becomes `outside_relay`.
- **Only the browser needs the TURN server.** The browser gets a relay candidate on the TURN server. go2rtc reaches that candidate
  with an ordinary outbound UDP/TCP connection from inside the site, so no port forward and no go2rtc configuration change is
  needed. Arx never writes go2rtc's configuration.

## What to ask the network person (Hebrew, for the site's IT contact)

> **מה לבקש מאיש הרשת של האתר:** הווידאו החי במערכת עובר בשתי דרכים. הדרך המהירה (WebRTC) צריכה שהדפדפן של מי שצופה מבחוץ יוכל להגיע
> ישירות לשירות הווידאו באתר. כרגע זה לא אפשרי, ולכן מי שצופה מבחוץ מקבל את הדרך השנייה (MSE): היא עובדת, אבל עם השהיה קצת גדולה יותר.
> כדי ש־WebRTC יעבוד גם מבחוץ צריך אחד משני דברים:
> (א) **הפניית שער בנתב (Port forwarding):** להפנות את שער 8555 גם ב־TCP וגם ב־UDP מהכתובת הציבורית של האתר אל השרת שעליו המערכת
> רצה (אותו שרת של Home Assistant), ולוודא שהכתובת הציבורית קבועה או שיש לה שם DNS. אחרי ההפניה נוסיף בהגדרות שירות הווידאו את
> השורה `candidates: [stun:8555]`.
> (ב) **שרת ממסר (TURN):** אם אין אפשרות להפנות שער (למשל רשת סלולרית או CGNAT), אפשר לספק כתובת של שרת TURN עם שם משתמש וסיסמה.
> הווידאו יעבור דרכו בלי לפתוח שום שער באתר.
> בשני המקרים אין צורך לשנות את המנהרה (Cloudflare) הקיימת. היא ממשיכה לשרת את הממשק.

## Tests (real results)

Run on the PC, one file at a time, while the runner is held by the 2.58 gate:

| Run | Result |
|---|---|
| `smplwise_vms/backend/tests/test_webrtc_reach_2590.py` (new) | 42 passed. Covers the classifier with synthetic RFC 1918 / 6598 / 4193 / 5737 / 3849 addresses, SDP and candidate parsing, the config reader (including that a password in the config never reaches the result), configured candidates, the verdicts, `LiveDiag` filing classes once with no address, the observed window and per-channel timeouts, `transport_fallback_details`, and the API (admin only, 403 for a viewer, no address / host / secret in the body, config cache and `fresh`, blocked on remote, config states) |
| `tests/test_video_transport_2400.py` (existing, touches `LiveDiag`) | 49 passed |
| `tests/test_singletons_registered.py` (new module-level state is registered) | exit 0, all passed |
| `ruff check` on every changed or new backend file | clean |
| `frontend/tests/unit-webrtc-reach-2590.spec.ts` (new, Node only, `playwright.unit.config.ts`) | 11 passed |
| `scripts/api_inventory.py` | regenerated `contracts/API_INVENTORY.md` (+1 route) |

NOT_RUN, runner steps left:

- `tsc` / `npm run lint` / build of the frontend (not allowed on the PC).
- `frontend/tests/evidence-webrtc-reach-2590.spec.ts` (new). It also writes the desktop / phone, light / dark screenshots to
  `frontend/test-results/webrtc-reach-2590/` for the before/after compare page
  (`private/planning/webrtc_reach_compare_2026-11-28.html`, not made yet).
- The existing player specs that exercise the remote plan and the LAN chain: `evidence-webrtc-first*`, `unit-video-policy-*`,
  `unit-video-sub-fallback-2402`, `unit-fix-video*-2570`, `evidence-remote*`, `evidence-video-services-2431`.
- The backend shards that cover `routers/media.py` (`test_media.py`, `test_ha_camera_live.py`, `test_remote_access.py`,
  `test_local_auth_inventory.py`, `test_video_services_2431.py`).
- The i18n checks (32 new Hebrew texts, all with English in `i18n/lang/en/i18n/msg/api-video.ts`).
- Lab: a real go2rtc `GET /api/config` (1.9 / 1.10 add-on), and a real viewer outside the site to check the 8 s fallback and the
  audit row.
