# SmplWise Arx add-on (pilot 0.1.0)

Map-centred video management for a Hikvision NVR, served inside Home Assistant through Ingress.
This build contains the catalogue (sites → buildings → floors), architectural plan import (PDF / PNG /
JPG with page selection, rotation and crop), camera placement with view cones, server-side roles and
scopes, and an audit log. Live video, playback and events arrive in the following builds.

## Installation

1. Settings → Apps → App store → ⋮ → **Repositories** → paste
   `https://github.com/jonioliel/smplwise-bms#addon` → **Add**. Keep the `#addon` suffix: it selects the branch that holds only
   the app. Without it the store downloads the whole development repository, which is far larger and can fail.
2. Install **SmplWise Arx**. The Supervisor builds the image locally (a few minutes on first install).
3. Open the add-on **Configuration** tab:
   The configuration screen shows each option under a readable name and description (add-on folder `translations/en.yaml`, Hebrew in `translations/he.yaml`); below, each option is listed by its key, and the name the screen shows is:
     - `bootstrap_admin_username` — First system administrator (Home Assistant username)
     - `nvr_host` — Recorder address (deprecated)
     - `nvr_http_port` — Recorder HTTP port (deprecated)
     - `nvr_rtsp_port` — Recorder RTSP port (deprecated)
     - `nvr_username` — Recorder user name (deprecated)
     - `go2rtc_url` — go2rtc address
     - `go2rtc_api_username` — go2rtc API user name
     - `wiskey_username` — WisKey stations RTSP user name
     - `remote_access` — Remote access through a tunnel
     - `remote_path` — Remote access path
     - `push_relay_url` — Phone push relay address
     - `unifiedpush_servers` — Push servers without Google
     - `fleet_report_url` — Health report receiver address
     - `cast_relay` — Send to screen (cast relay)
     - `tickets_public` — Public handler pages (service tickets and residents' page)
     - `notice_boards` — TV notice boards
     - `frigate_enabled` — Enable the Frigate recorder type
     - `db_write_gate` — Single database writer queue
     - `db_conn_pool` — Reuse database connections
     - `log_level` — Log level
     - `nvr_password` — Recorder password (deprecated, leave empty)
     - `go2rtc_api_password` — go2rtc API password (deprecated, leave empty)
     - `wiskey_password` — WisKey stations password (deprecated, leave empty)
     - `wiskey_background_token` — WisKey background token (deprecated, leave empty)
     - `openai_api_key` — OpenAI key (deprecated, leave empty)
     - `push_relay_key` — Push relay key (deprecated, leave empty)
   - `bootstrap_admin_username` — the Home Assistant **username** (not display name) that becomes the
     VMS system administrator. The grant happens once, on that user's first visit, and is written to
     the audit log. Leave everything else empty for now if you only want to try the maps.
   - `nvr_host`, `nvr_http_port`, `nvr_rtsp_port`, `nvr_username` — **deprecated (CR-022)**: the
     NVR is now chosen and connected inside Arx (הגדרות › חיבורים, or the setup wizard's NVR step: choose the
     NVR type - Hikvision, Provision-ISR, or "ללא NVR"; Frigate is listed as coming soon until the option `frigate_enabled` is on - then address, ports,
     user and password, test, save, restart). On the first start after the upgrade, values already present here
     are imported once into Arx and then ignored; the options themselves are never changed, so a downgrade keeps
     working. The keys stay for at least two releases. The NVR password is no longer an add-on option (it is entered in Arx and stored encrypted; the option was removed so Home Assistant does not flag it as an insecure secret). Prefer a dedicated non-admin NVR account; the connection
     test only reads, and the add-on never changes NVR settings without an explicit, separate approval.
   - `go2rtc_url` — the external go2rtc API, e.g. `http://<ha-host>:1984` (the AlexxIT add-on). The
     product creates only streams named `smplwise_*` there and never touches other streams. Optional
     `go2rtc_api_username` if the go2rtc API is protected; its password is entered in Arx (see "Secrets" below).
     Since 2.43.x Arx also lists the go2rtc add-ons installed next to it (Settings › Video and media › Video service: state,
     version, whether each answers) and an administrator can choose one there. That choice TAKES PRECEDENCE over `go2rtc_url`
     (at once for live view and playback, for the periodic stream sync after a restart of Arx); "back to the add-on option"
     drops it. Listing the add-ons is read-only and needs the add-on's `manager` role, which it already has.
   - `wiskey_username` — the user name of the RTSP account of the WisKey door stations (its password: see "Secrets" below), assumed the same on
     every station; the WisKey tab shows each station camera's still through go2rtc with it. A station with
     a different account gets its own in הגדרות › חיבורים › "מצלמות עמדות WisKey" (system administrator only;
     the stored account is never shown again, and each set/clear is audited without the password).
     go2rtc versions before 1.9.14 write a stream's source URL, including this account, to the go2rtc log each time
     SMPLWISE registers a station stream (after an add-on start, a go2rtc restart or a credential change). Use go2rtc
     1.9.14 or newer.
   - `remote_access` (default `false`) and `remote_path` (default `/arx`) — SmplWise Arx remote access (CR-008):
     `https://<your HA hostname>/arx` opens the product with its own sign-in page (your Home Assistant username and
     password) through a Cloudflare tunnel path route. Off by default; while off, `/arx` answers 404 even if a tunnel
     route exists. See "Remote access (SmplWise Arx)" below and `docs/operations/ARX_CLOUDFLARE_GUIDE_HE.md`.
   - `push_relay_url` (optional, CR-027) — the SmplWise push relay that delivers notifications to the SmplWise Arx phone
     app (`services/push-relay/README.md`). Its key (this installation's credential at the relay) is entered in Arx (see
     "Secrets" below). Without both, the "אפליקציה" channel in הגדרות › התראות plans nothing (`channel_unavailable`).
   - `unifiedpush_servers` (optional, ANDROID-PUSH-2550) — push servers for Android phones **without Google services**
     (UnifiedPush, e.g. a self-hosted ntfy). Host names separated by commas, optionally with a port (`ntfy.example.com`,
     `push.example.org:8443`); no addresses, no `https://`. Empty by default = UnifiedPush off. See "Phone app push without
     Google" below.
   - `fleet_report_url` (optional, CR-FLEET215) — the SmplWise fleet receiver for the daily health report (versions, subsystem
     states and counters only: no names, addresses, images, events or door actions). Empty by default = nothing is ever sent.
     Even when set, nothing is sent until an Arx system administrator also switches the report on in Settings; the exact
     content of every report sent is shown there. See `docs/changes/CR-FLEET215.md`.
   - `frigate_enabled` (default `false`, CR-029) — makes the **Frigate** recorder type selectable in the recorder type list
     (otherwise it shows "coming soon"; a recorder that already has the Frigate type is served either way). Off by default;
     takes effect after an add-on restart. Frigate write classes stay OFF per recorder until an administrator switches them on.
   - `cast_relay` (default `false`, CR-028) — "שדר למסך": the cast relay from which a Google Cast TV fetches one camera's
     video (HLS) on the local network, with a short-lived token per cast and nothing else (no recorder address, no
     credential, no go2rtc URL). Off by default; to use it, turn the option on, map a host port to **18092/tcp** in the
     add-on's **Network** section (unmapped by default), restart the add-on, then in הגדרות › מולטימדיה enter the relay
     address `http://<the HA host's LAN IP>:<the host port>`, press "בדוק", switch casting on and allow each screen. Needs
     bridge **0.7.0** (one platform restart). Only `smplwise_*` streams are ever relayed. See
     `docs/changes/CR-028-CAST-TO-SCREENS.md` section 12.
   - `notice_boards` (default `false`, CR-NOTICE106) — the TV notice boards' listener on container port **18094/tcp**: a TV
     browser opens its board's link (`/b/<slug>#t=...`) with no sign-in; it serves only the TV page, its files and the read-only
     board feed. Off by default; to use it, turn the option on, map a host port in the add-on's Network settings, restart, and
     enter that address in הגדרות › לוח הודעות › "כתובת הלוחות לטלוויזיות".
   - `tickets_public` (default `false`, CR-038) — the public listener on container port **18093/tcp**, for two pages: the
     service requests' handler page (outside contacts and vendors update a request through a personal link, without an
     account) and the residents' page of Tenant Relations (residents join with their phone number and use their building's
     page). The listener is reached only through the Cloudflare tunnel - never map that port on the host. Off by default; to
     use it, turn the option on, restart the add-on, route the tunnel's public hostname to the container port, then in
     הגדרות › the module › כללי enter the public address in "דף המטפלים" and press "בדיקת כתובת". Sending to an outside
     contact stays unavailable until all of this is in place. The residents' page also needs Tenant Relations and its own
     switch "דף הדיירים" in the Tenant Relations settings; with the option off it stays closed. See
     `docs/changes/CR-038-TICKETS-MODULE.md` sections 10 and 14.
   - `nvr_password`, `go2rtc_api_password`, `wiskey_password`, `wiskey_background_token`, `openai_api_key`, `push_relay_key` —
     **deprecated, leave empty (2.6.3 and 2.6.4; removal postponed one more version)**: the former secret options stay declared for these versions so an upgrade keeps
     their old values until Arx has moved them into its encrypted store (הגדרות › חיבורים › סודות; the NVR password lives in the
     NVR connection screen) at the first start; Arx then empties them itself. If a value remains, the system report says "old
     secret still in add-on options": remove it here. They are removed in the next version.
   - `log_level` (default `info`; `debug`, `info`, `warning`, `error`) — the add-on log verbosity; `debug` adds request-level
     detail and never prints secrets.
   - `db_write_gate` (default `true`) — database writes wait in one queue, in arrival order, instead of retrying on
     their own (the fix for the "database is locked" storm of test round 10). Leave it on; turn it off only when
     support asks, to compare. `/health` → `db.write_lock` shows `write_gate`, the queue (`gate`) and the waits.
   - `db_conn_pool` (default `true`) — database connections are reused between requests instead of opened for each
     one (each new connection first reads the whole database structure). Leave it on; turn it off only when support
     asks. `/health` → `db.write_lock` → `conn_pool` shows how many connections were opened and reused.
   - WisKey (the `hikvision_intercom` integration) is reached through the add-on's own Home Assistant user (the
     Long-Lived Access Token in `ha_token`). WisKey authorizes that user by its own areas: viewing the WisKey tab
     needs the `overview`, `users` and `events` areas at `view`; **editing people from SMPLWISE (the person editor,
     permission `access.people.manage`) requires the `users` area at `manage`** (or an HA administrator), otherwise
     WisKey refuses every save as `unauthorized` and nothing is changed. This is a requirement stated from WisKey's
     source; it has not yet been verified against the lab installation. The WisKey tab's editor context shows
     whether WisKey lists the people commands for the add-on's user. Reading a card from a station's reader (card
     capture, `cards/*`) is in the same WisKey `users` area at `manage`.
   - The WisKey background token (optional; entered in Arx, see "Secrets" below) — the long-lived access token of a **dedicated, non-administrator
     Home Assistant user that the owner creates** for WisKey's background (read) channel, after the release that carries it (see
     `docs/integrations/wiskey/B0_STATUS_HE.md`). That user is meant to hold the WisKey `overview` area at `view`, an
     explicit and narrow station scope, and `none` everywhere else. While the token is not set the background channel
     shares the add-on's own identity, and the diagnostics card in הגדרות › מתגי מסכי כניסה ("WisKey רואה את Arx כ־") says so. The token is used only by the background
     channel, on Home Assistant core (it is not valid on the Supervisor proxy), and is never logged or shown. The
     door, call, announcement, people and card-reader writes keep using the add-on's own user (`ha_token`).
   - **Secrets (not add-on options, TKSECRETS2).** Home Assistant flags add-on options of type `password` ("Insecure secrets
     detected in app configuration"), so the secrets are entered in Arx instead: **הגדרות › חיבורים › סודות** (system
     administrator only; not reachable on the remote channel). Six of them: the go2rtc API password, the WisKey stations'
     camera password, the WisKey background token, the OpenAI API key, the push relay key and the home-system users
     administrator token (below). Each is stored encrypted
     (AES-256-GCM with the installation's own key, the same as the NVR password; the key file is not in an Arx backup - but
     a Home Assistant add-on backup contains BOTH the key file and the database, so anyone who can open an HA backup can read the
     secrets) and is write-only:
     the screen shows only whether it is set, since when and by whom; "replace" and "clear" are audited without the value;
     "test connection" exists for the go2rtc password (the go2rtc API) and the WisKey password (one station camera through
     go2rtc) and answers only an outcome. The WisKey test uses a throwaway `smplwise_wiskey_probe_*` stream that is deleted right
     after and never touches the live station stream; go2rtc older than 1.9.14 writes a stream's whole source URL into its own log when it
     is created, so on those versions the candidate password reaches go2rtc's log once per test (update go2rtc, or avoid testing a
     candidate on a shared go2rtc). The go2rtc / WisKey values reach the background stream sync at the next add-on
     start (the screen says "restart required"); the OpenAI and push relay keys apply at once. **Upgrade:** on the first
     start of this version, a value still present in the old add-on options (`go2rtc_api_password`, `wiskey_password`,
     `wiskey_background_token`, `openai_api_key`, `push_relay_key`) is copied once into the encrypted store and the log names
     the secret (never the value); after that the old option is never read again, even if it lingers. What the Supervisor does
     with a stale removed option is not verified yet (`docs/operations/ADDON_OPTION_REMOVAL_NOTE.md`).
   - **Home-system users administrator token (optional, USR1).** הגדרות › משתמשים והרשאות › משתמשי מערכת הבית creates ordinary
     (never administrator) home-system users and deactivates / activates / deletes only the users Arx itself created. It uses
     the add-on's own identity while that identity may manage users (the screen's "בדיקת הרשאה" says so); only when the check
     reports that it is not authorised, create a long-lived access token in a home-system **administrator** account's profile
     and save it in הגדרות › חיבורים › סודות as "אסימון מנהל לניהול משתמשי מערכת הבית" (stored encrypted, write-only, read
     on each request, used on Home Assistant core directly, never logged or shown; no restart needed). It is not an add-on
     option. The one-time live check is still pending (`docs/operations/USR1_LIVE_CHECK_HE.md`,
     `docs/changes/CR-USR1-HA-USERS-FROM-ARX.md`).
4. Start the add-on and open it from the sidebar (**SmplWise Arx**). With NVR details set, the cameras
   appear by themselves within a minute (discovery at start-up and every 10 minutes); הגדרות → מצלמות
   → "סנכרון מה־NVR" refreshes immediately. If the list stays empty, check the add-on log and
   `/api/v1/health` (`discovery.cameras_last_error`).
5. Open הגדרות → **אשף התקנה** and work down the six steps until it says "מוכן לעבודה" (next section).

## Setup wizard (T071)

הגדרות → אשף התקנה (`#/system/wizard`, system administrators: `system.configure` at installation scope) checks the
installation in six steps and says, for each one that is not done, what is wrong, what to do next and where:

| Step | Done when | Evidence shown |
|---|---|---|
| 1. התקנת ה-Add-on | the database answers (the step's own check runs SQLite `quick_check`), `/data` is writable with at least 512 MB free | version, free space, system administrators, identity source, installation time zone |
| 2. חיבור ל-NVR | `deviceInfo` answers, the channel list is not empty, the clock drift is at most 30 s and the NVR's UTC offset matches the installation time zone now | model, firmware, channels (online / offline), channels with a main and a sub track, video profiles, clock drift, offset vs expected |
| 3. Home Assistant והגשר | the add-on's HA connection is live, the SMPLWISE Bridge is paired and loaded (no HA restart pending), HA's clock within 30 s | HA version, entities, bridge state and version, pending restart, HA clock drift and time zone, NVR-HA clock gap |
| 4. go2rtc | `/api` and `/api/streams` answer and, once cameras exist, `smplwise_` streams are present | version, our streams (active now), expected streams and the missing ones, the number of other products' streams (never their names) |
| 5. קומה ותוכנית | at least one floor has a published plan | sites / buildings / floors, floors with a published plan, floors without one |
| 6. מצלמה על המפה | at least one camera is placed on a plan | cameras (enabled), placed, with a known stream profile, unplaced ones |

- Status: **הושלם** (done), **לביצוע** (todo: configuration work remains, or a device step was not checked yet),
  **נכשל** (failed: a check found a problem) and **ממתין לשלב קודם** (skipped: the camera step waits for the NVR or
  the floor step). A step that is not done shows the problem, "מה עושים" (the concrete next action) and a link to the
  settings screen that fixes it; warnings (a clock a few seconds off, channels offline, streams missing, floors
  without a plan) do not stop a step from passing.
- Clock thresholds: a device clock within 2 s of the add-on's is fine, up to 30 s is a warning, beyond that the step
  fails. The NVR's UTC offset is compared with the installation time zone (הגדרות → כללי → וידאו ומדיה, "אזור זמן של האתר וה־NVR") at this moment: a wrong
  daylight-saving rule on the NVR fails the NVR step, because recording searches are made in the NVR's wall clock and
  would be an hour off. HA's clock is read from its API's `Date` header (one-second resolution).
- Reading the wizard (`GET /api/v1/setup/state`) never contacts a device: device steps show the last on-demand check
  for 10 minutes, otherwise what the add-on's own jobs know (camera discovery, the stream sync, the HA connection),
  labelled "לפי עבודות הרקע". Opening the screen checks each such step once; "בדוק שוב" on a step (or "בדוק הכול")
  runs `POST /api/v1/setup/check/{step}` - read-only calls to the NVR, go2rtc and Home Assistant, at most once per
  user and step every 5 seconds (429 otherwise, and the screen says how long to wait). Every check is audited as
  `setup.check` with its outcome. Nothing in the wizard writes to the NVR, go2rtc or Home Assistant; the fixes it
  links to are the existing screens, with their own permissions and confirmations.
- While steps remain, a system administrator sees "השלם את ההתקנה · n מתוך 6 שלבים הושלמו" above every screen, with a
  link to the wizard; × hides it until the browser session ends.
- Without a backend (the design preview) the wizard shows fixture data.

## Getting started and support (2.53, DOCS-ONBOARDING-2530)

- **Getting-started list** (`#/system/onboarding`, `system.configure` at installation scope): an ordered list of what to set up first -
  the setup wizard's required steps as one row, then the installation-readiness checks a new installation goes through (clock, floors,
  people, notifications, backup, remote access, modules, the optional hand-over), then the support page. Each row shows the state the
  wizard / the readiness report measure now and links to the screen where it is done; nothing is ticked by hand and nothing is written.
- **Fresh installations only:** the setting `onboarding.enabled` defaults to `false` (an existing installation never shows the list after
  an update). The first start of a new installation (its database created by that start) stores `true` once. While it is on, a
  system administrator's default landing of a browser tab moves on to the list once (a deep link is never replaced) and a row "Welcome"
  under the tabs (a pill in the phone's personal menu) leads to it, standing in for the wizard's "complete the installation" row.
- **Two switches:** Settings › General › Support › "Getting-started list" turns it on or off for the installation (saved at once, audited;
  never carried by a backup or changed by a restore); "Hide the list" (or the row's ✕) is the user's own (`/me/prefs`
  `onboarding.dismissed`) and "Show again" brings it back.
- **Settings › General › Support** now holds the versions to quote (server, interface build, bridge, home system), the redacted log
  export (the same card as Health and jobs, T033) and the steps for reporting a problem. The placeholder "support bundle" card (a
  disabled "later" button and two switches that did nothing) is gone: the redacted log export is that bundle.
- Guide: `docs/user-guide/he/71-getting-started-support_HE.md` (English: `docs/user-guide/en/71-getting-started-support_EN.md`).

## NVR-less mode (Home Assistant only)

The add-on also runs without a Hikvision NVR, for an installation that uses it for electricity and device control only.

- **How to install for electricity only.** Choose "ללא NVR" in the setup wizard's NVR step (or הגדרות › חיבורים) and
  restart; an installation that never named an NVR also starts without one, but the wizard's NVR step stays "todo"
  until that explicit choice. The add-on then runs in the `ha_only` installation mode; the log says so in one INFO line at
  start-up. `go2rtc_url` is optional (only WisKey station video uses it). Home Assistant is connected automatically
  through the Supervisor, as always.
- **What works.** The map (sites, floors, plans, 3D, HA entity anchors), חשמל והתקנים (device control), WisKey,
  settings, users and roles, backup and restore - unchanged.
- **What is hidden.** For every user, regardless of role: the live overview and cameras, events, the historical map,
  recordings and synchronized playback, cases, rules, search and exports, and camera health. A direct link to one of
  them shows a "מצב ללא NVR" panel that points at הגדרות › חיבורים. The server refuses the NVR routes itself with
  409 `nvr_not_configured` (hidden is not unprotected; every route keeps its permission check). The Lovelace card falls
  back to the map for its NVR views. The storage page shows the add-on's own disk only; the video settings tab shows a
  neutral notice instead of video forms.
- **Cameras without a recorder (2.41.0 and later).** An installation without an NVR can still add cameras by their own
  RTSP addresses (see "Live video" below). Once at least one such camera exists, the live screens (live, the wall, the
  camera screen and the area camera cards) appear; recordings, playback, recorder events and the recorder settings stay
  hidden. They need a WebRTC server (go2rtc): without one a clear notice with a link to the connection settings replaces
  the empty player, and adding a camera or "test stream" is blocked until a server is set.
- **Health and the wizard.** The NVR shows as "לא מוגדר" (neutral, never red); no NVR job (camera discovery, alert
  stream, derived events, thumbnails, exports) runs or is reported. The setup wizard marks the NVR step done for the
  explicit "ללא NVR" choice and the camera step "דילוג - מצב ללא NVR" (and go2rtc as optional while neither it nor the
  WisKey credentials are configured); "מוכן לעבודה" is reached with the remaining steps. Home Assistant is the product in this mode: missing, or
  disconnected for more than a minute, it is shown as an error.
- **Adding the NVR later.** Choose the NVR type in הגדרות › חיבורים, enter the connection, test, save and press
  "הפעל מחדש". The mode is derived from the stored connection on every start and nothing else in the data depends on
  it: no migration, maps, plans and permissions stay as they are, and the camera areas appear. "הסר NVR" (typed
  confirmation) returns to the NVR-less mode; the cameras stay, disabled. Changing the NVR type of an installation
  with cameras needs "הסר NVR" first.

Design note: `docs/operations/NVR_LESS_MODE.md`.

## Identity and access

- Users are Home Assistant users. The Supervisor forwards the authenticated user with every Ingress
  request; the add-on trusts that identity only when the request comes from the Supervisor proxy.
- Nobody has access until a system administrator assigns a role in a scope (site, building, floor).
  Home Assistant admin status grants nothing inside the product, and the product never changes HA
  users, groups or admin flags.
- **Arx users** are people who exist only in Arx and sign in through remote access. They are off by default; since 2.43.8
  a system administrator turns them on or off on the tab Settings › Users and permissions › "Arx users" itself (with a
  confirmation; turning them off ends every Arx-user sign-in at once and keeps the users). The administrator sets the
  password at creation and can set a new one later; by default the user is asked to change it at the first sign-in.
- **Home only.** A person limited to the home interface (see "The home interface") reaches only the home interface's
  areas; the server refuses that person's requests to the full interface as well. It never grants anything: every
  route still checks its own permission.
- Every decision, upload, publish and placement is recorded in the audit log (no secrets).

## Data and backups

- הגדרות → גיבוי ושחזור keeps project backups inside the add-on (`/data/backups`): one is written
  automatically before every version upgrade (the last five are kept) and one a day (the last seven),
  and "צור גיבוי" writes one on request. A backup is a zip with the project data (sites, buildings,
  floors, plan files and versions, pins, cameras, rooms and zones, settings; users and permissions are
  included but only restored on request) and can be downloaded to a computer or uploaded into a fresh
  installation. "שחזר" loads a backup after typing RESTORE, either replacing the current project data or
  merging the missing items; the administrator who restores keeps access, and the restore is audited.
  A restore does not bring back a resident card that was removed (Tenant Relations), also one removed by mistake: the restore
  removes again every card the activity log says was removed. To bring the resident back, create a new card.
  Backups never contain the NVR or HA credentials and never video. The NVR connection (CR-022) is stored in the
  Arx database with its password encrypted (AES-256-GCM) under a separate key file in `/data/keys/`; neither the
  connection nor the key enters an Arx backup, so a backup restored onto another installation asks for the NVR
  connection again, and a restore onto the same installation keeps it. This protects a leaked database file or Arx
  backup, not a reader of the whole `/data` folder: the Home Assistant add-on backup below contains the database and
  the key together - the same exposure class as the add-on options, which the Supervisor also keeps in clear. If the
  key file is lost, the NVR shows as "not configured" and the password must be entered again.
  Frigate recorders: the write-class approvals, change log, profile mapping and per-user reviewed state are in the backup
  (since 2.2.1); review items and sync state are re-read from Frigate, and a restore never writes to Frigate. The
  second-factor secrets, the signing keys and the push-relay key are not part of an Arx backup.
  Frigate live video (TKFRIGLIVE): with the recorder extra `restream_auth` = `account` the Frigate account's user AND password go
  into the RTSP URL of the `smplwise_` stream, i.e. over RTSP on the LAN (go2rtc may authenticate with Basic, which is cleartext) and
  into go2rtc's in-memory stream source, which anyone who can reach go2rtc's `GET /api/streams` can read and which go2rtc older than
  1.9.14 also writes to its log when the stream is created - the same model as the NVR sources. It is off by default (`none`), and
  turning it on needs the password typed again. Prefer a Frigate go2rtc without credentials on a trusted LAN, or a dedicated
  read-only Frigate account for this.
- Rollback after a bad upgrade: restore the add-on from the backup that Home Assistant made before the update. Without one, first restore the
  "לפני עדכון" backup with "החלפה" while the new version still runs, and install the previous version only after the restore has finished. Pick the
  automatic backup whose note reads "before upgrade <previous> -> <new>". Only when the new version does not start at all: install the previous
  one and restore that same backup in it at once, not the newest one (the downgrade itself writes one more, in the other direction). The pilot rollback runbook (2.55, Hebrew with an English
  appendix) lists what is kept and lost, the bridge and WisKey steps and the check afterwards: `docs/operations/PILOT_ROLLBACK_RUNBOOK_HE.md`.
- **Import from the legacy add-on (2.55).** Settings › General › Backup and restore › the import card (system administrator):
  choose an unprotected full Home Assistant backup, a ZIP / TAR of the legacy add-on's files (1.5.27) or the export of
  `scripts/migrate_legacy.py --export`. The dry run changes nothing (an audit row only) and reports every item grouped by area (copied,
  the same, stays, needs a person). Apply needs the typed confirmation word; a project backup `auto-pre-legacy-import` is written first
  (no backup, no change). Only camera aliases that are empty today are copied; passwords, PINs and addresses are never read out or kept;
  nothing is written to the NVR, go2rtc or Home Assistant. Guide: `docs/operations/MIGRATION_FROM_LEGACY_HE.md`.
- **Off-box copies are managed from the local network only (2.55).** In Settings › General › Backup and restore › "Off-box copies"
  (S3 / SFTP), adding or editing a target, its connection test and the one-time key export answer 403 `offbox_local_only` over remote
  access, with a denied audit row. The list, enable / disable, delete, a push to an existing target, the key rotation and import and the
  restore are unchanged.

- Everything lives in `/data` (SQLite database + original plan files + derived images) and is
  included in Home Assistant backups (`backup: hot`).
- Original plan uploads are never modified; backgrounds are derived and can be regenerated.

## Updates and restarts from inside Arx (CR-021)

Settings → Maintenance and diagnostics → Updates (until 2.60 under "System and infrastructure") shows when a newer Arx version is in the store, installs it, and restarts the platform when
a component needs it. Only system administrators (permission `system.update`) see and use it; every action asks for a
plain confirmation and is audited.

### What Arx may do on your system

The add-on manifest requests the Supervisor role `manager` (`hassio_role: manager`). Home Assistant shows a lower
security rating for the add-on because that role could, in principle, also manage backups, other add-ons and the host.
Arx itself sends only these calls, from one module, and nothing else (a test fails the build if another call appears):

| Call | Why |
|---|---|
| read this add-on's info | installed and latest version, state |
| refresh the add-on store | "בדוק אם יש עדכון" |
| update this add-on (to the store's latest version only, backup on by default) | "עדכן" |
| read the job list | progress of the running update |
| read the core info, run the configuration check, restart the core | "הפעל מחדש את תשתית המערכת" (only after the configuration check passed) |
| restart this add-on | "הפעל מחדש" after an NVR connection change (refused while an update runs); the allow-list still accepts writing this add-on's options, which no Arx screen uses since the NVR connection moved into Arx (CR-022) |
| read the backup list, stop the core, start the core | only during an access-control component install / update / rollback (Settings › Security, "התקנה ועדכון של רכיב בקרת הכניסה"): started by the owner, or - only when the owner turned "התקנה ועדכון בעליית התוסף" on - once per shipped version when the add-on starts. A full backup at most 24 hours old must exist (the owner takes it), the core is stopped for the verified swap and started again |

Arx never adds a store repository, never touches another add-on, never creates, restores or downloads platform backups,
and never restarts or updates the host, the OS or the Supervisor. To give the role back, install a release without the
line (the role is re-read on update), or stop the add-on from the platform UI.

### One-time manual update to the first release with the role

The running add-on still has the old role, and Arx cannot raise its own role, so the first release that carries
`hassio_role: manager` is installed by hand once (about 5-10 minutes; the image is built locally):

1. Home Assistant → Settings → Add-ons → SmplWise Arx → menu → "Check for updates".
2. Tick "Create backup before updating" (recommended), press Update and wait for the rebuild.
3. Info tab: the new version is shown, and the lower security rating (expected).
4. Arx → Settings → Maintenance and diagnostics → Updates → "בדוק אם יש עדכון": the check reports that the refresh worked, and the
   "אין הרשאה" state is gone. From the next release on, updates run from inside Arx.

### When an update fails

Rollback is guidance only (no restore button in Arx): (1) restore the add-on from the platform's partial backup taken
"before update" (it restores the image and `/data` together), or (2) restore the "לפני עדכון" backup whose note reads "before upgrade <previous> -> <new>" in
Arx → Settings → Backup while the new version still runs, and only then install the previous version. The order matters after the ratio of a
meter was corrected in 2.80: 2.79 on that data counts consumption that never was, and a later restore does not remove it. Migrations only move forward, so an image rollback without the data
is not offered. The platform backup is taken while Arx runs (`backup: hot`); Arx's own pre-upgrade backup is the
consistent copy.

## Live video

- Browser ↔ add-on WebSocket relay ↔ go2rtc. The browser never learns the go2rtc address or any
  RTSP URL; every stream request is authorized per camera (a viewer sees only cameras anchored on
  floors in their scope).
- Transport: **automatic** is the default (owner decision 2026-10-05): the player tries **WebRTC**
  first (the lowest latency; needs UDP between the browser and the go2rtc host - fine on the LAN, not
  through Ingress, a tunnel or CGNAT) and plays **MSE** (fMP4 over the relay socket, which works
  everywhere) only when WebRTC cannot be used: no connection within 5 s, a stream the browser does
  not decode, go2rtc refusing it. A WebRTC that could not connect is remembered by the browser tab for
  10 minutes, so the other players start on MSE at once; it is probed again later. **WebRTC only**
  never plays MSE; **MSE only** is the deliberate choice for a customer whose browsers can never reach
  go2rtc over UDP. The product default is set in Settings → וידאו ומדיה (an installation that stored a
  choice before this version keeps it); every player can override it for the current browser.
- What to expect with a Hikvision NVR (measured on the pilot lab, Chrome): the **sub** profile (H.264
  Baseline 640×360) plays over WebRTC within a few seconds; the **main** profile (H.264 Main
  2560×1440) connects over WebRTC but browsers do not decode it from RTP, so `auto` switches to MSE
  once no frame decoded for the stream's key-frame interval plus 3 s (6-20 s; ~11 s on the lab), and
  remembers MSE for that camera for a day. MSE shows the first frame only at the next key frame — with
  the NVR's ~8 s GOP that is 8–12 s. Failed streams retry with back-off (3 s → 30 s); a denied camera or a quota hit is shown as
  such and never as "live".
- First open the streams in go2rtc: Settings → וידאו ומדיה → **סנכרון זרמים** (system.configure).
  Only `smplwise_*` streams are created or updated; other streams on the same go2rtc are listed as
  "foreign" and never touched.
- Camera tiles show a fresh NVR snapshot (read-only ISAPI picture, cached in /data for
  `snapshots.max_age_s`) until the stream plays.
- Session cap (`media.max_live_sessions`, default 16, was 8; a saved value is kept) protects the NVR; the wall and the kiosk use sub
  streams, the single-camera view the main stream. Tiles beyond the cap show the snapshot only.
- **Video source per camera (2.41.0).** In the camera settings choose whether video comes from the recorder (the default)
  or from a manual RTSP address for the main and the sub stream (one filled address serves both). "Test stream" shows a
  frame, the resolution and the codec before saving. The addresses are stored encrypted, never shown again, and pass the
  source policy (RTSP only, never the video server itself); changes need `system.configure` and are audited without the
  address. When a manual source stops working the camera stays on it and an alert is raised until it works again.
- **Choosing the video service (2.43.5).** Settings › Video and media lists the go2rtc services found on the system (state,
  version, whether it answers); an administrator chooses the one Arx uses, and the choice wins over the address in the
  add-on options. The list is available on the local network only. The administrator setting "notice when the video service
  is unavailable" (`media.video_notice_after_min`: 1 / 5 / 15 / 30 / 60 minutes, default 15) sets when administrators are
  told; the live and player screens show one clear message and recover by themselves (2.43.0).
- **Stream sync (2.43.4).** A stream is written to go2rtc only when it really changed, and once after an add-on restart (it
  used to be rewritten on every view). The diagnostics screen shows each stream's real state: "active now" with the viewer
  count, "ready - connects when watched" or "no source".
- **Camera reboot (2.40.7).** The camera screen can reboot one camera through its recorder: permission `nvr.camera.reboot`,
  the recorder's "allow changes to the NVR settings" switch on, and a confirmation; at most once per 5 minutes per camera
  and three times per 10 minutes per user. Restarting the whole recorder now also needs that switch.

### go2rtc exposure (T069 review)

- Arx itself publishes no host port (`config.yaml` maps none by default; the optional alarm-push port 18091 is unmapped until
  the owner maps it). The browser reaches go2rtc only through Arx's authorized relay; it never receives the go2rtc address,
  an RTSP URL or a credential.
- go2rtc is a separate add-on and its ports are the owner's to keep private: **1984** (API and web UI - unauthenticated by
  default, and it can start commands through `exec:` stream sources), **8554** (RTSP) and **8555** (WebRTC). Do not forward
  any of them from the router, do not route them through the Cloudflare tunnel (only the `/arx` path goes there), and keep
  1984 on the LAN. If other devices must reach it, protect it with go2rtc's own `api.username` / `api.password` and set the
  same user name in `go2rtc_api_username` here and the password in הגדרות › חיבורים › סודות. WebRTC media (8555, UDP) is the one port browsers on the
  LAN use directly; it never needs to be reachable from the internet.
- Arx writes only streams named `smplwise_*`, only from `rtsp` / `rtsps` sources that are not go2rtc itself or a loopback or
  link-local address, and lists other products' streams without their names or sources.

## Recordings and playback

- הקלטות (Playback) searches the NVR for one local day per camera (`GET /api/v1/cameras/{id}/recordings?date=`).
  The search is read-only, paged, serialized (the NVR allows one search at a time) and reports
  `coverage: complete | partial` — a truncated search is never shown as "no recordings".
- Times: the NVR speaks its local wall clock; the add-on converts with the IANA zone in Settings →
  וידאו ומדיה → אזור זמן (default `Asia/Jerusalem`, DST-aware). Every API time is UTC (`Z`).
- A playback session is one go2rtc stream (`smplwise_pb_<session>_g<generation>`) built from the NVR's
  RTSP playback URL. Clicking the timeline or ±10 s seeks: the old stream is deleted, a new generation is
  created, and a socket of the old generation is closed (code 4410) so no old frame can appear.
  Sessions are capped (`playback.max_sessions`) and expire after `playback.lease_s` without a socket;
  leftovers are removed on start-up. Precision is labelled `keyframe_limited`: the first frame is the
  key frame at or after the requested time (typically 2–4 s to first frame on the lab NVR).
- Page fit (2.43.9, 2.44.0): the recordings page fits the screen without scrolling, including the 2x2 grid and the
  diagnostics row (shown by default). A long list of recordings is paged, not scrolled.
- A gap is shown as a gap. Requesting a time without recording starts at the next segment (and says
  so) or reports "no recording" — it never switches to live.
- Stall detection (2.0.0): no media progress for `playback.stall_s` (default 5 s) while a recording should
  play, or a lost connection, shows "מתחבר מחדש"; after a 2 s grace the screen resumes from the frozen
  position as a seek (new generation), backing off 3 s / 6 s, at most `playback.auto_resume_attempts`
  (default 3) times, then "הניגון נעצר" with "נסה שוב" and the session is released. A synchronized group
  resumes as a whole. Details: `docs/changes/PLAYBACK-STALL-RESUME.md`.

## Events

- Two sources, both labelled: **measured** alerts from the NVR's alert stream (`/ISAPI/Event/notification/alertStream`,
  read-only, reconnecting, heartbeat used as a health signal, gaps recorded as `coverage_gap`), and
  **inferred** events derived from the recording search (every motion/alarm recording file is an event
  with confidence `inferred`). Inferred events are never shown as measured alerts.
- The NVR only sends an alert to the stream when the trigger's linkage includes **Notify Surveillance
  Center**. On the pilot NVR motion and intrusion triggers are linked to "record" and "white light" only,
  so the stream carries heartbeats but no motion alerts until that linkage is enabled in the NVR
  (Configuration → Event → … → Linkage Method → Notify Surveillance Center). The add-on never changes NVR
  settings.
- אירועים (Event centre): day/type/camera/unacked filters, live updates over a WebSocket, acknowledge
  (`events.ack`, audited), "נגן כאן" plays the recording from two seconds before the event inside the
  event drawer (a normal playback session, closed with the drawer) and "להקלטה" opens the full playback
  screen at that time. Markers also appear on the playback timeline. Retention: `events.retention_days`
  (default 30).
- Event pictures: the NVR keeps no snapshots for these events, so the add-on grabs one frame from the
  recording at the event time (ffmpeg on the RTSP playback stream, 480 px wide) lazily, one at a time,
  for the events the centre shows first; rows show a shimmer until the picture is ready, failures are
  remembered for an hour and the picture is never a live frame. Files live under `/data/thumbs`
  (pruned with the events retention, capped at 200 MB).

## Historical map

- חקירה → מפה היסטורית (or "המשך חקירה במפה" on an event page) shows the floor at a chosen instant: a
  camera pin is blue when a recording covers that instant and dashed when there is none or the NVR could
  not be asked; HA entities are always shown as "לא ידוע" because no state history is stored yet — the
  map never shows the last live value as if it were the past. The side panel lists the events around
  the instant and the recording segment of the selected camera; the timeline at the bottom scrubs the
  day (segments and event ticks), the date picker changes the day. "נגן מכאן" opens playback at that
  instant; "חזרה למצב חי" returns to the live map. No equipment can be operated from this screen. The
  side panel also shows a frame from the selected camera's recording at the chosen instant (a few seconds
  the first time, cached afterwards); in playback, hovering the timeline shows the same kind of preview.
- Placed HA entities show the state the local history knows for that instant (door open / closed, lock locked,
  light on) with the time it changed, or "לא ידוע" with the reason: before the local history began, no state
  recorded, or the last confirmation is older than 24 hours with nothing later to bound it. The history starts
  when the add-on first connected to Home Assistant and keeps 30 days; nothing is forward-filled without a bound.
  The numbers of a connected electricity meter are kept here once an hour, or every five minutes when the sensor is
  placed on a map; their charts and the bills have their own files and do not read this history.

## Event page

- "סקירה מלאה" in the event centre (or a click on a nearby event) opens the event's own page: the
  recording plays from two seconds before the event; the event time and the time of the frame being
  played are shown separately because playback starts on a keyframe. The context card shows whether the
  event was handled and by whom, its source (NVR alert, derived from a recording, system), type, start
  time, window duration and repeats, and where the camera sits: building, floor and the room or zone
  containing the pin, with the floor plan and the pin highlighted. "המשך חקירה במפה" opens that floor;
  "הנגן המלא עם ציר הזמן" opens playback at the event; "סמן כטופל" is recorded in the audit log under
  the user's name. Events from the same ten minutes are listed for context; a nearby event is context,
  not proof of a causal link.
- The centre's tabs: לבדיקה (not yet handled), הכל, טופלו. "חלונות" switches the list to review
  windows: adjacent events of the same camera (gap of 1 to 10 minutes, selectable) become one row with
  the dominant type and count; opening a window shows its raw events, "סמן הכל כטופל" handles them
  together and "סקירה מלאה" opens the event page. The raw events are never merged or deleted.

## Export

- ייצוא (Export) from the playback screen: pick a range on the selected day, get an estimate (number of
  NVR files and bytes), confirm, and follow the job under ניגון → ייצוא. Jobs are durable rows; one
  download at a time; progress is byte-based; cancel and partial results are honest states.
- The lab NVR only supports download **by file** (KNOWN_QUIRKS S4), so the add-on downloads the whole
  recording files overlapping the range and then, with ffmpeg (in the image), remuxes the Hikvision PS
  container to MP4 (H.264 copied, G.711 audio to AAC), concatenates and trims to the requested range at
  key frames. The manifest records requested vs. actual range, source files, pipeline version and
  SHA-256. Without ffmpeg the original PS files are delivered as `.mpg` (VLC plays them) and marked so.
- Export needs the explicit `video.export` permission (operator, site_admin, system_admin). Files are
  deleted after `exports.retention_days`; jobs above `exports.max_mb` are refused up front.

## Multi-camera playback

- On the playback screen, "השוואה" adds up to three more cameras: one reference time and generation,
  a session per camera, the timeline follows the leading camera and each tile shows its drift. Without a
  verified PTS↔UTC anchor this is labelled best effort (chapter 25); a camera without a recording at that
  time is shown as such, never as a frozen frame.

## Design "SW A"

- One design ships: **SW A** (the 50-screen handoff v1.3: an icon rail with the areas, a phone bottom bar,
  a floating search and status corner, 26 px page titles, the SW A tokens). The earlier design "SW B" (the
  first boards, with a top bar) was removed in 0.1.148, and so was the switch: הגדרות → כללי → "עיצוב הממשק"
  keeps only the tile layout. The settings `ui.design` and `ui.design_names` are **deprecated**: the server
  still accepts and stores them (an old client or a restored backup does not fail) but nothing reads them, so
  the value `b` changes nothing. `?design=a|b` on the URL is ignored. The static demo (no backend) opens on SW A too.

## Search

- The search field in the top bar (Ctrl+K or ⌘K) finds rooms and zones, cameras (by name or channel
  number), floors, buildings and Home Assistant entities, and shows where each one is. Choosing a room
  opens its floor with the room highlighted and zoomed in; a camera or entity placed on a plan opens its
  card on the map; a camera that is not placed opens its live view. Only rooms marked "הכללה בחיפוש
  מרחבי" appear, and every user sees only what their roles allow. Events are searched in the event
  centre with its own filters.

## Floor map

- The map shows the published plan with the pins on it; the floor chip names the floor, the zoom
  controls sit at the bottom-left (scroll or pinch also zooms, dragging pans) and the legend at the
  bottom-right. "שכבות" opens a panel with one switch per layer and its count (cameras, doors and
  intercom, lighting, security and sensors, room names); a switch only changes what is drawn and never
  operates equipment. Room names are shown when the room is wide enough on screen.
- "בחירת מצלמות" switches the map into a picker: clicks add or remove cameras (or "בחר הכל"), then
  "קיר חי" shows exactly those cameras on the live wall and "ניגון מסונכרן" opens playback with the
  first one leading and up to three more following it.
- Clicking a camera pin opens its card: the live picture plays inside the card (a session for that card
  only; closing the card releases it), with the camera's status, its location (floor and the room or
  zone the pin sits in), "צפייה מלאה" for the full-screen view and "הקלטות" for playback. Escape closes
  the card and returns keyboard focus to the pin. Entity pins open the same card with the entity's
  state and the actions the user is allowed to run through the bridge.

## AI-rendered floor skins (preview: the foundation only)

A later version will ask an image provider (OpenAI, the owner's choice) to turn the product's own 3D picture of a floor
into a photoreal one, once per floor, and keep the answer for reuse. This version has the groundwork only; no floor
picture is sent anywhere yet.

- **Key.** Enter the OpenAI API key in הגדרות › חיבורים › סודות (stored encrypted, write-only). Without it nothing can be sent.
- **What may leave the installation** (הגדרות › וידאו ומדיה › "סקינים מרונדרים (AI)" lists it word for word): the
  product's schematic control image of the floor - an isometric render of walls, openings, floors, furniture and room
  colour, **without any labels** - and, only when the sender chooses it for a particular send, the original plan image.
  Never camera stills, people, labels, room or entity names, sensor states or Home Assistant data.
- **Privacy acknowledgement.** Off by default. While it is off nothing is sent, not even the connection test.
- **Budget.** "רינדורים לקומה" (default 4, per floor and structure version) and "רינדורים בחודש" (default 20, per
  installation and calendar month, connection tests included). The card shows how many were used this month and a
  rough cost estimate per floor render (an estimate, not a price list; the real charge is on the OpenAI account).
- **"בדיקת חיבור לספק הרינדור"** (system administrators): with the key set and the acknowledgement on, sends ONE
  synthetic 64x64 test pattern (colour bars and a checkerboard - not a plan) with a fixed prompt, and shows the
  provider's answer (HTTP status, and the returned picture when there is one). It is recorded, audited and counted in
  the monthly budget. Without the acknowledgement or the key it refuses with a message and sends nothing.
- **"תמונות בקרה"** (the floor map's 3D view, map editors): captures the floor's two control images (every light off /
  every light on) from the published structure, without labels, names, cameras or live states, and stores them in the
  add-on's data folder only. Nothing is sent. They are deleted with the floor.

## Plan import: rotation and crop

- The wizard shows the page already rotated by the server; the crop rectangle is drawn with the mouse
  directly over that picture (or typed as percentages), and rotating again resets the crop. What is
  inside the dashed rectangle is exactly what the saved version contains; the original file is never
  modified.

## Alarm rules and alerts

- חקירה › חוקים והתראות: a rule is trigger × scope × time window × cooldown. Trigger = event types (motion,
  door, offline, …), sources (NVR alert, derived from recording, HA sensor, system) and a minimum severity;
  scope = floors, rooms / zones and cameras, resolved through the pins on the floor plan (an empty scope means the
  whole installation); the window is in the site's time zone and may cross midnight; the cooldown suppresses
  repeats per rule and camera (or sensor), measured between event times.
- The only action is a notification inside the VMS (the "התראות" tab, acknowledged by name). No device
  commands, no webhooks, no Home Assistant services — a rule can never feed itself or another rule, and a
  rule you keep in Home Assistant is stored here as a reference only, so nothing fires twice.
- "הרצה יבשה" replays the stored events of the last 24 hours (up to 14 days through the API) through the same
  matcher and lists every event with the reason it would or would not have raised an alert. It writes nothing.
  Managing rules needs the rules.manage permission (site admin at installation scope, system admin).

## Wall display (kiosk)

- Open #/kiosk/all on the wall screen. The saved view is the URL: `cameras=a,b,c` (ids from the live wall's
  multi-selection), `cols=2..4`, `rotate=30` (seconds per page; 0 = no rotation). The wall shows live tiles,
  the clock, a system health pill and nothing else: no menus, no settings, no unlock. After three failed health
  polls it dims and says the server is unreachable; the first successful poll reloads the tiles. An offline
  camera is shown as offline, never as a live feed.
- Give the wall its own Home Assistant user and bind it to the "תצוגת קיוסק" role: map and live video only.

## Suggested path after an event

- The event page of a placed camera lists "המשך מסלול מוצע": cameras in the same room, in adjacent rooms and
  within reach on the floor plan, ranked, with the activity each reported in the window and a play button at
  the event time. It is a hypothesis from the map's topology — never a claim that it is the same person or
  vehicle — and it never triggers anything; the operator confirms the sequence in a case.

## Searching events by place and source

- חקירה › מרכז אירועים filters by camera, type, date, place and source. "מקום" lists the floors with what is
  placed on them; choosing a floor offers its rooms and zones. An event belongs to a place through the current
  pin of its camera (or of its HA sensor) on the floor plan, so the place filter works only for placed items.
- The line above the list names the fields that have data in the last 90 days and the ones that do not, with
  the reason (hover): the lab NVR sends motion alerts only, so person, vehicle, line-crossing and intrusion
  filters cannot match until smart events are configured on the cameras. Such a filter shows "המסנן אינו
  נתמך כאן" instead of an empty list that would look like "nothing happened".

## Door–camera–sensor correlation

- Transitions of door / window contacts, motion sensors, locks and gates in Home Assistant are recorded as
  events under the sensor's name (source "חיישן HA"), including a sensor going unavailable.
- Every event page shows "קורלציה דלת–מצלמה–חיישן": the sensors and locks placed near the camera on the floor
  plan (the same room, or within a room-scale radius), what they reported within ±2 minutes, unlock commands
  sent from the VMS and the neighbouring cameras' events. Each line carries its certainty: "נמדד" (a sensor
  transition or an NVR alert), "נגזר" (derived from recording metadata), "פקודה" (a command that was sent — it
  is never proof that the door opened; the confirmation only says the entity reported the expected state).
- The card names what it cannot know: a device clock that reported the event long before it arrived, a sensor
  without a state, an unplaced camera (time-only comparison). Nothing is unlocked, disarmed or triggered from a
  correlation or from video analysis.

## NVR storage and recording plan

- מערכת › אחסון reads the NVR only: disks and free space, the recording plan of every camera (continuous /
  motion, days, pre/post seconds, bitrate and resolution) and retention. "נמדד" is the oldest recording the
  NVR still has for each camera (a bounded search 120 days back); "אומדן" is capacity divided by the
  configured bitrates as if every camera recorded continuously, so motion-based cameras keep more in
  practice. Each number carries its reason. The report is cached for ten minutes; "רענון מול ה־NVR" asks again.
- Nothing on this screen changes the device: no format, RAID, deletion, quota or schedule edits (the lab NVR
  also refuses the quota and overwrite endpoints, which is stated on the screen). Only the system admin sees it.

## Investigation cases

- חקירה › תיקים lists the cases; a case is opened from an event page ("הוסף לתיק"), from the playback screen
  (a clip around the cursor: 15 s before, 45 s after) or from the historical map (the selected camera around
  the chosen instant), or with "תיק חדש" in the list. Notes are written on the case page.
- Every item shows what it really is: "סימנייה ל־NVR בלבד" points at the recording on the NVR and can still be
  overwritten; "שמור עותק" starts an export job (T048) and the item becomes "עותק שמור" only when the copy is
  complete; "חסר" means the NVR no longer has the footage (it is never called preserved); "לא נבדק" means the
  NVR could not be asked. Closing a case stops new items; deleting a case removes its items only.
- "צלם תמונה לתיק" copies one picture from a camera into the case (a real copy, hashed, "עותק שמור").
  "צור חבילת ראיות" writes one ZIP: preserved clips with their export manifests, snapshots, notes, a manifest
  with SHA-256 per file and a readable report; bookmarks that were never preserved are listed as skipped.
  "אימות חבילה" recomputes the hashes of any bundle file and reports each entry. The hash proves integrity since
  the bundle was made, not authenticity against the camera (the manifest signature is described under "Limits").
- Bundle import (T050): "ייבוא חבילת ראיות" on the cases list takes a bundle ZIP made by another installation (or
  by this one, earlier), verifies it first and shows a report: every file of the manifest as תואם / שונה / חסר /
  פגום with its size, files the manifest does not list, the manifest version, the producing installation (its id,
  SMPLWISE version, export time and exporter), whether that is this installation, the signature verdict and a
  plain-language summary. "ייבא כתיק" is enabled only when everything matched; it creates a NEW case marked
  "מיובא" with a provenance banner (source installation, exporter, export time, the bundle's SHA-256, "hash תואם"
  at import) and a "בדיקת hash חוזרת" button that re-hashes the stored copies. Clips and snapshots are copied under
  /data/imported/<bundle SHA-256>/ together with the manifest and its signature; notes become read-only imported
  notes; bookmarks the source never preserved stay as "לא נכלל בחבילת המקור". Imported items cannot be removed one
  by one; deleting the case removes them and their files. The same bundle is imported once (409 names the existing
  case); after that case is deleted it can be imported again.
- What verification proves: a matching SHA-256 per file (and an intact manifest) means the files did not change
  since the bundle was exported. A valid signature by a key of THIS installation also confirms that this
  installation produced it; a valid signature by an unknown key proves integrity only. The installation id in a
  manifest is a claim, confirmed only by that signature: the id is public (every bundle and the signing screen show
  it), so an unsigned bundle carrying this installation's id is reported and bannered as "לפי המזהה בלבד (לא מאושר
  בחתימה)", never as made here. What it does not prove: that the footage is genuine, that
  the camera clock was right, or anything about legal admissibility - the camera, the NVR and the network are
  outside every hash and signature.
- What an imported bundle may not do: nothing in it becomes a camera, an event, a plan, a user, a binding or a
  setting; source camera ids are kept as text only; report.html and notes.md are hashed but never stored to be
  shown; only clip / snapshot files whose names pass a strict allow-list reach the disk, served with their real
  type (JPEG / MP4 by signature, anything else as a download), nosniff and a sandbox policy. Archives with `..`,
  absolute paths, drive letters, backslashes, control characters, symlinks, encrypted entries, duplicate names, more
  than 5000 entries, a central directory larger than 5000 records could be, an extreme compression ratio or an
  uncompressed total above twice the upload cap are refused before anything is read (the entry count and the
  directory size are read from the archive's end records before the ZIP is indexed). Uploads are streamed to a
  temporary file (removed afterwards) and capped by the product setting `cases.import_max_mb` (default 512 MB,
  16-4096); an upload that stalls for 30 s or takes longer than 10 minutes is dropped with 408, freeing the slot.
  One verification or import runs at a time (another one gets 429 "busy"), and none starts - or goes on -
  when it would leave less than `storage.min_free_mb` (default 1024 MB) free on /data, where the database lives
  (507). "בדיקת hash חוזרת" runs one at a time and at most once a minute per case. Dates, names and texts from a
  bundle are validated and stripped of control and bidi-override characters before they are stored or shown.
- Permissions: verifying needs what reading cases needs (events.read somewhere); importing needs cases.manage for
  the whole installation (an imported case belongs to no camera here). Both are checked before the upload is read.
  Imported items are shown only to users who read every camera. Verification and import (allowed and refused) are
  audited. The imported bytes appear under מערכת › אחסון ("אחסון התוסף (/data)" › ראיות מיובאות) and in the
  health report, and leave with the case. Imported files are not part of project backups (like snapshots): after a
  backup restore an imported case comes back with its items marked "חסר" and still blocks a re-import of the same
  bundle (409 names it) - delete that case, then import the bundle again to get the files back.
- Managing cases (create, edit, add or remove items, preserve) needs the cases.manage permission — operators,
  site admins and the system admin have it; viewers see nothing here. Every change is audited.

## Floor plan editor

- Version history: the "גרסת תוכנית" card lists every version of the floor. "השווה" shows the two pictures side
  by side, the geometry change and what happens to every placed item; "פרסום גרסה" always goes through that
  preview. "שחזר" restores an archived version as a new published copy; pins follow whenever the geometry is
  identical, otherwise they stay where they were and the map marks them for a check. Published versions are
  never deleted, so the historical map can show the plan that was in force at any instant.
- Everything is done with the mouse on the plan: drag a pin to move it, drag the round handle in front
  of a selected camera to turn it, drag the two square handles at the edges of its cone to widen or
  narrow the field of view, scroll to zoom, drag the background to pan. Cameras and HA entities are
  added by picking them in the tool rail and clicking the spot on the plan. Arrow keys nudge the
  selection (Shift = larger step), Delete removes it, Ctrl+Z / Ctrl+Y undo and redo, Ctrl+S saves.
  The inspector mirrors the same values numerically (bearing, field of view, X/Y in percent).
- Bearing convention (design contract §ו): 0° points up on the plan and degrees grow clockwise; the
  cone is an illustration for planning, not measured coverage, and changing it never sends a PTZ
  command.
- Nothing is written until "שמירת מיקום" / "שמירה"; a stale revision (someone else edited) reloads
  the map instead of overwriting. Publishing a draft plan is a separate action.

## Stylized plan ("SMPLWISE language")

- The plan editor's "עיבוד לשפת SMPLWISE" turns the uploaded architectural drawing into a clean
  rendering in the design tokens: text, dimension lines and thin furniture outlines are removed, walls
  become grey-blue bands, enclosed rooms are painted white and the outside stays on the canvas colour.
  Three cleaning strengths: קל (thin walls kept as drawn), בינוני (double-line walls merged; the usual
  choice), חזק (dense drawings such as stairs or fixtures become solid blocks). Two more choices: the room
  fill (white, one soft tint per room so rooms read as distinct areas, or none) and whether furniture,
  doors and other thin lines from the drawing stay in a faint tone. "עבד תצוגה מקדימה" renders a
  comparison; "השתמש בתוצאה" makes it the map picture.
- It is local image processing in the add-on (Pillow + numpy); no AI, nothing leaves the device, it
  takes a few seconds per plan. Rooms are counted but not named and doorways are not recognised as
  such. The source picture is never modified: "הצג מקור" switches back at any time, and anchors keep
  their coordinates because the rendering has the same geometry as the source.

## Rooms and zones

- The plan editor's "חדרים ואזורים" tool puts named areas on the floor. "זהה חדרים" runs the local room
  detection on the plan (the same wall analysis as the stylized rendering, in three strengths) and
  proposes one polygon per enclosed room, drawn dashed on the map with rows to name each one, change
  its kind (חדר / אזור / מסדרון / חוץ / שירות) or leave it out; "שמור" stores the chosen ones. Any
  area can also be drawn by clicking its corners ("צייר אזור"; Enter or a click on the first corner
  closes it). Selecting a zone edits its name, kind, colour and whether it takes part in spatial search,
  and lists the cameras and HA entities that sit inside it. The selected zone can be reshaped on the
  map: drag a corner to move it, drag the small handle in the middle of an edge to add a corner, and
  double-click a corner to remove it (a zone keeps at least three); every change is saved at once. The
  viewer shows the names under the pins; the layer buttons hide them.
- Detection is local image processing (no AI, nothing leaves the device) and only proposes; it does
  not read room names off the drawing. Zones are a data layer next to the plan: they survive a change
  of rendering (source / SMPLWISE language) and are never burnt into the picture. A zone on the map is
  spatial context for search and rules only; it is not a camera detection zone and not a privacy mask,
  and it changes nothing on the NVR.

## Users, groups and roles

- Users come only from Home Assistant: the bridge integration pushes the user directory (id, name,
  username, active, admin flag, groups) every minute, and a person also appears when they open the
  add-on through Ingress. Nobody is created here, no passwords exist here, and the HA admin flag is shown
  as information only. הגדרות → משתמשים והרשאות lists everyone with their sync state, VMS groups and
  role bindings; "סנכרון משתמשים מ־HA" asks the integration for a push right away.
- A user disabled or deleted in Home Assistant loses access at the next directory push (within 60 s):
  new requests are refused, open live/playback sockets end within seconds, and the audit keeps the id.
  A current system administrator is never dropped merely because a push omitted them.
- Roles are the built-in catalogue (viewer, operator, editor, kiosk, site_admin, system_admin) plus custom
  roles; a binding is a role at a scope (whole installation, site, building or floor) for a user or a VMS
  group. System_admin and other system permissions can only be bound installation-wide, and the last active
  administrator cannot be removed. Each change bumps the permission revision, is audited with a before/after
  diff of the subject's bindings and takes effect immediately.
- WisKey embedded (owner decision 2026-09-28): by default the WisKey area shows your real WisKey panel from Home
  Assistant (`/hikvision-intercom`) inside SMPLWISE, as it is - including WisKey's own screens SMPLWISE never built
  (עמדות, סנכרון, בריאות, יומן שינויים, ניהול), each tab opening the matching WisKey screen. In הגדרות › מתגי מסכי כניסה
  (system administrator) you choose, for מרכז הכניסה, פעילות and אנשים, "WisKey (מוטמע)" or the SMPLWISE screen; the
  other WisKey screens are always embedded. Inside an embedded screen you are using WisKey itself with your own Home
  Assistant login, so WisKey's permissions, confirmations and log apply there, not SMPLWISE's. In particular, a user
  whose Home Assistant account holds WisKey `manage` (or who is a Home Assistant administrator) can release doors and
  edit people (PIN, cards, validity) inside the embedded WisKey without SMPLWISE's confirmation step and without an
  entry in SMPLWISE's audit - only WisKey's own log records it. SMPLWISE hides Home
  Assistant's sidebar around the panel where the Home Assistant version allows it (otherwise it stays visible and a
  note says so); the embedded screen loads a second copy of Home Assistant's interface, so it is slower than a
  SMPLWISE screen, especially on a phone. "פתח בחלון מלא" opens the same panel in its own tab. Nothing is embedded
  when the UI is opened outside Home Assistant; the screen then says so and offers the SMPLWISE screens.
  In the Home Assistant phone app nothing is embedded either: the app signs Home Assistant in through itself, and
  that sign-in does not reach a Home Assistant nested inside SMPLWISE. There, מרכז הכניסה, פעילות and אנשים show the
  SMPLWISE screens, the other WisKey tabs show a short note, and "פתח ב-WisKey" switches the app itself to the WisKey
  panel. The same happens in a browser when Home Assistant asks for a login inside the
  embedded frame (for example after signing in without "keep me logged in").
- WisKey start choices (WisKey 2.0.0-rc.37 and later): two options say how many cards the WisKey overview shows and how
  many streams its camera wall opens with. Personal, per user and on every device: החשבון שלי › WisKey (overview cards:
  default / automatic / 4 / 6 / 8 / 9 / 12; camera wall: default / 4 / 9 / 12). Installation defaults, administrator
  only: הגדרות › מדיה, next to "גודל תצוגת WisKey" (`ui.wiskey_density`, `ui.wiskey_wall`). A personal choice wins over
  the installation default; with neither, WisKey chooses (automatic overview, wall of 4). They are start choices: WisKey
  reports nothing back when you change the count inside the panel, so that change lasts only until the panel is
  loaded again; a change made in Arx reloads an open WisKey once. A wall of 12 needs enough active cameras and a
  go2rtc, network and browser that carry that many streams (WisKey refuses a connection beyond 12). The framed panel
  is also asked for a transparent, padding-free layout (`chrome=none`) so no dark border shows around it.
- WisKey (access control) permissions: `access.read` (viewer and above) shows the entry center, the activity log and
  the people directory; `access.doors.open` (site_admin, system_admin and the door-opening grant, sensitive) opens doors
  and nothing else - its old name `access.release` keeps working in custom roles saved with it; `access.call` (operator
  and above, sensitive) answers / rejects / hangs up calls and announces; `access.people.manage` (site_admin and system_admin
  only, sensitive) opens the person editor - create, edit and delete people in WisKey with their PIN, cards, validity
  window and station assignments. To give one specific person the editor without the whole site_admin role, create a
  custom role that lists `access.people.manage` among its sensitive permissions and bind it to them at the
  installation scope. Every save is audited under the SMPLWISE user (field names and counts, never a PIN, card number
  or phone); WisKey's own log shows the add-on's HA user.
- Card capture (`access.cards.capture`, site_admin and system_admin only, sensitive; needed IN ADDITION to
  `access.people.manage`): in the person editor's cards section, "קריאת כרטיס מהאינטרקום" puts the reader of a chosen
  door station into card-collection mode (WisKey `cards/capture_start` - a physical action at a door, started only
  after a confirmation step), the person holds ONE card to the reader, WisKey shows it masked (`•••• 1234` - the full
  number never leaves WisKey), and only the administrator's approval ("הוספת הכרטיס וסנכרון", WisKey
  `cards/capture_confirm`) adds it to the person and asks WisKey to sync it to their stations - from that moment the
  card opens their doors. It is offered for a saved person whose form has no unsaved changes, as in WisKey. WisKey's
  limits apply: one capture per station and three in all (WisKey's own panel counts too), the reader waits up to 30 s
  for a card, and the session lasts 120 s; SMPLWISE also allows one open capture per user and cancels a capture
  whose dialog stopped asking for it for 20 s (the dialog then says so - a frozen tab or a sleeping laptop). The
  sessions SMPLWISE follows live in its memory: if the add-on restarts during a capture, WisKey keeps that session
  until its 120 s run out, the station stays busy meanwhile and a new capture there is refused
  (`intercom_capture_station_busy`) - wait two minutes. A capture belongs to the SMPLWISE user who started it - another user cannot see, cancel or
  approve it. Each start, cancel, approval and result (read / WisKey's timeout / expired) is audited under the real
  user without the card's number. A start or cancel WisKey does not clearly answer is shown as "unknown": the
  reader may still be in collection mode until WisKey's timeout, and that station is held meanwhile.
- A PIN generated in the person editor ("יצירת PIN ייחודי אוטומטית") is shown once in clear, with "העתק", so it can be
  handed over; it is hidden again once copied, hidden, saved or the form is closed. A copied PIN stays in the
  operating system's clipboard (and clipboard history, where that is on) until something else is copied - clear it
  after handing the PIN over.
  **The first real use is the live test.** Card capture was built against WisKey's source and a fixture only; WisKey's
  own panel still says "physical collection still needs commissioning". Not verified yet (UNVERIFIED): that a real
  station collects a card this way at all; whether a card that is ALREADY enrolled, presented during collection, is
  both read and opens the door (WisKey only says an authorized card "may still operate the lock"); how long the
  reader itself stays in collection mode after a cancel or timeout (firmware-controlled); that the add-on's HA user
  holds WisKey's `users:manage`. Do the first capture with someone at the door and check the door and the reader.
- Custom roles (תפקידים tab): a system administrator composes a role from ordinary permissions plus sensitive
  grants that must be ticked explicitly; a custom role never carries a system permission (configuration,
  role or binding management) and built-in roles cannot be edited. Before saving, the dialog shows the impact
  (bindings, users, groups, scopes, permissions added or removed); the change applies to every affected
  session on its next request, a stale edit is refused (revision), and a role that is still bound cannot be
  deleted. Custom roles are included in the settings backup.
- Delegated administration: a site administrator may assign roles inside their own site, subject to four
  limits — only roles on the delegation allowlist (edited on the same tab; built-in viewer/operator/editor/kiosk
  by default plus custom roles marked "ניתן להאצלה"), only roles whose permissions they themselves hold at that
  scope, only to users (never groups), and never a role with a system permission. Anything outside the limits
  is refused with a reason (`role_not_delegable`, `delegation_escalation`, `delegation_groups`) and audited.
- The wizard shows what the role allows at the chosen scope and what stays excluded (sensitive
  permissions such as export or entity control, other scopes). "הרשאות אפקטיביות" computes a user's
  real permissions at a scope on the server, without impersonation.

## Home Assistant entities and the bridge

- The add-on reads Home Assistant through the Supervisor proxy (`homeassistant_api: true`): entity,
  device, area and floor registries plus all states once at start-up, then `state_changed` events over
  the Core WebSocket. The result is a read-only catalogue (ישויות HA) with stable ids, area/floor names,
  disabled/hidden flags, tombstones for removed entities and a freshness flag that drops while the
  sync is disconnected. Nothing is placed or controllable by being imported.
- Placement: the plan editor's "הוספת ישות" searches the catalogue and pins an entity on a floor;
  the marker takes its layer from the domain (doors, lights, sensors) and shows the live state. Floor
  users only see entities placed on floors they may read.
- Actions never use the add-on's own token. They go through the **SMPLWISE Bridge** custom
  integration (`custom_components/smplwise_bridge`), which re-issues the service call with
  `Context(user_id=<the HA user behind the VMS session>)`, so Home Assistant's per-user entity
  permissions decide. Allow-list on both sides: light/switch/fan on-off, cover open/close/stop, lock
  lock/unlock, button press, script and scene start. Sensitive actions (unlock, open/close cover,
  button, script, scene) need an explicit confirmation; every request is idempotent by client id,
  audited, and reported as pending → confirmed (state observed after the request) / unknown /
  failed / denied. Until the integration is paired, actions are refused with `bridge_not_paired`.
- Authority on an action is checked twice (T079): the VMS checks `ha.entity.control` at the entity's floor
  (map editing is a different permission and grants nothing here) plus the action's own grant when it has one —
  unlocking a lock needs `door.unlock`, which no built-in role carries and only a custom role can hold; the card
  disables such a button and says why, and the refusal is audited as `grant_required` before anything is sent.
  Home Assistant then applies the user's own entity permissions, because the call runs in that user's context:
  its refusal is recorded as `ha_unauthorized` (or `ha_unknown_user` when the HA user behind the session no
  longer exists), shown in words and audited, and the bridge's own token being an administrator changes
  nothing. The request body is closed — it cannot carry a user id, a context or a raw service call — and only the
  allow-listed actions exist, so there is no generic service proxy.
- Installing the bridge (once): the add-on ships the integration and, with the `homeassistant_config`
  mapping, copies it to `<config>/custom_components/smplwise_bridge` at start-up (only that folder,
  only when missing or outdated) and announces it to the Supervisor discovery API. Restart Home
  Assistant once so the component loads, then confirm "SMPLWISE Bridge" under Settings → Devices &
  services (the pairing code is already filled in). Without the mapping, the manual path remains:
  copy the folder yourself or add the repository in HACS as a custom Integration repository, then add
  the integration and paste the add-on address and pairing code from הגדרות → גשר Home Assistant.
  Requests between the two are HMAC-SHA256 signed with a 60 s window and nonce replay protection.
  The integration also pushes the HA user directory (id, name, username, active, admin, groups) every
  minute so VMS roles can be granted to HA users. The settings tab shows the copy state (waiting for
  restart / active / update pending) and has a "התקן / עדכן" button that repeats the copy and the
  announcement.

## Lovelace cards

- The bridge integration serves `custom:smplwise-card` (resource `/smplwise_bridge/smplwise-card.js`, registered
  automatically when the integration loads; in YAML-mode dashboards add it as a module resource yourself). A card
  embeds one VMS screen through the add-on's Ingress page, so it needs no secret, creates no entity and cannot bypass
  a VMS role — the viewer is the Home Assistant user, exactly as in the sidebar panel.

  ```yaml
  type: custom:smplwise-card
  view: camera          # camera | map | events | health | wall
  camera: <camera id>   # for view: camera — the id in the VMS camera page URL
  floor: <floor id>     # for view: map
  height: 360
  title: כניסה ראשית
  ```

  Optional keys: `addon` (the add-on slug, default `0b8c26d5_smplwise_vms`) and `ingress_url` for a user whose
  Home Assistant account may not read add-on info. The card creates the Ingress session itself and keeps it
  alive while the dashboard is open. Screens inside the card open with `embed=1`, i.e. without the shell chrome.

## Remote access (SmplWise Arx)

CR-008 MVP. With the add-on option `remote_access: true`, `https://<your Arx hostname>/arx/` opens the product
directly (not the HA UI) with its own sign-in page. The Cloudflare side (a token-managed tunnel with a `/arx` path
route to `http://<add-on host>:8099` above the plain HA route) is described step by step in
`docs/operations/ARX_CLOUDFLARE_GUIDE_HE.md`. The add-on needs no `ports:` mapping; the tunnel reaches it on the
Supervisor network.

- **Sign-in.** Your Home Assistant username and password, then the MFA code when your HA account has one. The page
  talks to Home Assistant's own login endpoints on the same hostname; the password never reaches the add-on, and HA
  counts failed attempts and raises its usual notification. HA lists the sign-in as the client `…/arx/` under
  Profile › Security › Refresh tokens - deleting it there signs that browser out of Arx within a minute.
- **Who may sign in.** הגדרות › גישה מרחוק › "מי רשאי להיכנס מרחוק": by default only users whose personal flag is
  on (משתמשים והרשאות › the user › "גישה מרחוק"); alternatively every HA user who holds any Arx role. Everyone else
  gets "הגישה מרחוק לא הופעלה עבור המשתמש שלך". Turning a flag off ends that user's remote sessions at once.
  Roles and scopes are exactly the ones the user has through Ingress (the same HA user id). The first system
  administrator is still granted only through Ingress (`bootstrap_admin_username` never applies remotely).
- **Staying signed in.** `remote.session`: 90 days rolling (HA's refresh token, like the Companion app; the
  default), until the browser closes, or 90 days with an idle lock (`remote.idle_lock_minutes`, default 720).
  Optional: require HA MFA for users holding administrative permissions (`remote.require_mfa_admin`, off).
- **WisKey.** The sign-in also signs the browser in to Home Assistant on the same hostname (HA's `hassTokens`), so
  the embedded WisKey panel opens without a second login. That browser is then signed in to the HA UI at `/` as the
  same user too; signing out of Arx signs it out of both.
- **Video.** Remotely every live player starts with `remote.default_profile` (main) over **WebRTC** - the media goes
  straight between the browser and go2rtc, not through the tunnel. If WebRTC fails - it does not connect, or video
  bytes arrive but no frame decodes within the stream's key-frame interval plus a margin (a slow link without any
  bytes yet waits up to 30 s) - the player falls back by `remote.mse_fallback`: on (default) → the same profile over
  MSE through the tunnel, announced on the picture; off → the other profile over WebRTC (announced), and when that
  fails too, "הזרם הראשי אינו ניתן לפענוח ב-WebRTC - ראה הגדרות › וידאו" - never MSE. With go2rtc down the player
  says "שרת הווידאו אינו זמין" and retries. A badge on the picture shows what is tried ("מנסה main·WebRTC…") and,
  once it plays, what plays (`main·WebRTC`, `sub·WebRTC`, `main·MSE`). The camera wall and map tiles keep their own
  profile (the wall's `media.wall_profile`, default sub) under the same rule - an owner decision still to confirm.
  The LAN / Ingress player is unchanged.
- **Codec check.** Browsers decode H.264 over WebRTC, but not H.265 (most browsers), MJPEG, or H.264 with B-frames or
  SVC. The camera discovery (start-up, every 10 minutes, "Sync cameras") reads each camera's main and sub encoding
  from the NVR (`GET /ISAPI/Streaming/channels`, read-only) into the camera registry; a stream known not to play over
  WebRTC is skipped remotely (straight to the fallback); a reading from a recording track alone never counts as
  "plays". On the pilot lab seven of ten cameras have an H.264 main stream with **SVC on** (their sub streams: H.264
  without SVC) and three are H.265 in both streams, and WebRTC decoded only the sub profile - turning SVC off on the
  main stream (and H.265 → H.264) is the first thing to try. Where it shows: הגדרות › גישה מרחוק (a read-only summary line with a link), the health report card
  "וידאו ב־WebRTC" (the cameras and a Hebrew hint each, e.g. "הזרם הראשי של X מקודד H.265 - לא יתנגן ב-WebRTC;
  לשינוי: NVR → Encoding → Main stream → H.264, B-frames off"; with a Hikvision model from deviceInfo the hint names the
  NVR web menu, Configuration → Video/Audio → Video - not yet verified on the lab NVR), the camera's capability row,
  the setup wizard's NVR step, and counts in `/health` (`video_codecs`). The card warns only while `remote_access` is
  on and remote viewers get the main stream first. The add-on never changes the NVR's encoding itself.
- **Security.** The `/arx` channel never accepts Ingress identity headers (they are dropped), answers 404 while the
  option is off, sends a strict CSP (`frame-ancestors 'self'`), `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy`
  and `Permissions-Policy`, and keeps its session in an `HttpOnly; Secure; SameSite=Strict; Path=/arx/` cookie that is
  re-issued with every token refresh (at most 30 minutes old; the previous one ends at once). A state-changing
  request that carries that cookie must come from an Arx page on the same origin (`Sec-Fetch-Site: same-origin`, or a
  matching `Origin`), otherwise it is refused (`csrf_refused`, audited). The cookie cannot use the `__Host-` prefix
  (that needs `Path=/`, which would send it to HA's pages too), so a sibling sub-domain of the same zone could plant a
  cookie of the same name; that only ever signs the victim in as someone else's session, never exposes the real one
  - keep untrusted hosts off the Arx zone (CR-008 D11). Sessions are re-checked against HA every minute
  while in use. Sign-in attempts are rate-limited per address and per user, and every sign-in, refusal, revocation
  and sign-out is in the audit log (`auth.remote_session.*`; addresses and ids, never tokens).
- **Home Assistant settings.** Cloudflared requires HA's `http` `use_x_forwarded_for` with `trusted_proxies`
  `172.30.33.0/24`; that also lets HA see the real address behind Arx's token checks. HA bans no address by default;
  a `login_attempts_threshold` (HA → Settings → System → Network, or `http:` in configuration.yaml) makes HA ban an
  address after that many failures - for HA and Arx alike, until it is removed from `ip_bans.yaml`. That is an HA
  decision (CR-008 D9), not an Arx setting.
- **Limits.** Remote sessions live in memory: after an add-on restart the browser re-establishes its session
  silently from its HA token. Native-app push, the installable app and Cloudflare Access are later phases.

### Remote-access hardening (CR-008 P2)

- **Sessions list.** הגדרות › גישה מרחוק › "כניסות פעילות מרחוק" lists every active remote sign-in (one row per
  browser or client; a system administrator sees everyone's, anyone else their own): the browser family and system,
  the country (Cloudflare's `CF-IPCountry`) or the last address masked to /24 (IPv6 /48), the first sign-in, the last
  activity, cookie (a browser) or bearer (a client sending its HA token on every request), live streams, and "המכשיר
  הזה" for the current one. The id shown is a hash, never the cookie. The avatar menu has the same list for the user
  ("הסשנים שלי") with "התנתק מכל המקומות". API: `GET auth/sessions?scope=own|all`, `DELETE auth/sessions/{id}`,
  `DELETE auth/sessions[?user_id=]`.
- **What ending a sign-in does.** Its sessions end, their WebSockets (live video, events, the access channel) close
  before the answer, and the sign-in cannot come back: the refresh-token id its access tokens carry is recorded
  (hashed, table `remote_revoked_chains`, kept a year) and a re-exchange answers `remote_session_revoked`; the browser
  then shows the sign-in page ("הכניסה במכשיר הזה נותקה") and revokes its own refresh token. When users end their OWN
  sign-ins, the add-on also deletes those refresh tokens at Home Assistant (`auth/delete_refresh_token` with the user's
  own token, best effort, 8 seconds at most) - but only the ones HA lists as normal sign-ins of the Arx client
  (`https://<host><remote_path>/`); a long-lived access token or a sign-in of another app used with Arx is never
  deleted at HA - the same browsers are signed out of HA at `/` too. An administrator's revoke ends the Arx
  access only; the user's HA sign-in is theirs. Every revoke is audited (`auth.remote_session.revoked`, reason
  `signed_out_everywhere` / `revoked_by_user` / `revoked_by_admin` / `revoked_all_by_admin`).
- **Bearer clients** (an API client, the future native app) get a session of their own per sign-in: listed, revocable,
  re-checked against HA every minute like a browser's, with their WebSockets closed on revoke; their actions are
  audited with `via: bearer`.
- **Per-user flag.** משתמשים והרשאות shows for each user the flag, the last remote sign-in and the active remote
  sign-ins; switching the flag off while sign-ins are active first says how many will close (under
  `remote.policy = flag` they close at once, WebSockets included).
- **Audit filters.** The audit screen filters by channel (local / remote / remote with a bearer token) and has two
  quick views: "כניסות מרחוק" (every `auth.remote_*` row) and "סירובים מרחוק" (every refusal on the remote channel:
  `remote_not_allowed`, `csrf_refused`, the rate limits, a revoked sign-in, the live-stream cap). API: `GET audit`
  with `channel=local|remote|bearer` and `view=remote_sign_ins|remote_refusals`.
- **Live streams per sign-in.** `remote.max_live_streams` (default 16, 1-128; 4 before the 11-camera wall hotfix - a value an administrator saved is kept): the next live start of the same remote
  sign-in is refused - `GET media/live/{id}` answers 429 `remote_live_cap` with a Hebrew message, the live socket
  sends the message (with `max`) and closes 4429; the player shows it as a cap (no retry, no ladder), the wall shows the tiles beyond the cap as snapshots and streams only the tiles in view. `remote.wall_profile` (sub / main) is the wall's stream on the remote channel; each device can switch it on the wall. `media.max_live_sessions` still caps the whole installation. `/health` (system
  administrators) shows `remote`: sessions by kind, sign-ins, users, sockets, remote live streams and the cap.
- **Content-Security-Policy.** The enforced policy is unchanged (`script-src 'self'`, no inline script). A stricter one
  - no inline `<style>` elements (`style-src-elem 'self'`; inline style attributes stay allowed for Lit) - is sent as
  `Content-Security-Policy-Report-Only`. Both report to `POST <remote_path>/api/v1/csp-report` (`report-to` with
  `Reporting-Endpoints`, and `report-uri` for Firefox / Safari). The endpoint is unauthenticated by nature and
  therefore remote-only, rate-limited (30 per minute per address, 300 per minute in total), bounded (16 KB a body, 20
  reports a batch) and keeps counters only: disposition, directive and blocked origin (scheme + host or a keyword),
  never a page URL, sample or path, at most 200 rows (the rest counts as "other"). הגדרות › גישה מרחוק › "מדיניות
  אבטחת תוכן (CSP)" shows the counters; after reviewing them the owner switches "אכוף את המדיניות המחמירה"
  (`remote.csp_enforce`), which takes effect on the next response. Reports from unknown origins are usually browser
  extensions. A route's own CSP (e.g. `sandbox` on evidence files) is kept next to the channel's.
- **Rate limits, in one place.** Arx: the session exchange 10 per minute and 50 per hour per address, 20 per minute and
  200 per hour per user (bearer requests are validated under the same limits); sign-out per address; CSP reports as
  above. Home Assistant: its own failed-login accounting and optional `login_attempts_threshold` (see above - it bans the
  address for HA and Arx alike). Cloudflare (optional, recommended): a rate-limiting rule on `/auth/login_flow*`,
  `/auth/token` and `/arx/api/v1/auth/session`, e.g. 20 requests per minute per address, action "block" for 10
  minutes; Cloudflare Access on `/arx` stays a later option (D3).
- **Pen-test checklist.** `docs/operations/ARX_REMOTE_PENTEST_HE.md`: the attack paths the two security reviews listed
  as untested on a real deployment, each with the exact request and the expected result.

## Frigate recorders (CR-029)

Besides Hikvision, Arx can connect to a **Frigate** recorder (version 0.18 or newer). Everything here is off until you switch it on.

- **Enabling.** Add-on option `frigate_enabled: true`, save, restart the add-on; then add the recorder in הגדרות › חיבורים.
  Without the option the Frigate type is listed as "coming soon" and nothing changes.
- **Read views (always read-only).** Camera import, the review screen (alert / detection / motion layers, per-user "reviewed",
  the tracked-object timeline; permission `analytics.review`, operator and above), recording coverage and playback,
  refreshing still tiles, health rows, and notifications from alerts only. Reads go through a closed allow-list of Frigate
  routes.
- **Write classes (off per recorder).** Six classes, each with its own switch per recorder and its own permission, held by
  system and site administrators: one-camera analytics switches (`analytics.control`), recording / snapshots / camera on-off
  (`analytics.record_control`), profile and alarm-to-profile mapping (`analytics.profile`), the reviewed mirror and the event
  retain flag / sub-label (`analytics.events`), and PTZ. Every write is read - write once - read back; it lands in a change log
  with undo, recording / profile / PTZ ask for confirmation per action, and there are no retries or queues. PTZ is held back by a
  code flag in this build and cannot be switched on.
- **First supervised write.** The writes were tested only against an in-process fake. The first write of each class on a real
  Frigate has not happened yet; do it deliberately, on one camera, with someone watching, before relying on a class.
- **Backup.** The write-class approvals, the change log, the profile mapping and the per-user reviewed state are in the Arx
  backup; the review items and sync state are re-read from Frigate. A restore never touches Frigate.

## Optional second factor (TOTP)

An optional second factor for **new remote sign-ins** (the `/arx` channel), using standard 6-digit codes from an authenticator app.

- **Off by default and optional.** Nothing changes for a user until they enrol (user menu › my account › second factor). The
  policy is under הגדרות › גישה מרחוק: `optional` (default) or `admins`, which refuses a remote sign-in of an administrator who
  has no factor - enrol every administrator before switching it.
- **What it protects.** A new remote sign-in of an enrolled user needs the password and a current code; a code is accepted once;
  five wrong codes lock the sign-in for a while; the secret is stored encrypted; enabling the factor ends the user's other remote
  sign-ins. Token-based clients (a client that signs in with a Home Assistant access token) are held to the same rule over HTTP
  and the live WebSocket connection since 2.2.1 (setting `security.second_factor_bearer`, default `enforce`; `off` restores the
  2.2.0 behaviour and audits each skipped check). 2.2.0 did not apply the factor on that path.
- **What it does not cover.** The local panel (Ingress) channel; a sign-in that is already open; step-up confirmation of
  individual sensitive actions (a later slice). There are no recovery codes: a user who lost the app is reset by an
  administrator (הגדרות › users › the user; audited; an administrator cannot reset their own factor). It was tested with a
  test system and software code generation, not with a physical authenticator app scanning the QR code.

## Voice announcements

Speak a typed line (up to 200 characters, markup stripped) through allowed speakers, chosen by room or by speaker, using the
platform's text-to-speech. Set up in הגדרות › מולטימדיה › voice announcements, or used as a rule action.

- **Off by default.** Until an administrator picks the engine, ticks the allowed speakers, tests one and switches it on, nothing
  can be spoken. Permission `media.announce` (site and system administrators). A rule re-checks the permission of whoever saved
  it on every run.
- **Limits.** A per-minute cap for the installation (default 6) and a short cooldown per room and per speaker; every attempt,
  including refused ones, is in the history and the audit log.
- **Tested** with fakes only; no real speaker has been spoken to.

## Plan DXF export and signed plan package

The plan editor's export row offers: **DXF** (R2018, `SW_*` layers, metres when the plan is calibrated), a **signed package**
(Ed25519 signature over a SHA-256 manifest, with the original plan file when it is at most 16 MB) and **package import**.

- Import shows a dry-run preview first, then replaces or merges, and only ever creates a **draft**. A package signed by another
  installation (or by a retired key) needs an explicit trust confirmation already at the preview. Hostile archives are rejected
  (size, shape and depth limits; one import at a time per user and a per-user rate).
- Both exports carry only the anchors the caller may see.
- DXF export has not been checked for Hebrew text ordering in commercial CAD programs. Nothing to switch on.

## Phone app push and the relay (CR-027)

The SmplWise Arx phone apps register with this installation (`presence/devices`) and receive push notifications through the
SmplWise **push relay** (`services/push-relay/`, a small Cloudflare Worker run by SmplWise); the contract is
`docs/api/mobile-presence-contract.md` (v2).

- **Options.** `push_relay_url` (see Installation) and the push relay key in הגדרות › חיבורים › סודות. Empty = the "אפליקציה" channel plans nothing.
- **What travels.** The relay sees an opaque token, a category and a notification id, never the text: the app fetches the text
  from this installation with its own device token. Registration returns this installation's `server_id` and a `relay_url` (so
  one app can serve several installations and the relay can move without an app update). Registration at the relay is
  idempotent per phone, one relay token is one phone, a `server_id` belongs to the first server key that claims it, and a
  critical category is never muted. Cross-site refusals carry a machine-readable reason.
- **Limits.** The relay Worker is written and tested locally but is **not deployed**, and has never run against real APNs / FCM:
  until the owner deploys it with its own secrets, no push reaches a phone. The apps adopt contract v2 in their next build.


### Phone app push without Google (UnifiedPush, ANDROID-PUSH-2550)

For Android phones without Google Play services (no FCM), the app can receive the same notifications through **UnifiedPush**: a
distributor app on the phone (ntfy, Sunup, NextPush ...) keeps one connection to a push server, and this installation sends an end-to-end
encrypted Web Push message (RFC 8291, signed with the installation's VAPID key - the one the browsers' push uses) to the endpoint the app
registered. No Google, Apple or SmplWise relay account is involved.

- **Option.** `unifiedpush_servers`: the push servers the app may register endpoints on (host names, comma separated, optional
  `:port`). Empty = off: registrations are refused (`unifiedpush_off`) and the app is told so in its configuration. Only an https
  endpoint whose host (and port) is exactly on the list is ever called; IP addresses are not accepted; redirects are never followed.
- **What travels.** The push server sees an encrypted blob of about 200 bytes, its time and its size - never the text. The app
  decrypts a message id and fetches the text from this installation with its device token, as after a relay push.
- **Health.** `GET notify/stats` member `app_unifiedpush`: `off` / `invalid` (no entry is a valid host name) / `ok`, with counters;
  never a host name.
- **Limits.** Not run against a real push server or a real phone yet; the Arx Android app has no UnifiedPush connector yet (the app
  team adds it per `docs/api/mobile-presence-contract.md` section 7.4). Delivery while the phone sleeps depends on the distributor
  app (battery optimisation exemption per phone brand). Public push servers have rate limits; a site with many phones should run its own.
- **Owner steps (off until done).** (1) Pick a push server: a self-hosted ntfy reachable over https (for example through the same
  Cloudflare tunnel) is recommended; the public ntfy.sh needs no account, but a third party then sees the timing and rate limits apply.
  (2) Put its host name in the add-on option `unifiedpush_servers` (no `https://`, no IP address; commas between several; an optional
  `:port`), save, and restart the add-on (Home Assistant itself needs no restart). `GET notify/stats` then reports `app_unifiedpush`
  `ok`. (3) On each phone install a distributor (ntfy from F-Droid is recommended), exempt it from battery optimisation and sign in to
  an Arx app version that has the connector (not released yet); the app registers itself. (4) To turn it off, empty the option and
  restart the add-on: registrations are kept and count no failure, and nothing is sent.
## Android app download and the bundled APK

The remote sign-in page can offer one quiet download link (with version and SHA-256), only on Android devices outside the app.

- **Bundled APK.** A signed APK can be bundled in the add-on image (`/app/downloads`, served from `auth/app-download/file`,
  rate-limited per client address). It is staged at release time by `scripts/stage_apk.py` (`docs/release/RELEASE_PACKAGE_V1.md`)
  and never committed to git. **The 2.2.1 image carries no APK**, so nothing is offered from the image.
- **External address.** An administrator can instead set an https address (הגדרות › גישה מרחוק › Android app download); it
  wins over the bundled file and the built-in default only when its version label is the same or newer. An older or unlabelled
  saved address is not offered, and the settings card says which version is offered instead.
- **Built-in default (2.61).** With no saved address and no staged APK the page offers the signed release app 2.1.2 published as
  a GitHub release asset (version, size and SHA-256 shown; the constants live in services/app_download.py, BUILTIN_DEFAULT).
  The browser follows the link itself; the add-on never fetches it, so the SHA-256 shown is for the user to check.
- **Signature.** 2.1.1 and later are signed with a new release key: only a phone with 2.0.x must uninstall it first; 2.1.1 and later
  update in place. scripts/stage_apk.py pins that certificate and checks --version against the APK's own versionName.
- **Switch (2.61).** "Offer the app download on the sign-in page" (`app.android_offer`, Settings › Remote access, on by default,
  system.configure, audited): off = the page offers no app at all - not the built-in default, the bundled file or a saved address
  (`auth/app-download` answers `{"android": null}` and `auth/app-download/file` answers 404).

## Service management: tickets and handler links (CR-038)

Hebrew name in the product: **ניהול השירות**; an item is a **בקשת שירות** (plural **בקשות שירות**). The name is configurable
(Settings, decision D33, permission `tickets.configure`); internal identifiers stay `tickets`. Specification:
`docs/changes/CR-038-TICKETS-MODULE.md`; per-slice notes `docs/changes/CR-038-*-NOTES.md`; Hebrew guide
`docs/user-guide/he/46-tickets_HE.md` (installer part and manager part). Status of this section: written from the slice notes,
not from a running system. Every statement about `ha-whatsapp`, the tunnel, real phones and the Linux image is **UNVERIFIED**
until the live checks of `private/planning/TICKETS_WHATSAPP_LIVE_CHECKS_HE.md` and an owner-approved tunnel test have run.
Slices 3, 6, 6b, 7 and 9 live on their own branches at the time of writing; the features below marked with those slices exist only
in a build that contains them.

- **Off by default.** `tickets.enabled` is false; while off, every `/api/v1/tickets*` route answers a uniform 404
  `feature_disabled` (only `GET /tickets/module` answers) and the area is hidden. The switch is a product setting
  (`system.configure`, audited). Nothing below happens until it is on.
- **Internal tickets** (slices 1-2): departments with manager and member roles, categories, four priorities, a per-department SLA
  grid (empty cell = off), opening templates, saved views. Visibility is decided in one function (`access.visible`): module on, then
  `tickets.view` where the ticket lies, then department membership / `tickets.all_departments` / creator / current internal assignee.
- **Permissions.** `tickets.view`, `tickets.create`, `tickets.manage`, and the sensitive `tickets.external` (send to an outside
  contact), `tickets.all_departments`, `tickets.configure`; installation-level `messaging.accounts.manage` (sensitive: map WhatsApp
  accounts to uses; `system.configure` holders see the mapping read-only). Six single-permission built-in roles `tickets_<name>` allow
  giving one permission to one person through an ordinary binding. The cost permissions `tickets.costs.view` and `tickets.costs`
  belong to slice 9 (cost claims).
- **Handler links** (slice 4). Assigning a ticket to an outside contact or vendor mints a link (192-bit token in the URL
  **fragment**, stored only as a hash). Durations (settings `links.*`, department overrides): sliding window 14 days (1-90), hard
  cap 90 days (7-365, never below the sliding window), read-only grace after close 24 hours (0-168). The expiry slides on the
  handler's actions, a resend and a reminder, never on an open. Reassign, return, "not mine", manual revoke, contact change and key
  rotation revoke at once. Lowering a cap pulls live links in. Forwarding a plain link is the expected use; the manager sees opens
  from distinct devices.
- **Verification code (option B)** (slice 7). Per contact or per assignment (raise only). Six digits, sent as a separate message;
  defaults: valid 10 minutes, 5 wrong codes lock that link generation for 30 minutes (`code.ttl_min` 1-30, `code.max_attempts` 3-10,
  `code.lock_min` 5-240). Channel rule D6: the code never travels on the same channel as a link that went by e-mail; a code-protected
  assignment that cannot deliver its code on another channel is refused (409 `code_channel_unavailable`). It protects against a
  forwarded message, not against whoever holds the contact's phone.
- **Message channel** (slices 5a-5b). Outbox with per-account pacing, vendor send hours (default 07:00-21:00 in `time.zone`, no
  window across midnight; department override; "send now" needs `tickets.external`), retries (4 attempts within 30 minutes),
  `unknown` outcomes never retried, e-mail fallback with a redeem link, and the manual "copy link" path. **The master switch
  `tickets.settings.whatsapp.enabled` is off by default**: until an administrator turns it on, nothing leaves on WhatsApp. Buttons
  are off by default; the reply window default is 72 hours (1-336). Message templates are per purpose x language x department
  (he/en/ar/ru; the Arabic and Russian starter texts still need a native speaker's review).
- **WhatsApp accounts per use** (Settings, tab "ערוץ ההודעות", `#/system/messaging-accounts`). Accounts are discovered read-only from
  the entity mirror (platform `whatsapp`, grouped by config entry) or typed manually; only the last four digits are kept. Uses
  (ticket messages, verification codes, per-department overrides) are mapped to accounts; the verification-code use follows the
  message use by default. A change that moves queued messages asks for confirmation. A mapped account that disappears is marked
  `missing` and is never silently re-routed. The per-account test send (holders of `messaging.accounts.manage`, local sessions only)
  sends one fixed text to a typed number after a confirm, at most 5 per hour per account; it works while the master switch
  "שליחה בוואטסאפ" (default off) is still off. An inbound event without `entry_id` is ignored (`account_unknown`, no content)
  while more than one account is linked.
- **Replies.** Inbound replies are advisory: forward-only to "received" / "in progress", or a note marked "via WhatsApp (unverified
  sender)"; never done, close or return. Unmatched replies wait in a queue where a manager claims one before its text is shown. The
  module subscribes to `whatsapp_message_received` / `whatsapp_button_pressed` only while the module is on, the switch is on and a
  ticket use is mapped.
- **Board and table** (slices 6-6b). SLA monitor (unassigned, overdue, link not opened, acknowledge, stuck, waiting) with a reminder
  ladder and manager alert, automatic close of "done" tickets after N days (department setting), CR-018 sources under the category
  `tickets`, manager board `#/tickets/board`, table view with sort, filters, bulk actions (1-50 items), saved views and CSV export
  (5,000 rows, one a minute per user). The phone-app category list needs the push relay Worker redeployed to know the new category.
- **Cost claims** (slice 9). Vendor claims after "done": required / optional / off per assignment, one approver, immutable
  revisions, 7-year retention, a required claim blocks closing unless overridden with a reason. The report screen and the Settings
  section of the cost document were not built according to the slice-9 notes.

### Installing the public handler page

1. Add-on option `tickets_public` (default off) starts a separate listener on container port **18093/tcp**. The port is declared
   but **must stay unmapped on the host**; only the tunnel reaches it. The page bundle is served from `www-public`, never from `www`.
2. Create a hostname dedicated to the page (the specification calls it the `t-*` host) and route it through the tunnel to the
   add-on's port 18093. Set `originRequest.keepAliveTimeout` **below 5 seconds** (for example 4) and
   `originRequest.keepAliveConnections` **at most 8**. UNVERIFIED on a real tunnel: reachability of a second container port, the
   source address cloudflared connects from, whether Cloudflare streams request bodies.
3. In Settings, the module's "דף המטפלים" card: the public address (https, port 443 only), trusted proxies and the client-address
   header (`cf-connecting-ip` by default). Run the **address probe** ("verify the peer"): it must report that the listener saw the
   probe and that the client address came from the trusted header. The probe works only while the module is on.
4. **Cloudflare, required:** a rate-limiting rule on `/t/api/*`, and every script-injecting feature off for that hostname (Rocket
   Loader, e-mail obfuscation, Bot Fight Mode and similar): the page runs under `script-src 'self'; style-src 'self'` with no inline
   code.
   **Path prefix (2.5.8, TK255).** The public address is `https://<host>`; the listener serves ITSELF under one path segment, the
   setting `public.path_prefix` (default `support`; single segment, `[a-z0-9_-]`, 2-32 characters, not a reserved word such as `api`,
   `assets`, `arx`; `t` selects the old form). Vendor links are built as `<host>/<prefix>/#<token>` (e-mail: `<host>/<prefix>/r/<rid>`).
   Cloudflare needs ONE tunnel route on the dedicated hostname of step 2 (an empty path: that hostname carries nothing else) ->
   `http://<add-on host>:18093`, and NO Rewrite/Transform rule. 2.73 (PUBLIC-ORIGIN-SPLIT-2730): never put the public pages on the
   hostname of Home Assistant or of the remote channel (`/arx`) - one hostname is one browser origin, and the separate port isolates
   nothing a browser sees; while the residents' gate is open the health report warns ("Public pages hostname") when no public address
   is set or the hostnames are shared. 2.74 (COOKIE-HOST-PREFIX-PUBLIC-2740): the residents' gate and the vendor portal cookies are
   `__Host-arx_res` / `__Host-arx_vp` (Secure, Path=/, no Domain), so a sibling hostname of the same zone can neither plant nor
   shadow them; browsers holding the former `__Secure-` cookies move on their next visit without signing in again.
   Steps: `docs/ops/CLOUDFLARE_SETUP_HE.md`, `docs/ops/TENANTS_GATE_SETUP_HE.md`. Only the exact known routes under the prefix are served; every other path (the bare
   `/support`, another letter case, `//`, `/../`, `%2e`, `%2f`, a backslash) gets the same uniform 404 and nothing is ever redirected.
   Links sent before (`/t/...`) keep working while `public.legacy_t_paths` is on (default on; needs the old `^/t(/.*)?$` route too).
   An address saved since 2.5.4 with its own prefix (`https://host/support`) keeps working: the address's path wins over the setting.
   UPGRADE RULE: an installation already running with an address WITHOUT a path and no saved `public.path_prefix` is pinned to `t`
   once, at the first start of this build, so its links do not change; fresh installations default to `support`. To move to
   `/support`: first add the Cloudflare route `^/support(/.*)?$`, then change the page path. Changing the path while live links exist
   needs `public.confirm_live_links=true` in the PUT (409 `confirm_live_links` otherwise); afterwards only the `/t/` spelling of
   links already sent keeps working (and only while `public.legacy_t_paths` is on); links under the previous prefix stop.
   UNVERIFIED against a real Cloudflare tunnel until the address probe passes on the owner's setup.
5. **Home Assistant recorder, required:** exclude the `whatsapp_message_*` events and the integration's "last message" sensor from
   the recorder (they carry message text and a recipient); see the Hebrew guide for the YAML. The exact entity id of that sensor is
   UNVERIFIED. Arx's own entity mirror may still receive that sensor until the live check shows what it contains (slice 5a,
   UNVERIFIED; no exclusion from the mirror was built).
6. **Backups.** The add-on backup holds `/data`, including the module key (`secrets/tickets_key.*`) and the database: whoever holds
   an HA backup can derive every live link token. Treat HA backups like the HA administrator password. Project backups never carry
   the module settings, the WhatsApp mapping or `secrets/`; a restore without `secrets/` leaves existing links unusable (the health
   state shows an error) and the module never creates a replacement key while links depend on one.
7. **Pairing and the 14-day rule** (`ha-whatsapp`, an unofficial client): use a dedicated number, pair it in Home Assistant, and keep
   the phone connecting at least every 14 days, otherwise all linked devices are logged out and the account turns `disconnected`.
8. Key rotation exists as an API (`POST /tickets/key/rotate`, `system.configure` plus confirmation) and has no Settings button yet;
   `GET /tickets/health` (`system.configure`) reports the listener, rate-limit trips and the key state.

Security review of the public surface: `docs/security/TICKETS_PUBLIC_SURFACE_REVIEW_CHECKLIST.md` (a checklist only; no review has
been recorded). Upstream watch: `ha-whatsapp` in `management/upstream_watch.json`.

## Security boundaries checked by tests

- Permissions are evaluated per resource on the server: a camera is reachable only through a floor the user may
  see or an installation-wide grant, and an explicit deny on a floor is final even for installation-wide users.
  Every refusal is written to the audit log with its reason; audit rows are kept for a year.
- Uploads are judged by content, not by name or declared type; SVG is refused; the size cap applies while the
  file streams; a corrupt PDF is a client error. File routes refuse path traversal. No API route accepts a URL
  to fetch, the browser only receives relative media paths, and signed bridge messages cannot be replayed,
  forged, tampered with or reused after their window.

## Limits in this build

- Uploads: PDF/PNG/JPG up to 40 MB, PDF up to 20 pages; SVG and DWG are rejected (DXF is accepted through the DXF card, see below).
- PDF rasterization runs in a separate process (pdftoppm) with a 30 s limit.
- Evidence bundles are signed: manifest.sig.json holds an Ed25519 signature over manifest.json by the
  installation's active key (public key and key id embedded). Verify in the case page or offline with
  `python scripts/verify_bundle.py bundle.zip --keyring keyring.json`; the result separates "signed by a key of
  this installation" (active or retired), "signed by an unknown key" (integrity only) and "unsigned" (older
  bundles). The private key lives only in /data/keys (mode 0600) and is never backed up; הגדרות → אחסון shows the
  active key and rotates it (system.configure, audited), keeping retired public keys for older bundles. A valid
  signature proves the bundle did not change since export — not that the footage is authentic at capture, and
  it is no statement of legal admissibility.
- Semantic search (חקירה › חיפוש AI): a free question becomes the event centre's filters through a local
  baseline — object class from the device's detection target, places by catalogue name within your scope, a time
  window in the site zone — with the interpretation shown as chips, unsupported terms (colour, appearance) named
  with the reason, and every result labelled exact / partial with its basis. Results are metadata matches, never
  identity evidence. Settings `ai.provider` (none / local), `ai.privacy_ack`, `ai.budget_daily` hold the contract
  for an external analysis provider; none is bundled and `external` is refused.
- DXF plans: the import wizard also takes .dxf files (content-sniffed). The drawing is inspected (units, layers,
  entity counts, unsupported types) and rendered from the geometric entities only; text, hatches, dimensions and
  3D entities are counted and reported as a partial conversion. Choose layers and units on the DXF card; a version
  made from a drawing with known units gets its scale automatically. DWG must be converted to DXF first.
- Capability facts (camera page, read-only): PTZ (supported / unsupported / unknown, with the device's reason),
  the preset list and two-way audio (available / disabled / unsupported / unknown) exactly as the NVR reports them.
  PTZ moves, preset recall and talk are device writes and are not offered in the pilot; no control is simulated.
- Detection zones (camera page, read-only): the motion grid, privacy-mask regions, intrusion regions and
  line-crossing lines exactly as the NVR holds them for that channel (ISAPI GET only, cached for a minute), drawn
  over the snapshot with layer toggles. They are polygons in the camera image, not rooms on the plan; the overlay
  is not an NVR mask and protects no recording; nothing is written to the device (no write route in the pilot).
- Playback: 1×, slow motion ×0.5 / ×0.25 and frame stepping (T066) on the MSE path — the relay delivers the NVR
  stream in real time, so the buffer is consumed slower or stepped through and the shown time stays the source
  time; faster speeds are disabled with the reason (they need a source that sends faster than real time);
  in a synchronized group only 1×; up to four cameras side by side on one master clock (the median rendered time of the playing
  tiles) with the drift of every tile measured against it (p95 over the last 40 samples, quality on the stamp, reported on the group); a tile out by
  more than 2 s is re-seeked alone, never the whole group. Still best effort: no verified PTS↔UTC anchor; events are
  not drawn on the timeline yet. Export trims at key frames (the start may be a few seconds early). PTZ and two-way audio are not exposed until the
  capability is verified per camera.
- Home Assistant actions: only the allow-listed services above, no arguments yet (brightness, position);
  entity widgets are generic (state, unit, last change); scripts/scenes run but report "unknown" if HA
  keeps no state to observe.
- Not yet verified (2.2.1): the first supervised write of each Frigate write class on a real Frigate, a Frigate viewer-role
  account, Frigate clip export and HLS time anchors; PTZ (Frigate) stays disabled in the code; the push relay is not deployed
  and has never run against real APNs / FCM; the bundled Android APK is not staged (the current Android build is a debug
  build until a signed release exists); the second factor and announcements were tested with fakes (no physical authenticator
  app, no real speaker); DXF Hebrew ordering in commercial CAD programs is unchecked.
- Live video needs a browser with H.264 support (Chrome, Edge, Safari, Firefox on desktop); Playwright's
  bundled Chromium has none, so the evidence suites run with `SW_CHROME=1`.

## Troubleshooting

- The pill in the top bar is the first signal: green = everything the add-on can see is working, amber =
  something needs attention (named in the tooltip), red = a failure, and then a banner under the top bar
  names it on every screen. Click the pill to open the health cards.
- Start at הגדרות → בריאות ועבודות: every subsystem has its own card and status (green = working, amber =
  not configured or waiting, red = failing with the reason), plus the storage the add-on uses and the last
  backup. "בדוק עכשיו" probes the NVR and go2rtc again.

- "Home Assistant לא העביר זהות משתמש": the Supervisor did not send the `X-Remote-User-*` headers.
  Update Supervisor/Core; the add-on refuses to guess an identity.
- "אין הרשאה": your HA user has no VMS role yet — ask the system administrator (bootstrap user).
- Logs: the add-on **Log** tab; set `log_level: debug` for request-level detail (never prints secrets).

## Saved views (0.1.51)

לייב › תצוגות שמורות keeps named camera sets with a layout. A personal view belongs to the user who made it;
a shared view is visible to every signed-in user and can be created by a site administrator or a system
administrator (`rbac.assign`). Every camera in a view must be one the creator may watch live, and a reader who
may not watch one of the cameras sees the view without it. "פתח" opens the cameras on the live wall; "קיוסק"
opens `#/kiosk/all?cameras=…&cols=…&rows=…` in a new tab (the kiosk pages through the cameras, cols × rows at a
time). Views travel with the project backup.

## Entity actions and risk classes (0.1.52, T040)

Actions on Home Assistant entities run through the SMPLWISE Bridge integration in the acting user's own HA
identity; Home Assistant's own permissions decide last. The add-on allow-lists the services and validates the
arguments first:

| Domain | Actions | Risk |
|---|---|---|
| light, switch, fan, input_boolean, vacuum | on / off (brightness or speed for light / fan), start / return to base | routine |
| climate | operating mode (from the entity's modes), off, target temperature 5–35 ° (confirmed from the `temperature` attribute), fan mode (from the entity's fan modes) | routine |
| fan | speed 0–100 % (confirmed from `percentage` within the fan's own step) | routine |
| media_player | on / off, play, pause, stop, volume 0–100 %, mute | routine |
| number, input_number, select, input_select | set a value / choose an option (the expected state is the value) | routine |
| cover | open / close / set position (one physical movement: all three need the confirmation; the position is confirmed from `current_position`; stop is routine and never gated) | attention — confirmation |
| button, script, scene, siren | press / run / activate / on | attention — confirmation |
| alarm_control_panel | arm home / arm away | attention — confirmation |
| lock | unlock | sensitive — confirmation + `door.unlock` grant |
| alarm_control_panel | disarm | sensitive — confirmation + `alarm.disarm` grant |

Sensitive grants are never implied by a built-in role; a custom role that lists them explicitly (הגדרות › משתמשים
והרשאות › תפקידים) gives them at a scope. Every action, refusal and its reason is audited. The bridge
integration's allow-list must match (0.2.4 for the rows above - fan speed, cover position, climate fan mode and
off, media on / off and mute were added in 0.2.4 for the devices area): after updating the add-on, restart Home
Assistant once so it loads the new bridge; until then those actions answer `service_not_allowed`. An action whose
effect Home Assistant does not report (stop, a target temperature on an entity without a single `temperature`, mute
on a player that does not report it) is shown as "sent", never as confirmed.

### Device control permissions (CR-007 slice 2)

`devices.control` lets the devices area (חשמל והתקנים) run single-entity actions on light, switch, input_boolean,
cover, climate, fan and media_player entities only, at the entity's own floor scope. It never reaches a lock, the
alarm panel, a siren, a script, a scene or a button: those stay behind `ha.entity.control` (plus `door.unlock` /
`alarm.disarm`). Granted by default to operator, site_admin and system_admin - not to viewer, kiosk or editor.

### Bulk device actions (CR-007 slice 3)

`devices.control_bulk` (site_admin and system_admin by default; a sensitive permission, so a custom role grants it only
by naming it explicitly) adds the building buttons, each floor's menu and each area's popover: turn off the lights,
close the covers, turn off the climate (climate and fans), turn off the screens, or turn everything off (all of those plus
the switches a system administrator marked "safe for bulk" on the area screen - a lighting circuit's switch is only
suggested for the mark; any other switch may be a door release and is listed as not included; a mark is cleared when
its entity leaves Home Assistant). Every action opens a confirmation dialog that lists what will be sent; the add-on resolves the set itself and
sends one ordinary HA action per entity through the bridge, at most 8 at a time, one bulk per scope at a time. Locks, the
alarm panel, sirens, scripts, scenes, buttons, input_booleans, door / garage / gate covers and covers or switches placed on
the map's door layer are never included; entities already off or unavailable are skipped. The result is per entity: "בוצע" only when Home
Assistant confirmed every one, otherwise "בוצע חלקית" with the list of those that did not confirm. A floor-scoped holder
acts only on the entities placed on their floors; the building actions need installation scope. The building screen
offers the tree + floor cards layout (default) and the tiles layout (פריסה), remembered per browser.
## Export queue (0.1.54)

Export and preservation jobs download the original files from the NVR one at a time (the NVR's playback slots are
the limit) at the rate the NVR allows — in the lab about 0.5–1 MB/s, so a whole 1 GB recording file takes half an
hour. Jobs therefore run smallest first (by the estimated size); a job that has waited more than 15 minutes goes
first regardless. חקירה › ייצוא shows the queue with progress; a queued job can be cancelled.


## Install as an app and push notifications (CR-008 P3)

SmplWise Arx is an installable web app (PWA): `arx-manifest.webmanifest` and the service worker `arx-sw.js` are served
next to `index.html`, and the worker's scope is the app's own base - the Ingress prefix inside Home Assistant, `/arx/`
on the remote channel - so it never touches Home Assistant's own pages or service worker. It caches the app shell only
(the page, the hashed build files, fonts and icons); API responses, images from the API, downloads and video are never
cached. Without a network the last cached shell opens, or a Hebrew "no connection" page.

**Installing.** Android and desktop Chrome / Edge: the "התקן את Arx" card appears at the bottom when the browser offers
installation (or use the browser menu). iPhone / iPad: Safari has no install prompt; Arx shows a short guide (Share →
Add to Home Screen). iOS delivers Web Push only to an app installed this way (iOS 16.4+). Inside Home Assistant (the
Ingress frame) no install prompt is shown. When a new version's worker is waiting, "גרסה חדשה של Arx זמינה" offers a
reload.

**Notifications (מערכת › התראות, every user).** Each HA user switches Web Push on per browser ("הפעלת התראות במכשיר
הזה"), chooses categories - rule alerts, doors (HA door / lock transitions; WisKey calls are not stored as events yet),
device faults (video loss, tamper, storage, a sensor that went unavailable), system health (NVR system events) - and
optional quiet hours in the installation's time zone (critical alerts may pass). A test button sends one notification to
the user's own devices (3 per minute). Up to 10 devices per user; a device that has not opened Arx for 120 days is pruned.

**What is sent, to whom.** Every alert a local rule raises is also pushed - after the rule engine's commit, from a worker
thread, never under the database write lock - to each subscribed user who may see it: the same rule as the alert list
(a camera alert needs `events.read` on that camera or a floor / building / site it is placed on; a camera-less alert
needs installation-wide `events.read`). Per-user rate limit: 10 per minute. The payload is title, one line of text, an
in-app deep link (`#/investigate/events/<id>`), the event and alert ids, category and severity - no image, no token, no
URL; the app loads the details after the user signs in. A click routes an open Arx window to the event or opens Arx
(inside HA: the HA page hosting it). The same HA user id counts on Ingress and on the remote channel.

**Keys and push services.** A VAPID key pair is generated once per installation and kept in the add-on database (table
`push_vapid`, never in the settings and never in a project backup, never logged); only the public key is served
(`GET api/v1/push/vapid-key`). Messages are encrypted end to end (RFC 8291 `aes128gcm`) and signed (RFC 8292 VAPID),
implemented with the `cryptography` package already in the image (no additional dependency). The add-on only calls the
browsers' push services (Google FCM, Mozilla, Apple, Microsoft WNS) over outbound HTTPS; a subscription pointing
anywhere else is refused. Nothing inbound is needed. A 404/410 from the push service removes the subscription;
429 and 5xx are retried with backoff; every retry first re-checks that the subscription still belongs to the same user
and that the user still reaches the alert. Subscribe, unsubscribe, preference changes, test sends and key rotation are
audited (the subscription URL itself is never logged or returned). Worker counters (queued, sent, retried, gone,
refused …) appear under `push` in `GET api/v1/health` for `system.configure` holders.

**Backups and key rotation.** An Arx project backup never contains the VAPID key or the subscriptions. A Home Assistant
backup of the add-on (`backup: hot`, the whole `/data`) does contain both: restoring it brings the same key and
subscriptions back, and anyone holding that backup file holds the private key. Restoring an Arx project backup on a
different installation keeps that installation's own key; browsers that still allow notifications re-register silently
the next time Arx opens there (the app compares its subscription's key with the server's on every start). If a key
may have leaked (a Home Assistant backup out of your control), a system administrator replaces it: מערכת › התראות ›
"החלפת המפתח" (`POST api/v1/push/rotate-key`, `system.configure`, audited). All subscriptions of all users are removed
and each device re-subscribes with the new key on its next visit.

Quiet hours need two different times (`from == to` is refused); a window that crosses midnight (22:00–07:00) is fine.

**API.** `GET push/vapid-key`, `GET|POST push/subscriptions`, `DELETE push/subscriptions/{id}` (own only),
`GET|PUT push/prefs`, `POST push/test` - all under `api/v1/`, all acting on the calling user only; `POST push/rotate-key`
(`system.configure`).

**Service worker updates.** The worker's cache is named after the add-on version, so every release ships a changed
`arx-sw.js`; the new worker deletes the previous release's cache when it takes over (after "רענון" on the update notice).
Hashed build files are served cache-first; fonts, icons, brand images and the manifest network-first (the cache is only
the offline fallback).

## Security area and the intrusion alarm (CR-010)

**Navigation.** Design A's rail and phone bar are אבטחה · מפה · חשמל · WisKey · מערכת. "אבטחה" (security) holds two
sections - לייב (live), חקירה (investigation) and אזעקה (the alarm) - shown as a segmented control at the head of the page;
each section's own pages stay the tab row under it, and `#/security` opens the section the browser used last. The alarm
section (`#/security/alarm[?panel=...]`, canonical, last by default; `ui.tabs` orders / hides it like the others) renders
the same screen as **הגדרות › אבטחה › אזעקה** (`#/system/security/alarm`), which also holds the alarm management
(`#/system/security/manage`, `system.configure`) and an NVR summary (`#/system/security/nvr`; the NVR connection and
recorder settings stay in הגדרות › חיבורים). Any of `alarm.view` / `alarm.arm` / `alarm.disarm` / `alarm.bypass` (any
scope) or `system.configure` shows the alarm section and the Settings page (the screen itself lists panels with
`alarm.view`; the server checks every call), and the Settings section is offered even without general settings access
(the user menu's "מערכת" opens it). "There is an alarm" = any enabled `alarm_control_panel` in the mirror, whatever it
has (no zones, no bypass switches, no code format): only a positive "no panel" answer hides the tab, so loading, an error
or an unknown answer never do. The answer is cached (10 minutes when yes, 60 seconds when no) and re-asked when the
mirror changes (`structure_changed`, the sync reconnecting, an alarm panel appearing) and when the security area is
entered; a saved link to `#/security/alarm` on a system without a panel shows the screen's own "no alarm panel" state.
`#/system/devices` → `#/investigate/health` (camera health is the last tab of חקירה, still `video.live`) and
`#/system/diagnostics?tab=alarm` → `#/system/security/manage` redirect with their query; the Lovelace card views and the
kiosk are unchanged. Design B has no flat "אזעקה" entry.
The live overview ("תמונת מצב") can be hidden for everyone with הגדרות › וידאו ומדיה › תמונת מצב באבטחה
(`ui.security_snapshot`, default shown); the live section then opens on "כל המצלמות" and `#/live` redirects there.

**What the alarm shows.** Every `alarm_control_panel` entity is a panel: its state, the arm modes it reports
(`supported_features`), whether it needs a code (`code_format`, `code_arm_required`) and who changed it last. Its zones
are the `binary_sensor` entities of the same integration and config entry (auxiliary tamper / battery / "alarmed" /
"armed" sensors attach to their zone), each with its bypass control when one is found: the same device, then an exact
integration key (Risco: the system and zone number of the unique id - the owner's system, never paired by name), then
the entity or unique id with the property words removed, the name, the zone number. Visonic's bypass is a select
(`bypass` / `armed`); Alarmo reports the sensors it watches while they are open or bypassed, and others are assigned
by hand. Unpaired bypass switches are listed ("ללא שיוך"). הגדרות › אבטחה › ניהול אזעקה shows every panel, its integration and
the pairing table with manual overrides (pair, no bypass, assign to one partition, exclude).

**Control.** Arm (`alarm.arm`: operator, site_admin, system_admin), disarm (`alarm.disarm`: site_admin, system_admin;
sensitive), bypass a zone (`alarm.bypass`: site_admin, system_admin; sensitive) through the bridge like every entity
action, audited with actor, panel / zone, outcome and channel. Disarm and bypass ask for a confirmation; arming does not.
Trigger is never offered. Scope: installation-wide holders see every panel, a floor binding the panels placed on its
floors. The bridge must be 0.2.6 (restart Home Assistant once after the update) for arm_night, arm_vacation,
arm_custom_bypass and the "code refused" answer.

**Codes (owner decisions 2026-09-29).** An administrator stores each panel's code once (הגדרות › אבטחה › ניהול אזעקה,
`system.configure`); it is encrypted (AES-256-GCM) with a key in `/data/keys/alarm-codes.key` (mode 0600) and is never
shown again, logged, audited or returned. Per user (משתמשים והרשאות › user): arming and disarming each either "ללא קוד"
(Arx sends the stored code) or "חייב קוד" (default). What a "חייב קוד" user types is `alarm.code_mode`: a personal Arx
PIN (default; `alarm.pin_min_length` digits - 6 by default, 4-8 - up to 8, stored only as a salted scrypt hash) or the
panel's own code (compared with the stored one). The first PIN is set by an administrator in משתמשים והרשאות (or by the
user after typing a stored panel code correctly); changing it needs the current one; an administrator's own policy
and PIN are changed by another administrator or with their current PIN. Without a stored code the panel's code is
typed and passed through each time. Wrong codes: 5 in 5 minutes lock code entry for 10 minutes - per user for a PIN,
per user and panel for a panel code; the lock survives a restart. The panel and every bypass control are operated
only from the alarm screen: map cards, the devices screens and bulk actions show them read-only ("נשלט ממסך
האזעקה"), and a zone shared by two partitions is visible and bypassable only for someone who holds both. There is no
key rotation, and renaming a panel's entity id requires entering its code again.

**Remote channel (`/arx`).** `alarm.remote_control` (default on) and `alarm.remote_disarm` (default on; off = from
outside only arming and restoring a bypassed zone). `alarm.remote_codeless` (default ON, owner decision): "ללא קוד" users
arm and disarm without a code from outside too. The biometric lock exists only in the Android app, and only when
switched on there; a browser or installed-PWA session has none - turn the setting off to make every remote action ask
for a code. Every remote alarm action is audited with `channel: remote`.

**Backups and who can read the codes.** An Arx project backup contains no alarm code, PIN hash or key. A Home
Assistant backup of the add-on (`backup: hot`, the whole `/data`) contains the database and the key file together, so
whoever holds it can decrypt the panel codes - the same policy as the VAPID and signing keys: keep those backups
private, and after a leak change the code at the panel and store it again. Anyone with shell access to the Home
Assistant host can read `/data`. Home Assistant sees the panel code in the service call, as it does for its own alarm
card. Threat model: docs/changes/CR-010-SECURITY-ALARM.md §5a.

## Schedules (CR-014)

The home area (חשמל והתקנים) has two tabs: **מבט על** (the former home screen) and **תזמונים**
(`#/devices/schedules`). The tab row is shown only when more than one tab is visible, and "תזמונים" only to a holder of
`schedule.view` or `schedule.manage` (at any scope) while `schedules.enabled` is on (default **off**; switched on in
הגדרות › תזמונים, `system.configure`). Contract: `docs/architecture/SCHEDULER_API.md`; design record:
`docs/design/CR-014-scheduler.md`; user guide: `docs/user-guide/he/41-schedules_HE.md`.

**The component is the authority.** Schedules live and run in the third-party *Scheduler* integration
(`scheduler` by nielsfaber, GPL-3.0, minimum Home Assistant 2024.11.0; installed by the administrator through HACS or
by hand, never bundled). Arx keeps a read model: a full pull from the component's WebSocket commands (`scheduler`,
`scheduler/item`, `scheduler/tags`) at every session start and every 10 minutes, the `scheduler_updated` subscription
and the mirrored `switch.schedule_*` states as two more refresh layers, and a cache in `schedule_cache`. Definitions are
keyed by `schedule_id`, never by entity id; every read carries a `revision` (SHA-256 of the canonical item without the
volatile keys). A missing component (`unknown_command`, confirmed by two answers at least 5 minutes apart) shows "אין
תזמונים להצגה" to users and the installation steps to `system.configure`; an unreachable platform shows the cached
list as stale and refuses writes. The schedule switches themselves are not devices: they are excluded from the devices
area, tiles, bulk actions and `POST /ha/entities/{id}/actions` (409 `use_schedules_screen`).

**Writes** go through the bridge, version **0.3.0** or newer (restart Home Assistant once after the add-on update; until
then the list is read-only and writes answer 503 `bridge_too_old`): the signed service `smplwise_bridge.schedule` with the
operations add, edit, remove, copy, run, enable and disable, in the acting user's own Home Assistant identity. The bridge
re-validates independently of the add-on (signature, the action allow-list, argument specs, no code key at any depth, a
sensitive flag that must match the entities, and - for a non-administrator - Home Assistant's own control check on every
action entity). Arx never calls `scheduler.*` directly and never `enable_all` / `disable_all`. A write carries
`base_revision` and `client_request_id`: a moved revision answers 409 `schedule_changed` with the current version (there
is no compare-and-set in the component, so a window of a few milliseconds remains); a bridge timeout is never retried
(504 `scheduler_timeout`, "the change may have been saved").

**Permissions** (in `roles.json` and the access catalogue): `schedule.view` (site_admin, system_admin), `schedule.manage`
(site_admin at its scope, system_admin; sensitive) and `schedule.sensitive` (system_admin; sensitive); none is implied by
another, and `system.configure` grants none of them. Reads accept view or manage. A caller **sees** a schedule only when
every *action* entity passes `schedule.view`/`schedule.manage`, a state read and (an alarm panel) `alarm.view` at the
entity's own placement; a condition entity never hides a schedule (an unreadable one is shown without its state and
locked). A caller **changes** a schedule only when, for the old and the new content, every action entity passes
`schedule.manage`, the control rule of its class (`devices.control` / `ha.entity.control`; locks and doors
`ha.entity.control`, unlock also `door.unlock`; alarm `alarm.arm` / `alarm.disarm` at the panel), `schedule.sensitive` for
the classes alarm, lock and door, and the class must be enabled in `schedules.classes`. A locked condition must reach the
bridge unchanged (403 `condition_locked`). Otherwise the schedule is read-only with the reasons listed per entity. The
recipe for an editor limited to a floor is a custom role (ordinary: `schedule.view`, `devices.read`, `devices.control`;
sensitive: `schedule.manage`; `entity.state.read` can stand in for `devices.read`) bound at that floor.

**Classes and safety rules** (server-enforced, not settings): light, switch (only entities marked safe for bulk actions),
cover (not door / garage / gate, not on the map's door layer), climate and fan; and, with `schedule.sensitive`, alarm
(arming modes and disarm), lock and door (door covers, door-layer switches and buttons). Never schedulable: alarm-managed
bypass controls, scripts, scenes, plain buttons, sirens, `input_*`, media players and every other domain. **No code is ever
written into a schedule** (Home Assistant stores service data in clear text): a new or changed alarm action whose panel
needs a code for it is refused (422 `alarm_code_needed`, likewise `lock_code_needed`); an unchanged existing one is kept with
a warning and appears in the review list; when the creator's own alarm policy is "code required" the code is asked once,
verified with the alarm gate's lockout rules and discarded. A schedule that opens or disarms something (unlock, disarm,
door covers and door-layer controls) needs an explicit confirmation (`confirm_lowering`) to be created, edited, enabled
or restored, and a run-now confirmation. Delete = confirmation, then a snapshot in `schedule_trash` for **30 days** with
restore (a restore re-creates it under the current rules and a new id; purge is installation-wide `schedule.manage`
only). Audit actions: `schedule.create|update|enable|disable|run|split|copy|delete|restore|purge|bulk|organise`, plus
system rows `schedule.executed` (a sensitive run observed) and `schedule.changed_outside` (a sensitive schedule changed
without an Arx operation); a code, `raw` content or free service data never enters the log.

**What the screen shows and does.** List as cards, table or a read-only week board, search, filters (area, floor, state,
day, tag, "רק בשבת ובחג" / "לא בשבת ובחג" / has a condition), grouping and sorting, a detail drawer with the upcoming and
the last runs, bulk enable / disable (a schedule that opens or disarms is enabled one at a time), run now (one run per
schedule per 10 s), copy, delete, trash and, for installation-wide managers, the review list ("לבדיקה"). The editor
(`#/devices/schedules/<id>/edit`) has a 7 × 24 h week grid (00:00 at the left, LTR axis in the RTL page), a day view, a table
view over the same model, snapping to 5 / 15 / 30 minutes, drag / resize / move and keyboard equivalents, the "כיבוי בסיום
החלון" helper, copy to other days, a split of one day into its own schedule (server `split`, with compensation when the
second write fails: 502 `split_incomplete`), conditions with presets and an unsaved-changes guard with a conflict banner.
The create dialog offers templates and a three-tap quick create. Defaults come from `schedules.*` (below).

**Conditions.** A schedule has one condition block applied to every slot (the component's own rule: identical conditions in
each slot): entity state or attribute with `is` / `not` / `above` / `below`, `and` / `or`, and "keep checking until the window
ends" (`track_conditions`). With `schedules.shabbat_sensor` set (the "issur melacha in effect" binary sensor of the Jewish
calendar) the presets "רק בשבת ובחג", "לא בשבת ובחג" and the template "מוצאי שבת" (sunset + 40 minutes, only when the
sensor is off) are offered. Neither the component's `timestamps` nor Arx evaluate conditions: a schedule with conditions
shows "· בתנאי" instead of a promised next run.

**Settings** (`GET/PATCH /settings`, `system.configure`, audited): `schedules.enabled` (`false`), `schedules.classes`
(a JSON array, all eight classes), `schedules.snap_minutes` (`15`; 5 / 15 / 30), `schedules.default_repeat` (`repeat`;
`repeat` / `pause` / `single`), `schedules.runs_retention_days` (`90`; 7-365) and `schedules.shabbat_sensor` (`''` or a
`binary_sensor.*`; the server refuses one that does not look like a Jewish-calendar sensor unless
`schedules.shabbat_sensor_force` is sent).

**Limits.** (1) A schedule created or edited directly in Home Assistant - by any user who can reach the component, for
example through the original scheduler card - bypasses every Arx rule (permissions, scope, the class allow-list,
confirmations, audit); Arx cannot prevent it ("Arx restrictions do not restrict the original Home Assistant UI"). Such a
schedule appears as external ("נוצר מחוץ למערכת"), is editable only when fully understood and is never rewritten
otherwise; a sensitive one is flagged in the review list (`no_owner_sensitive`) and a later change to it is audited as
`schedule.changed_outside`. (2) An action fires at the slot's **start** only; the end of a slot is a window end and does
nothing, so "on until 19:00" needs two slots. (3) Weekdays, dates and repeat belong to the whole schedule; a day with
other hours is a split into two schedules; `workday` / `weekend` schedules cannot be split and are not computed in the
week board or the preview. (4) Conditions are not evaluated in "next run". (5) The component has no run history: Arx
derives one (a switch entering `triggered`, the entities' states 20 s later: confirmed / not confirmed / skipped, never
"failed"; a slot skipped by its conditions leaves no row). (6) An alarm or lock action that needs a code cannot be
scheduled; a design for it (an Arx relay with the stored code, phase 2b, 16-22 agent-hours) needs a separate approval.
(7) A schedule keeps running after its creator loses a right or is removed; the review list (`GET /schedules/review`,
installation-wide `schedule.manage`) shows it, and Arx never disables anything on its own. (8) Not yet available: tag
editing (`capabilities.tags` is false until a real write is verified), negative sun offsets, folders / manual order /
import and export, the full activity screen and conflict detection between schedules. (9) The phase-0 read-only
verification on a real component (2026-09-30) confirmed the data shapes; the checks that need a write (a restricted
user's control check in the bridge, a live create / edit / delete through Arx) are listed in
`docs/operations/SCHEDULER_PHASE0_CHECKLIST_HE.md` and have not run yet.

## Tabs, home screen and other settings (0.1.146)

**Settings column groups (2.61, search aliases 2.62).** The settings navigation column groups its rows in seven groups: "מראה
ותצוגה" (Look and display), "משתמשים ואבטחה" (Users and security), "התראות ואוטומציה" (Notifications and automation), "מדיה"
(Media), "בקרת כניסה" (Access control), "מערכת ותשתית" (System and infrastructure) and "תחזוקה ואבחון" (Maintenance and
diagnostics). Since 2.61 the nine upkeep rows - health and jobs, live log, health reporting, backup and restore, updates,
setup wizard, installation readiness, support and all screens - are in "תחזוקה ואבחון" (until 2.60 they were in "מערכת
ותשתית"), and "ערוץ ההודעות" (Message channel) is in "התראות ואוטומציה". The rows, their addresses and their permissions are
unchanged. The settings search still finds the moved rows by the old group's name, in the interface language ("מערכת",
"תשתית"; in English "system", "infrastructure"), the same way it finds the rows still in that group. On the first settings
visit of a tab the column's place is kept empty until its chunk arrives, so the page does not jump; if the chunk does not load,
"נסו שוב" (Try again) loads it again without a page reload (a move to another settings page tries once by itself), and after
the button's retry failed too it is "רענן את הדף" (Reload the page). For a system administrator on a local session, the
bridge-key notice line has its own failed line with "נסו שוב" when its part did not load ("there may be an open notice").

**Tabs (הגדרות › לשוניות, `ui.tabs`).** For every navigation section - the main navigation, the home area, security and
its live / investigation pages, the map, WisKey, the settings and its security pages - an administrator shows or hides
each tab and sets its order (2.9.3 adds the cards for multimedia, infrastructure with its generator and electricity page rows, and service requests while that area is on - before it their order and hiding were ignored; no backend change); a section lands on its first visible tab, at least one tab stays visible, and the settings
entry that leads to the editor is locked. Hiding is presentation only: permissions gate first, the address of a hidden tab
keeps working for those who hold the permission. The administrator's order of the main navigation is the default; a user's
own order (user menu › "סדר הלשוניות", stored per user) wins, and a user without one follows the administrator's.
`GET/PATCH /settings` carries the whole object (`{}` clears it). Details: `docs/architecture/TABS_CONFIG.md`.

**Map default floor (`map.default_floor`, הגדרות › מפה).** The floor the map opens first (`""` = the user's first readable
floor). A user who may not read it gets their own first floor; deleting the floor clears the setting.

**Device catalogue.** The map's "התקנים" tab is now **הגדרות › קטלוג התקנים** (`#/system/entities`,
`system.configure`); the old address redirects. The endpoints behind it are unchanged.

**Home screen.** "עריכת המסך הראשי" (user menu, `system.configure`) edits the layout, the title (`home.title`), optional
header widgets - a clock (`home.clock`), weather from a weather entity and the parsha / candle-lighting / Shabbat end from
sensors you choose (`home.weather*`, `home.jewish*`; all off by default, read from the mirrored entities, no external
service) - and the floor order (`home.floor_order`, applied to the tree, the cards and the tiles).

**Start screen (`ui.start_route`, הגדרות › וידאו ומדיה › מסך פתיחה).** The screen Arx opens on when the address names no
screen. The default is **"ראשי"** (`devices`); a value an administrator stored earlier overrides the default (an
installation that saved "מפת קומה" keeps opening on the map until it is changed). A start screen the user may not see falls
back to their first tab; settings that cannot be read fall back to "ראשי".

**WisKey size (`ui.wiskey_size`, `ui.wiskey_scale`, הגדרות › וידאו ומדיה).** The embedded WisKey is the frame alone (no
strip, refresh / enlarge / new-window buttons or border). `normal` fills the content area, `fit` renders the frame larger
and scales it down (100 / 90 / 80 / 70 %), `full` covers the whole window (Esc or the corner button leaves).

**NVR clock.** The NVR reports its wall clock, summer time applied, tagged with the standard offset; read literally it
looked an hour off (+3599 s). The clock is now read in the installation's time zone, so the system screen and the setup
wizard show no phantom drift. "סנכרן לשעון השרת עכשיו" writes the same way, reads the clock back and, when the device is
still more than 2 minutes off, answers 502 `clock_verify_failed` (audited). That write has not been tried on a real device.

**Look and lists (2.43.8 and 2.48.0).** Domus is the default look (Settings › Display); a system that had "classic" saved
moved to Domus once at the 2.43.8 update, and classic can be chosen again. The selected chip is a strengthened light blue with
a ring and a check mark; "selected chip" (`ui.chip_selected`) offers three other looks. Long lists on the control screens page
instead of scrolling (`ui.long_lists`, Settings › General › Interface design › "Long lists on the control screens": pages by
default, or scroll inside the list; it applies to every user). Since 2.48.0 this also covers the alarm sensors, the external
access list and "who is in the building", and since 2.49.0 the tickets table.

**Start-up warm-up (2.42.1).** After the add-on starts, the server reads what the first screens need and the browser fetches
the common screens in the background, so the first screen opens faster after an update. On by default
(`server.startup_warmup`).

**State reconcile (2.55).** Every 10 minutes the add-on reads all states from Home Assistant once more (one read-only listing)
and corrects only the states that Home Assistant reports as newer than the stored ones - a state update that was lost while the
database was busy is repaired within one interval. An older listing never replaces a newer event, and "unknown" / "unavailable"
stay as Home Assistant reports them. A cycle is skipped while Home Assistant is disconnected or the previous cycle still runs. The
interval is the setting `ha.state_reconcile_min` (minutes; 0 = off, otherwise 5 to 1440; default 10).

## The home interface (2.42.0 and later)

A second, simple interface that starts from the room, next to the full interface. Nothing changes for existing users until an
administrator says so: everyone known at the 2.42.0 update stays on the full interface. End-user guide:
`docs/user-guide/he/23-home-interface_HE.md`.

- **What it shows.** Room screens with one-tap scenes, lights and switches, climate, shutters, doors and the intercom,
  cameras, energy, alerts, the alarm and "active now", with no scrolling on a tablet, a phone or a desktop (long lists page).
  2.43.0 adds the "More" screen, where every further capability has a live status line: recordings (one camera, one day, a
  simple timeline), the house log (the last 7 days in plain words; from 2.43.4 also the alarm's arming and disarming for a
  person allowed to view the alarm), the intercom (call log, "talk to the entrance", who may come in - view only - and guest
  invitations), a new alarm screen (a large state, open sensors, arming with a confirmation, disarming with the code, changing
  your personal code), music and screens with a home announcement to chosen rooms (not the emergency announcement), the
  electricity bill with a forecast to the end of the period, water use and a suspected leak, house systems (generator,
  elevators, temperatures; read only) and a home map by floor. 2.43.1 adds family and building screens: who is home (and
  hiding yourself), the family calendar and adding an event, booking shared rooms, the notice board with "read", nearby
  buses, service tickets (only the ones you opened; up to 3 photos from 2.43.2; opened also from the water and systems screens
  from 2.43.4), weather, my notifications and "do not disturb" (alarm, door and safety notices always come through), scene
  schedules and a new scene from the current state. Each screen appears only when its module is on and the person holds its
  permission.
- **Switches.** "All off", room off and house off reach lights and switches typed as lights (room and house off also turn off
  the climate) and never a switch that is not a light (boiler, fridge, pump); a protected switch asks before it is turned off,
  even by hand. User management › "Home interface" › "Switch classification" lists every switch with the system's suggestion
  ("light" or "protected", from the name); the administrator approves, several at a time, or marks switches that were not
  suggested.
- **Per person** (User management › "Home interface" › "Users", `rbac.assign`): the default interface (full or home), may
  switch, home only (enforced by the server; a system administrator can never be made home only), visible rooms and
  categories (recordings, the house log and the intercom are their own categories since 2.43.1), "may invite guests", and a
  wall panel locked to its room. "Copy my favourites" makes your favourites the starting set for people who have not arranged
  their own.
- **Installation settings** (same page, "Installation settings"): the interface a new user gets (`home.default_mode`: full for
  everyone - the default; home for regular users and full for administrators; or a choice at the first sign-in; existing
  users keep theirs); the wall panel exit (`home.kiosk_exit`: the administrator's code after a long press on the clock - the
  default; or none, locked to its room with no personal menu) and the exit code (4 to 8 digits); room wallpaper
  (`home.wallpaper`: none - the default; a built-in gallery; or the gallery and a personal picture, JPEG or PNG up to 2 MB, seen
  only by the person who uploaded it). The administrator can also set a room wallpaper for everyone (2.43.0): a person's own
  wallpaper wins, except on a wall panel, where the administrator's always shows.
- **Guest invitations** (off at install): a switch for the system administrator on the same page. It works only while external
  access is on too, and only for people marked "may invite guests" who also hold the visitor permission. The guest gets a
  temporary door code; the host never sees the code.
- **Personal choices** (the home interface's own settings): seven themes (classic, ocean, sand, plum, midnight, nordic, pastel),
  dark or light, big text, what opens first (home, the last room or a fixed room), the screen transition (a quick fade, or each
  screen rising into place; 2.43.7), favourite rooms and favourites per room. The calendar has "this week" / "the coming days".
  A portrait tablet shows the phone layout with the bottom bar (2.43.7).
- **Moving between the interfaces.** "To the home interface" in the full interface's personal menu (when the person may
  switch) and the interface choice in the home interface's own menu. "Switch user" on the remote sign-in returns to the sign-in
  page; inside the home system it opens the home system's own account page, where the person signs out (Arx signs nobody out).
- **Wall panel** (2.43.2): it can add an event to the family calendar and nothing else; the server refuses every other calendar
  write from a wall panel.
- **Install notes.** Migrations 0211 (2.42.0), 0212 (2.42.1), 0213 (2.43.0), 0214 and 0215 (2.43.1) run by themselves. A
  person whose category list the home administrator set before 2.43.0 does not see the new categories until they are marked.

## Interface language (2.43.8 and later)

- Each user chooses the language under the personal menu › "My account" › "Language" › "Interface language": Hebrew (the
  default) or English. The choice is saved on the server (`ui.lang`), applies on every device the account signs in on, and the
  page reloads once in the chosen language. Hebrew is right-to-left, English left-to-right. Arabic and Russian are not offered.
- 2.43.8: the home screens, calendars, electricity, the map and the plan wizard, server messages, durations and units are in
  English; typed confirmation words are accepted in English too. 2.43.9: the English pack loads only when it is chosen.
  2.44.0: optional English names for time-of-use seasons, day types and bands (the Hebrew bill does not change).
- 2.49.0: every settings screen that still showed Hebrew is in English; the server's texts follow the user's language (the
  setup wizard, the readiness report, error messages, permission, role and scope names, permission refusals, the notification
  policy, the health report and the top-bar summary, automation and schedule sentences, the generator routing roles and the
  tickets matrix labels); the recorder's event names and the label of an unnamed device follow the language. Default names the
  server stores (a room from the plan wizard, a manual incident, a route or imported case, a generator, a door window, a
  schedule split, automation templates, a plan's main level, the first NVR, the "cameras without a recorder" group and more)
  are made in the language of the user who creates them; names already stored do not change, and a name made with no user (a
  background pass, a rule) stays Hebrew. The settings search finds a setting by English words too (for example restore, codec,
  ntp, do not disturb, tickets), in either language.
- For a Hebrew user nothing changes. Known limit: a few arrows and pagers still point the right-to-left way in English.

## Calendars, presence and several buildings

These shipped before 2.40.0; this is a short map of where they live.

- **Calendars** (2.31.0 and later; the module is off until it is switched on under Settings › Calendars): month, week and day
  views, a rooms timeline, booking with approvals, maintenance and calendar management; Outlook-style editing (drag to
  create, move and resize, undo) and named attendees (2.35.0); external calendars - an iCal subscription, Google Calendar or
  Microsoft 365 / Outlook with your own app registration (2.33.0; setup guide `docs/operations/CALENDAR_CONNECT_SETUP.md`).
  Outgoing iCal feeds are off by default; a "from outside" switch per feed opens it to remote access as busy-only, and new
  links expire after 365 days by default (2.36.0). Since 2.48.0 a booking refused for a conflict names what holds the slot
  (the booking's name where you may see it, and the time range).
- **Presence.** The home screen's building presence card (2.31.0) shows the active rooms; its default style since 2.40.0 is
  "count and names" (the number of active rooms, their names and a mark per room); the other styles stay under Settings ›
  Presence. The presence line on the area screen (2.36.0) is off by default. Presence from the phone app is off until it is
  switched on (`presence.enabled`).
- **Several buildings** (2.33.0 and later; off by default - the multiple-buildings switch under Settings › Buildings and
  mapping): a site level on the home screen with a card per building, a building switch and "turn everything off" per
  building or for the whole site; a shared building (parking, main electrical room) is listed last. The mapping assistant
  matches home-system areas to buildings and never writes to the home system. Inside a building every control reaches only
  that building's devices, and the server refuses another building's device (2.36.0). With one building nothing changes.
  While the building permission counts the area mapping ("הרשאת בניין לפי" = "מפה + מיפוי אזורים", the default): moving an area out
  of a building needs the permission at both places (2.36.0), and since 2.55 mapping an area that belonged to no building into one needs
  the route's permission at installation scope; otherwise the write is rolled back with an audited 403.

## Releases 2.6.4 to 2.11.0: what is on, off and locked

Written from the release notes and the code of `integ/280`, `integ/290`, `integ/291`, `integ/292`, `integ/293`, `integ/2100`, `integ/2101` and `integ/2111` (2.8.0 to 2.10.0 are released; 2.10.1 and 2.11.0 are release candidates). Nothing here was verified against a live
installation. The end-user description of each item is in `docs/user-guide/he/12-whats-new-264-280_HE.md`.

**On after the update (no switch).** The manager "overview" tab of service management (2.7.0; the settings sit under Settings >
service management > display > manager overview). The payment demand prefilled from the approved quote, one demand per instalment in
order, the "approved and binding" award notice (`rfq.award_notice`, default: after the manager confirms) and the vendor's postponement
notice (2.7.1, 2.7.3). The "needs review" privacy report on "handlers and vendors" with "reject and delete" and "delete now", for
holders of `tickets.configure` (2.8.0; thresholds `directory.review_pending_days` 30 and `directory.review_idle_months` 12; a yearly
January reminder with a count and a link, never a name). The header dropdown placement setting `ui.dd_place` (2.7.1; default 4 since 2.62:
the chips at the start edge, the page title right after them on the same row; a stored value is kept).

**Elevators (2.7.2, full feature 2.8.0).** Hidden until one is defined under Settings > Infrastructure > Elevators
(`infra.elevators.manage`). 2.8.0 adds migration 0119 (state history and notification memory), a 15-second read-only evaluator
(`SW_ELEVATORS=0` turns it off), the designed Infrastructure screen, a home widget (combined card / a card per elevator / both) and
alerts that are **off by default**: a master switch and a switch per state (fire service, fault, out of service), recipients per
state (roles, users, groups; none selected = nobody), channels (notification centre, browser push, phone app; no e-mail or WhatsApp).
Turning alerts on notifies only new transitions; turning them off closes the open notifications at once. No direction, floor number
or history longer than 24 hours on the screen (8 days are kept).

**Off by default.** Payment schedule and arrival confirmation, vendor file uploads (`rfq.vendor_uploads.enabled`), the vendor area and
its open-quote-request and technician-request areas (`vendor_portal.*`), consent by link, Word and Excel attachments
(`rfq.attachments.allow_office`), Arx-only users (`security.local_identity`, off; do not enable without the owner's approval),
the Home-system users screen (`users.ha_manage`, system administrators; **not tried against a live system** - run the one-time live
check with the owner first).

**Locked in code (cannot be switched on).** The extended service identity (`EXTENDED_GO_LIVE_PERMITTED` is False; since 2.7.3 a
remote kill switch `POST /identity/extended-mode/off` can only turn it off), the capture lease (`capture_lease.GO_LIVE_PERMITTED`),
and external-person door grants (`access_grants.GO_LIVE_PERMITTED`, permission `access.external.grant`) including the technician
privacy notice (version n2, four languages) shown on the arrival page. Enabling any of them needs the owner's separate permit, the
fixes listed in `docs/release/2.7.3-INTEGRATION-NOTES.md` ("Fix before enabling") and a full gate.

**Extended service identity - residual risks the installer must know (stays locked).** Read before the owner's permit is ever given:
- *The entity policy protects only when you restrict the service user.* For Arx-only people the bridge checks the service user's own
  Home Assistant entity policy on every device a call or a runnable item targets. A regular (non-administrator) user without a
  restricting group may control every entity, so this check then adds nothing. Put the service user in a group whose entity policy
  names only the devices Arx may reach, and leave locks, alarm panels, gate / garage covers and the helpers that drive them out of it.
  Since bridge 0.9.6 this is a condition, not advice (owner decision of 2026-10-21): while the service user is in the regular users or
  administrators group, in no group, in a group whose policy allows every entity, or the bridge cannot tell (an unreadable or ambiguous
  policy) - or the bridge has not confirmed it for five minutes (Home Assistant unreachable) - every extended action is refused on both
  sides and the service-identity card names the reason. Ordinary (non-extended) actions are not affected.
- *Accepted by the owner (2026-10-18):* no second factor for doors, zone bypass, disarm and runs; no rate limit; dangerous services
  inside scripts and template entities (a template switch, button or helper that an automation turns into a door opening is not seen
  by the bridge's impact check); `notify` with literal content; gate / garage covers on the direct device path.
- The runnable allowlist names an entity id, not its content: an administrator (or delegated authoring) may change a listed script
  later. The bridge re-checks every step on every run, against the UI files (`scripts.yaml`, `automations.yaml`, `scenes.yaml`); a
  hand-edited, not reloaded file may differ from what runs.
- Home Assistant's logbook shows the service user for every such action; the person is named only in the Arx audit log.
  The "allowed" row `identity.service_identity.extended` is written before the bridge decides; the route's outcome row (`ha.action`,
  `automation.run`, alarm, door, camera) is the record of what actually happened.
- *Kill paths* (any one is enough): the remote kill switch `POST /api/v1/identity/extended-mode/off` (system administrator, also from
  the remote channel; turns the mode off and empties the runnable allowlist); the add-on switch `security.local_identity_extended`
  off (local channel); the bridge's own option or its runnable list cleared (a Home Assistant administrator, in the bridge's options);
  deactivating the service user in Home Assistant; turning `security.local_identity` off (ends every Arx-only session). A live view
  that is already open may run up to 300 seconds after the mode goes off.
- Bridge 0.9.4 (EXTID-295): the bridge's runnable list is picked from a list of scripts, scenes and automations in its options
  instead of typed; nothing it stores changes. **Restart Home Assistant once** after the update (the owner does this). While the mode
  is not in force, Arx-only people are no longer offered zone bypass, its restore or arming with the bypass set on the alarm screen
  (they were always refused).

**Manager overview (2.9.0).** The overview tab shows the cards of the phase 2 route `GET /api/v1/tickets/dashboard` and a payments
card (`GET /api/v1/tickets/dashboard/payments`, cost permission). Its three alerts are **off by default**: the morning summary
(`ticket.dash_digest`, hour `ui.dash_digest_hour`, default 08:00, Sunday - Thursday), the busy department (`ticket.dash_busy_department`,
threshold `ui.dash_dept_stuck`, default 10) and the vendor payment due tomorrow (`rfq.instalment_due_tomorrow`); switch them on in the
notification settings. Also in 2.9.0, on without a switch: the monthly counts CSV (table toolbar, managers), the location change of a
request, "ask the manager" on the vendor page, the elevator add only in page edit mode. The WisKey door writes stay locked.

**2.9.1.** On without a switch: the work order Costs tab lists the whole instalment schedule (due day, status, timing; amounts and
"mark paid" only with `tickets.costs.view`, a viewer without it sees dates and status only); an organisation location may link to a plan
room (`ticket_org_locations.plan_zone_id`, picker `GET /api/v1/tickets/admin/locations/plan-areas`; the ticket shows "show on map" only to
viewers with `map.read` on that floor); automatic messages on the vendor RFQ page read "System"; an add-on stop is recorded as "unknown"
in the elevator history (heartbeat). Per elevator and off by default: "show travelling" (migration 0122, the elevator edit dialog).
Organisation-level privacy documents (he + en, templates; statements marked REQUIRES COUNSEL REVIEW) are in `docs/privacy/`.
Also 2.9.1, **off by default** (Settings > service management, `system.configure`): the notification matrix per department and source
(now / digest / off) with a daily digest per department (`notify.matrix_enabled`, `notify.digest_enabled`; urgent priorities and SLA
crossings still go at once, `notify.urgent_immediate`), the working-hours calendar for the request timers (`calendar.enabled`), and
automatic opening of requests from alerts (the "Automatic opening" tab, `tickets.rules`; no rule by default, kill switch, daily limit 20,
migration 0123). The organisation name and a privacy contact (`privacy.contact`, `privacy.link`) appear in the technician notice, the
entry-code message and directory phone verification once set; empty = unchanged.

**2.9.2.** Temperature control under Infrastructure (tab "Temperatures", migration 0124, CR-INFRA-TEMPERATURE): starts empty; a
manager adds units in page edit mode (`infra.temperature.manage`, new); acknowledge / mute with `infra.temperature.ack` (new); alerts ON per
unit by default, quiet hours and mute hold warnings only; defaults in Settings > Infrastructure > Temperatures; PDF report and a WhatsApp
text summary for managers (use `infra.temperature.reports`, the notifications account). Read-only towards devices. On without a switch:
"show on map" on quote requests (own location room, else the source request's; `map.read` on the floor), the technician-request card
grouped by vendor company, WisKey round-9 strictness (a malformed person record is unknown, fail closed). WisKey writes stay locked.

**2.9.3.** Temperature phase 3 (migration 0125: sensor health, door insight, duty cycle from an optional power sensor, early warning OFF by
default with `predict_warn_min` 20 min, maintenance windows that pause warnings only, escalation, a service request from a unit, comparison,
floors, home widget, HACCP report); a generators home widget (only for a viewer who sees a generator); the external-access screen and the
manual access-request form (migrations 0126 and 0127; nothing reaches WisKey while `access.external_grants` is off, locked in this build;
a second person approves, 403 `access_grant_self_approval`); personal permission overrides are stations of the person in the WisKey write
gate; the technician phone-verification message carries the short privacy notice; the tabs settings cover multimedia, infrastructure and
tickets; fixes: home clock ticker, elevator doors by state, one page background, overlays no longer shift the page, temperature drawer
names, public-surface hardening (trusted-proxy client address, no source maps on the remote channel, no "opened" record before the ticket
code). WisKey writes and the extended identity stay locked.

**2.10.0.** Access control built on fakes and locked: bulk people import / edit / export (0129, `access.bulk_people`), per-station access
of a person (0134, `access.station_permissions`, permission `access.people.stations` for system and site administrators), the vendor arrival
step, access code and permanent cards (0132), door-opening automations (0133, `doors.automation_open`), bridge key rotation (0135,
`bridge.key_rotation`), the WisKey peer seam and station sync; none of them can be turned on in this build. Reports to vendors through the
message queue with e-mail and documents by temporary link (0128, `reports.*`, OFF); generator alert routing per severity (0131; CRITICAL
always escalates and is never held); an optional passkeys-only sign-in per user (0130); a restore drill and off-box backup adapters; NVR
privacy masks (guarded write, `nvr.config.privacy`, local only); Frigate 0.18 zone / mask switches, exports into cases and review clips
(Frigate off by default); a sensor events list for installations without an NVR; `tickets.directory`; an optional camera viewfinder
(`ui.camera_viewfinder`, OFF); no service-request action while the tickets module is off; Settings > Security > Public interface (undecided
technicians erased after 90 days, 10 per vendor; uniform 404 for an unknown person record by default); RTL, accessibility and loading-state
fixes; a faster 3D screen on phones. Bridge 0.9.4 (allowlist picker) needs one restart of the home system.

**2.10.1.** No migration. A personal choice for the settings navigation on phones (tab row or dropdown, `ui.dd_settings_nav`); the temperature report and identity / access messaging uses join the messaging registry at startup; the remote document allows the microphone only while push-to-talk or the embedded WisKey panel is on; Arabic and Russian words of the vendor page load on demand; `tickets.directory` also opens the external-access identity card, its CSV and link / unlink; per-widget failure panels on the home screen; one strict WisKey `access_state` parser (v1 + v2, fakes only).

**2.11.0.** Migrations 0136..0145 and bridge 0.9.5 (one restart of the home system). Door windows and emergency door controls on fakes (`doors.windows.enabled`, `doors.emergency.*` off; the door-windows engine permit is True in code but the live WisKey engine is not built); off-box backup to S3-compatible / SFTP targets (no target until an administrator adds one); the shared WhatsApp send budget is ON with the `conservative` profile (`messaging.pacing`; `off` restores the previous behaviour); the NVR privacy-mask editor; live refresh of the home screen; the WisKey ECC activation, Arx half: the permits of external grants, bulk people, ACR5, the peer seam, the peer registry and the door-windows engine are True in code while every switch stays off and the live transports refuse; bridge key rotation: `bridge.key_rotation` defaults on, the first rotation is one administrator click; door automations, card capture and the extended identity stay locked in code; `tickets.directory` no longer covers handlers' rows; a permanent-vendor marker; an explicit personal deny when a group still grants a station; a v1 WisKey answer never proves a revocation.

**Install notes.** 2.6.4 adds migrations 0094..0106, 2.7.0 adds 0107..0114, 2.7.1 adds 0115..0117, 2.7.2 adds 0118, 2.7.3 adds none and
2.8.0 adds 0119 (elevators) and 0120 (dashboard indexes), 2.9.0 adds 0121 (door-system write journal), 2.9.1 adds 0122 (elevator "show travelling" option) and 0123 (requests opened from alerts), 2.9.2 adds 0124 (temperature control), 2.9.3 adds 0125 (temperature phase 3), 0126 (external-access identity) and 0127 (access-request form), 2.10.0 adds 0128..0135 (vendor report queue, bulk people, passkeys only, generator routing, arrival and cards, door automations, station access, bridge key set), 2.10.1 adds none, 2.11.0 adds 0136..0145 (off-box backup, door windows and emergency, door-automation hardening, bridge key activation, revoke proof, vendor marker, group-grant deny flag, event-triggered door windows, WhatsApp pacing, WisKey intents and feature registry). Bridge 0.9.2 (from 2.7.1), bridge 0.9.4 (2.10.0) and bridge 0.9.5 (2.11.0) each need one restart of the home system. Reload the
installed web app once after each update.

## Releases 2.40.3 to 2.43.8: what changed for users

Reload the installed web app once after each update. Nothing new switches itself on unless named below. The end-user
description (Hebrew, then English) is in `docs/user-guide/he/15-whats-new-2403-2438_HE.md`; 2.40.0 to 2.40.2 are in
`docs/user-guide/he/15-whats-new-2400-2401_HE.md`.

**Restarts and migrations.** The home system needs one restart after 2.40.4 (bridge 0.10.5; **install 2.40.4 before upgrading
the home system to 2026.11**), 2.40.7 (bridge 0.10.6) and 2.43.7 (bridge 0.10.7). Migrations that run by themselves: 0206
(2.40.4, entity short names and parent devices), an events index (2.40.6), the WisKey visit links table (2.40.7), the camera
video sources table (2.41.0), 0210 (2.41.2, per-day event counts), 0211 (2.42.0), 0212 (2.42.1), 0213 (2.43.0), 0214 and 0215
(2.43.1) and 0216 (2.43.7, indexes only). Going back past an additive migration needs the backup taken before the update.

**2.40.3 to 2.40.7.** An installation without video no longer asks for video settings; the kiosk and the display wall move to
the main stream when a sub stream sends nothing, like the camera wall. Entity names match the home system's own (device name
plus entity name), child devices take their parent's area, and alarm zones pair by the new names (2.40.4). Bridge 0.10.5 blocks
intercom (WisKey) door commands sent through the bridge's device commands by default (the switch is in the bridge's own
options; WisKey's screens are not affected). A command whose link dropped after it left is reported as "unknown - check the
device" and never offered for a blind retry; a full disk is said clearly and actions that must be recorded are refused until
space is freed; up to five system administrators can be chosen as "the owner" contacts for bridge-key alerts; a large room fits
the area screen (2.40.5). No long database locks under heavy event load, a faster WisKey return, a slower retry ladder for a
refused access token, and the licence notices ship in the add-on (2.40.6). Emergency revoke of the bridge key (showing the new
code needs an authenticator code), camera reboot, a monthly calendar of recorded days, and WisKey visits managed from Arx
(visits made in WisKey's panel shown read only; pushing an Arx invitation to WisKey is off) (2.40.7).

**2.41.0 to 2.41.2.** A video source per camera and cameras without a recorder (see "Live video" and "NVR-less mode"); a
WebRTC-server notice; cameras without a recorder on the floor map's camera layer; a faster events screen (per-day counts) and
no database waits from the camera fault check.

**2.42.0 to 2.43.8.** The home interface and its settings (see "The home interface"). Also: switch classification; "switch
user" inside the home system; the start-up warm-up; a camera player that says when the video server is unavailable, with "try
again" (2.42.1); the video service is reported "degraded" when unavailable and administrators get a notice (2.43.0); the
realistic 3D map (2.43.1, 2.43.3: soft shading, reflections on polished floors - a personal setting, marble and porcelain
floors, + / - zoom buttons); the "new plan from a picture" wizard - from a picture or PDF of a floor plan to a 3D floor in seven
steps, detection runs locally and nothing reaches the map before publishing (2.43.2); choosing the video service and the notice
delay, and thirteen control screens that fit 1366x768 without scrolling (2.43.5); one pill per room on the 3D map, the room card,
a "building / spread" switch and eight new settings under Settings › Map › "3D map", and "no connection to the server - trying to
reconnect" instead of a demo when the server is briefly away (2.43.6); the management screens on the shared components, faster
loading, Settings › General shows the real system health and the backup tab shows its own errors (2.43.7); Arx users can be
created again with a password set by the administrator and switched on from their tab, Domus is the default look, one dialog and
one drawer across the system (opaque, Escape closes one layer at a time), and the English interface (2.43.8).

## Releases 2.43.9 to 2.45.0: what changed for users

No migration and no change to the bridge (it stays 0.10.7) in any of the three, so the home system needs no restart. Reload the
installed web app once after each update. Nothing new switches itself on. The end-user description (Hebrew, then English) is in
`docs/user-guide/he/16-whats-new-2439-2450_HE.md`.

**Redacted log export (2.44.0).** Settings > Health and jobs shows a card "ייצוא יומן מצונזר" to a user who may manage the system
settings (`system.configure`; the server checks it again). The user picks a window (15 minutes to 24 hours, default one hour) and a
level (information and above by default; warnings and errors; errors only). The file is created only after the confirmation dialog,
and holds the latest log lines with each line's request id, the system checks and a recommendation for each problem. Passwords,
tokens, credentials inside addresses, IP and MAC addresses, serial numbers, phone numbers and e-mail are hidden; video, pictures
and plans are never included. Every export is written to the audit log. Failures say why (not allowed, consent missing, export failed).

**English tariff names (2.44.0).** In the time-of-use tariff editor each season, day type and band has an optional "שם באנגלית"
field (up to 40 characters, no Hebrew letters; empty is allowed). The English interface shows the English name in the editor, the
tariff list, the bill wizard and the bill card; the Hebrew interface and the Hebrew bill paper and PDF never change. The Israeli
template already carries English names (Summer / Winter / Transition, Weekdays / Fridays and holiday eves / Shabbat and holidays,
Off-peak / Peak).

**Shared look (2.44.0 and 2.45.0).** The hand-built on/off switches on the notification, automation, schedule, remote editor, alarm,
branding, mapping, history map, incident and privacy mask screens are the system's shared switch (size and colours change
slightly; row switches and the home screen switch keep their own look). Short messages (toasts) on 39 screens come from one
controller: a second message gets its full time and none appears after leaving the screen. Most hand-built segmented choosers
(settings, calendars, tickets, notifications, access, WisKey) are one shared segmented control, chip rows are one chip chooser and
form drop-downs sit in the shared field; the glass screens keep their look. The electricity and water tables, generator,
maintenance, temperature log, recent incidents, waste, read receipts and the fleet report use the shared table (same header and
state colours, a row opens by click, Enter or Space; at 1024 px wide the table fits its card without sideways scrolling).

**"Not yet" states in electricity and water (2.45.0).** An account without a customer, an active period or a next period, and a bill
whose total the user may not see, show a dash or "אין עדיין" instead of an error, NaN or 0.

**Other fixes.** 2.43.9: the English, Arabic and Russian packs load only when chosen; an ended phone-app session stops at once;
the TV board shows feed values as plain text. 2.44.0: a tap on a folding heading or label in a phone bottom sheet is no longer lost.
2.45.0: a hidden alarm zone and a camera sync that succeeded on no recorder no longer break their screens; a permission on a deleted
site or building no longer applies to its floors in a notice's audience and its read receipts.

## Releases 2.46.0 and 2.47.0: what changed for users

2.46.0 ships bridge 0.10.8, so the home system needs one restart to load it; 2.47.0 has no new migration and no bridge change.
Reload the installed web app once after each update. Nothing new switches itself on. The end-user description (Hebrew, then
English) is in `docs/user-guide/he/17-whats-new-2460-2470_HE.md`.

**Sites and plans (2.46.0).** Editing a site trims the name and address as creating one does, and refuses a blank name or an unknown
time zone. An IFC export of a plan whose stored structure is damaged answers "open it in the editor and save it again"; a single
damaged entry (dimensions, calibration or an anchor) is skipped instead of failing the export. When an IFC file is read, the openings
of a skipped wall are counted under that wall's own reason.

**Tabs, chips and the generator (2.46.0).** Nine tab strips (media player, remote, scenario editor, automation editor, device test,
plan wizard, automations and schedules screens) are one shared tab component with full keyboard use (arrows, Home, End, Enter) and
counts in a small pill. The chip rows of the events centre, the tickets overview and the personal home panel are one chip chooser. The
generator phase table and alert routing use the shared table (group headings, one switch per alert type, a load bar); on a phone the
phase table keeps its columns.

**Fields with a unit (2.47.0).** The unit (₪, %, kWh, m3, days, months, years) sits inside the field frame on the reading end (left in
Hebrew, right in English); the number never runs under it. It covers the tariff prices and VAT, business details, the account
wizard, meter replacement, data retention (electricity and water) and the water tariff prices, which now show ₪. The time-of-use
prices are a shared table (a row per band, a column per season; stacked cards on a phone). Generator settings kept their units in the
labels until 2.49.0.

**Shared tables in Settings (2.47.0).** Announcement history (now with headers), "who may do what" in automations and schedules,
registered presence devices, the intercom events report, wall users, the notification delivery log, calendar permissions, the
recorder notification matrix and the notice boards use the shared table: same header and state colours, no sideways scroll, boards
open by keyboard. Wall users switch to cards at 768 px and below (was 721).

**Server (2.46.0 and 2.47.0).** More server routes are defined exactly against the client types; answers and values are unchanged.
In 2.47.0 the home screen's choosing controls become the shared segmented control with the
home look kept (row switches and the home switch unchanged).

## Releases 2.48.0 and 2.49.0: what changed for users

No new migration and no bridge change in either (the bridge stays 0.10.8), so the home system needs no restart. Reload the
installed web app once after each update. The end-user description (Hebrew, then English) is in
`docs/user-guide/he/18-whats-new-2480-2490_HE.md`.

**2.48.0.** The hand-built check boxes and switches that stand for one on/off setting are the shared switch in a compact size
(the home screen switches and the settings row switches are unchanged); every select on the settings screens sits in the
shared field. The alarm sensors, the external access list and "who is in the building" page when there are more rows than fit
(the "scroll" long-lists setting keeps the scroll). On all 14 settings pages with a segmented selector each module keeps its own
key look (28 px on a desktop, 44 px under a finger on a phone). The events centre chips draw the 2.47.0 look again; the generator
recipient and channel choosers are check boxes again. Phone form sheets (electricity, water, customers and accounts) are opaque
(frosted in the glass skins). A refused calendar booking names what holds the slot; the announce channel appears in the
notification channel lists. The door technician screen (WisKey) waits for its re-read after a write instead of refusing a press as
an old revision. Accessibility names for buttons that had none. About 21% less on the first load.

**2.49.0.** The English interface covers every settings screen and the server's texts, and default names are made in the
creating user's language (see "Interface language"); the settings search also finds English words. The tickets table splits into
pages that fill the card instead of scrolling inside it, from a tablet up (selection, the keyboard and "load more" work across
pages, and the place is kept on a refresh or a resize; on a phone nothing changed); to keep the scroll choose Settings › General ›
Interface design › "Long lists on the control screens" › scroll inside the list (it applies to every user). In the generator
settings the unit (kW, kVA, bar, °C, %, V, Hz, hours, seconds, minutes, days) sits inside the input as in electricity and water,
and in English the labels and units are English.

## Releases 2.53.0 to 2.55.0: what changed for users

2.53.0 and 2.54.0 have no new migration and keep bridge 0.10.9, so the home system needs no restart. 2.55.0 adds one additive migration
(`0227_mobile_unifiedpush.sql`, backward compatible). From 2.54.0 an open page shows "גרסה חדשה של Arx זמינה" after an update
("רענון" / "אחר כך"; nothing reloads by itself). Nothing new switches itself on. The end-user description (Hebrew, then English) is in
`docs/user-guide/he/19-whats-new-2530-2550_HE.md`. The 2.54.0 and 2.55.0 CHANGELOG sections are still drafts.

**New settings.**

| Where | Key | Default | What it changes |
|---|---|---|---|
| Settings › General › Support › "רשימת תחילת העבודה" (2.53) | `onboarding.enabled` (installation); `onboarding.dismissed` (per user, `/me/prefs`) | `false` on an existing installation; `true` stored once on a fresh one | the getting-started list and its "Welcome" row (see "Getting started and support") |
| Settings › Users and permissions › Two-step verification › "אישור לפני שינויים רגישים" (2.53) | `security.push_approval` | `off` | approve a step-up on the account's phone by typing the number the screen shows (number matching, signed by the phone key); never for once-actions or one's own factors |
| the same card (2.53) | `security.step_up_alarm_pin` | `off` | the personal alarm code answers the step-up of one alarm disarm or zone bypass (same lockout as the alarm screen) |
| WisKey › Schedules › "מצב הביצוע ב־WisKey" (2.53, system administrator) | `wiskey.schedule_execution_status` | `off` | read-only execution status of a schedule sent for the owner's approval in WisKey; Arx never approves or executes |
| no screen; `PATCH /settings`, system administrator (2.53) | `access.station_media_direct_v2` | `off` | station video, talk and listen over the signed direct transport v2; only with bridge 0.10.9 or newer |
| Settings › Access control › Entrance screen switches › "Stations screen display" (a switch, shown to a system administrator only, saved at once); or `PATCH /settings`, system administrator (2.60) | `access.station_caps_only_when_read` | `on` | the door screens enforce the stations' capabilities reported by WisKey only once they were read successfully; `on`: a failed read with nothing verified before keeps the door, talk and video buttons as before, with a note; `off`: they are hidden until a read succeeds. The switch "When a station's capabilities cannot be read, show only what was actually read" is ON for `off` and OFF for `on` |
| Settings › Electricity and devices › "בטלפון: מצלמות לפני שאר הכרטיסים באזור" (a switch; system administrator, saved with the tab) (2.60) | `devices.phone_cameras_first` | `true` | on a phone, an area's automatic layout puts the camera cards before the lighting and the other cards (more cameras a page); with many cameras (paged) the other cards get one page of their own after the camera pages. A phone layout arranged by hand is never re-ordered; `false` = the desktop's reading order as before |
| the new-version card › "אחר כך" (2.54) | browser storage `arx.pwa.update.later` | - | hides the card until the next new version, in this browser |
| add-on option (2.55) | `unifiedpush_servers` | empty = off | Android push without Google (see "Phone app push without Google") |

2.54.0 adds no setting: the confirmations before physical actions, the honest unknown states and the controlled switches are safety
rules, not preferences.

**Behaviour users will notice (2.54.0).**
- *Honest unknown states.* An offline lock or one whose state is unknown is no longer counted or shown as an open door (home
  interface, area row, floor header, building summary; `DeviceCounts.locks_unknown`), and an unavailable alarm panel no longer shows
  "armed" (`alarms_unknown`). Unknown is grey "לא ידוע"; a wholly unavailable panel is "לא זמין".
- *Physical actions confirm.* Pulsing an NVR alarm output names the output, the recorder and the pulse length, with the focus on
  cancel; an outcome without an answer (no answer, time-out, 5xx) is amber "unknown, check on site", red only for a refusal. The
  incoming-call card does not swap under the finger; a door opening with an unknown outcome holds its button. The automation device
  test follows each device's record; a sensitive step and the restore need their own confirmation. Reverting an NVR change whose
  setting changed on the device since then explains that nothing was written and offers "החזר בכל זאת" behind its own confirmation.
- *Controlled switches.* Save-at-once switches (module settings, tickets settings, system settings, schedules, the security and
  integration cards) move only from the saved answer; a refused save leaves them where they were. Device switches are unchanged.
- *The update notice.* The `/me/ws` hello carries `build`; another version than the page's shows the card (also without a service
  worker and on the wall display).
- *Offline behaviour.* A plain read gets a 60 s deadline and ends as "no connection"; a stuck automatic refresh is re-armed. Over remote
  access an unreachable sign-in service keeps the session ("אין חיבור לשרת" / "הכניסה שלך נשמרה. מנסה להתחבר שוב…" / "נסה עכשיו",
  retries after 5, 10, 20 s, then every 30 s); the sign-in form shows only when the session really ended. The step-up dialog (when step-up
  is on) names the action, closes after 90 s or on a route change, and a physical action is not replayed after 120 s.
- *Generator mute rules.* Muting a critical alert needs `generator.manage` and lasts at most 4 hours (a longer request is shortened;
  `muted_until` is the real end); other severities as before (`generator.view`, up to 7 days). An alert raised while muted is sent when
  the mute ends; "ביטול ההשתקה" (`DELETE /generator/alerts/{id}/mute`, behind its own confirmation) ends a mute. A 24 V bank that sagged
  below 16 V is judged as 24 V (latched once seen above 16 V); `battery_nominal_v` 12 / 24 can be set through the API only for now.
- *Billing cycle rule.* Changing the cycle of an account with an issued, sent or paid bill starts the new cycle at the end of the last
  sealed bill (no unbilled gap); a different explicit start is refused (409 `cycle_start_mismatch`) and so is a change while a draft or
  correction is open (409 `cycle_change_open_draft`). An unreviewed automatic draft is no longer deleted by the 30-day draft retention;
  water announces a ready automatic draft (`water.bill_draft`).
- *DST.* Bookings on the change days are stored at the chosen wall-clock hour; the rooms timeline and the resident's time bar place
  entries by the clock, hatch the skipped spring hour (not bookable) and mark the repeated autumn hour "×2". Cancelling one date of a
  recurring entry asks "only this date" or "the whole series".
- *Home screen fit.* 2.53: no page scroll at 1366x768, 1280x800 and 1024x768 in the default information style, in every direction and
  view. 2.54: in the "cards" information style the large-card band folds on the squeeze step (1366x768, 1280x800, 1180 tablet).
- Also: a late answer no longer overwrites a newer choice, a double tap runs once; camera walls and the kiosk re-read the camera list
  every minute; the daily and manual backups no longer block writes while compressing; commands are stamped by the server's clock.

**2.55.0.** The legacy import (see "Data and backups"), Android push without Google (see "Phone app push without Google"), the pilot
rollback runbook and the release check's backward-compatible-migration rule. "Storage full" instead of "unexpected error" when the
disk fills at save time; a clock jump no longer hides the "NVR disconnected" alert or drops a recording-coverage gap. With the low
findings of the 2.52 deep review: off-box target administration from the local network only (see "Data and backups"); mapping an area
that belonged to no building into one needs installation-scope permission (see "Calendars, presence and several buildings"); a
confirmation before revoking a user's role, deleting a water price version or a scheduled temperature report; the map room card's "all
off" says how many devices stayed on; the events centre says when it hit its 500-row limit; the audit log uses the installation's time
zone; a server error without an error model reads as "the server refused the request (status)"; in the English home interface the
dimmer fills from the left.

**Admin notes.** Off-box administration is local-network only; mapping an unmapped area into a building needs installation-scope
permission; Android push via UnifiedPush is off until the owner sets `unifiedpush_servers` (owner steps under "Phone app push without
Google"); the WisKey station media v2 switch has no screen and changes nothing below bridge 0.10.9.
