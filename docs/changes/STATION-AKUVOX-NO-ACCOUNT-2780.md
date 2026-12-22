# STATION-AKUVOX-NO-ACCOUNT-2780 - a station's picture without an Arx account, and only the actions a station supports

## State and next step

| | |
|---|---|
| Branch | `pilot/STATION-AKUVOX-NO-ACCOUNT-2780`, from `9906e1688` (`pilot/STATION-LIVE-TOGGLE-2770`); 2.77.0 as released (`release/2770-all`, `97669d080`) is merged into it, the base of 2.78 |
| Status | **REVIEW** |
| Found | on a real installation with WisKey rc.27, 2026-12-21; built and tested without any site, lab or station |
| Migration / new setting / new route | none |
| Next step | the 2.78 train merges it |

## 1. The picture's path when Arx has no video account

WisKey rc.27 publishes an Akuvox station's host and its RTSP route. Until now a host alone chose the station's own source, so a station
Arx had no account for answered `no_credentials` although its picture was available through the station's camera in the platform (the path
of AKUVOX-MEDIA-2700, used while there was no host).

The rule now (`services/station_camera_source.py` `direct` / `route`):

| The station has | Arx account | Path |
|---|---|---|
| a host of its own | yes (its own, or the shared one) | the station's own source, as before |
| a host of its own | no | the station's camera in the platform; without that path: `no_credentials` |
| no host, or a contract row without a media route | either | the station's camera in the platform, as before |

* **One decision for every reader**: the camera access of the overview, the still route, the live descriptor and the live stream all ask
  the same function.
* **At run time**: the decision is made on every request, so an account added or removed while Arx runs changes the path at the next one.
  `reconcile` removes the stream of the old path (`host_reported` when the station's own source takes over, the new reason `no_account`
  when the account went).
* **Never two cameras**: both paths serve one stream name (`smplwise_wiskey_<station>`); a station has one card and one stream.
* **An account whose stored password cannot be opened is an account**: the path stays direct and fails closed, so the administrator sees
  it. The same holds for a wrong password: Arx does not try another path behind the administrator's back.
* **Permissions are unchanged**: the first read of a platform camera's source still needs an administrator, or the camera's live video
  switched on (`needs_admin`).
* The account query runs once per overview answer, and the bridge's state is asked at most once.

## 2. The words point to the real place

The still's text and the server's 503 `source_not_configured` said the account is set in the add-on's options. They now name the card that
holds it: **הגדרות ‹ חיבורים ‹ "מצלמות עמדות WisKey"** (English: Settings › Connections › "WisKey station cameras"; the server's
texts keep their own `›`). The confirmation of
removing a station's account no longer promises that the picture is gone: it may have another path.

## 3. The station's name on the entry center's card

The state badge stood in the name's row and took a third of it. It moved to the line under the name, beside the small text, so the name has
the head's whole width. The badge is 5 px taller than that text line; the 5 px come out of the space under the head, so a card whose name
fits one line keeps its height, and a name that wrapped only because of the badge takes a line less. That line is running text: the last
contact of an offline station starts beside the badge and wraps under it, so a narrow card does not grow by a line. The clamp is three lines (it was
two), and the whole name stays the tooltip. At a read-only station with nothing to show under the facts there is no empty action row.

## 4. The station's drawer: capabilities and actions

**"The station's capabilities could not be read".** `hikvision_intercom/stations/capabilities` requires a `parameters` object in the
frame. Arx sent none, so every read was refused as `invalid_fields` and every station was "not read". The frame is now exactly
`{type, id, parameters: {}}`.

**What a report without actions means.** rc.27 observes the picture and the video of a Hikvision station and reports every action (relays,
talk, listen, every write) as `unknown`. By the reader's strict rule that would hide the doors, talk and people of a working station once
the read succeeds. The rule:

* a station of a write-approved maker whose report does not state one supported action is answered with `unknown_as_before: true`, while
  the administrator's switch `access.station_caps_only_when_read` keeps today's behaviour (the default);
* at such a station what is `unknown` is offered as before (reason `actions_not_reported`), and the station's details say so;
* `unsupported` is still refused, a relay beyond the reported count is still refused, and one reported action brings the strict rule back
  for the whole station.

**A station that is read only.** Whether a station is read only no longer waits for a successful capabilities read: the maker WisKey names on
the station's overview row counts too, by the same allow-list (`WRITE_APPROVED_PROVIDERS`), on the server and in both screens. A row that
names no maker changes nothing. At a read-only station there is no announcement, call or door, and no note that actions are shown "as
before"; its details say it is read only, and that its capabilities were not read yet when that is so. The installation switch
`access.akuvox_writes_allowed` applies as before.

**The picture of a station that reports only its video.** Arx takes a still from the station's video stream, so a station that reports its
video as supported and its still as `unknown` is shown (`canStill`); a still reported as `unsupported` is not asked for.

## Files

* Server: `services/station_camera_source.py`, `services/wiskey_camera.py`, `services/intercom_media.py`, `routers/access_control_stills.py`
  (part 1); `services/wiskey_station_caps.py`, `services/akuvox_readonly.py`, `services/intercom_sync.py`,
  `routers/access_control_station_caps.py`, `wire/access_control_station_caps.py` (part 4); `error_text_en.json`.
* Browser: `access-control/station-caps-logic.ts`, `components/sw-incoming-call.ts`, `screens/wiskey-overview.ts`,
  `screens/wiskey-stations-views.ts`, `screens/system-setup.ts`, `i18n/station-caps.ts` and the English of every new text;
  `api/generated/wire-access-control-station-caps.ts` (generated).
* Tests: `backend/tests/test_station_akuvox_no_account_2780.py`, `backend/tests/test_station_actions_2780.py`,
  `frontend/tests/unit-station-akuvox-2780.spec.ts`, `frontend/tests/evidence-station-akuvox-2780.spec.ts` (new);
  `test_station_caps_2600.py` (the frame; the gate's vectors, `frontend/tests/fixtures/station_caps_2600.json` generated again) and
  `test_akuvox_media_2700.py` (a station with a host and no account is `ready` through its platform camera);
  `frontend/tests/fixtures/akuvox_readonly_2610.json` generated again (the new field).

## Tests

**Red first** (`65a6aa5b3`, the tests without the code; runner):

| Check | Result |
|---|---|
| `test_station_akuvox_no_account_2780`, `test_station_actions_2780`, `test_station_caps_2600`, `test_akuvox_media_2700` | 35 failed, 63 passed |
| `evidence-station-akuvox-2780` (desktop, tablet, phone) | 18 failed |
| The name test with its final measure, on the same old code | desktop: a line cut, tablet: two lines cut, phone: the name fits (passes) |

**With the code, before the merge of the 2.77 train** (runner, `d921de0f5`):

| Check | Result |
|---|---|
| Backend, 41 files: every `test_akuvox_*` and `test_station_*`, intercom, intercom media, secrets, janitor, station encryption, media v2, live join, listen and talk gates, the wire and i18n ratchets, automation scope, the people CSV | 1890 passed, 0 failed |
| Unit specs of stations, Akuvox, i18n, RTL and the entry center | 195 passed, 2 skipped |
| The whole unit suite (`9e704f318`) | 7120 passed, 34 skipped, 1 failed: the path separator, fixed in `e44e17143` (the file passes in the row above) |
| `npm run build`, ESLint on every changed file | clean |
| The branch's entry check (`d921de0f5`) | ok (tsc, 84 backend tests) |

The row's own evidence spec after the correction of its measure (`27dc000d9`, PC): 18 passed (desktop, tablet, phone).

**On the head merged with 2.77.0** (`6519c3539`, runner):

| Check | Result |
|---|---|
| `npm run build`, the types of the tests, ESLint on the changed files | clean |
| The row's evidence spec (desktop, tablet, phone) | 18 passed |
| Backend neighbours, 45 files, the four page-access files of 2.77 among them (2054 tests) | 2053 passed, 1 skipped |
| Unit specs of stations, Akuvox, i18n, RTL and the entry center | 195 passed, 2 skipped |
| Neighbour screens and layouts (evidence and layout specs) | shards 1, 3 and 4 of 4: 230 passed, 176 skipped, 0 failed; shard 2 was stopped by the clock at 41 of 203 and runs again by file (below) |
| Specs with pixel pictures | 230 passed, 159 skipped, 10 different: nine of the entry center, intended and taken again (then 28 passed, 0 failed), and one of the people screen (below) |

The design ratchet (PC, `50ee927ac`): no count above the baseline.

The evidence spec found one real fault on the way: at 1024 px the last contact of an offline station moved to a line of its own and the card
grew by 21 px; corrected in `ba9030ceb` (part 3), the test unchanged.

**Seen once in the people screen, which this row does not touch**, on a runner under load:

* `pixel-wiskey-people-writes` "the cards with a removal question and the photo ready to save" (phone): a focus ring around one button in the
  picture; not taken again. 3 of 3 passed when run again.
* `layout-wiskey-messaging` "domus light": the message dialog did not open within 5 s.

Both run on 2.77.0 as released and on this branch under the same conditions; the result is reported to the train.

**NOT_RUN**: a real station, a real installation, a real WisKey; the evidence specs that need the WisKey fixture backend
(`evidence-wiskey-camera`, `-credentials`, `-actions`, and part of `-stations`), which are not part of the gate either.

## Pixel baselines

Nine pictures of the entry center are taken again on the runner, after each kind of difference was looked at: the state badge stands on the
line under the station's name, and the card of an offline station is 3 px taller. `layout-audit30h-wiskey` (`overview-classic-light-1440`)
and `pixel-round4-leftovers-2390` (`wk-overview-` classic and domus, light and dark, 1440 and 390).

## Evidence

`docs/design/evidence/STATION-AKUVOX-NO-ACCOUNT-2780/`: the entry center and the drawers, desktop, tablet and phone. Hebrew, light, the
mocked backend, invented stations.

## Compatibility and rollback

* The packages of WisKey rc.23 and rc.27 were read: both require the `parameters` field for this command. An earlier version was not
  checked. Where WisKey does not list the command nothing is sent, as before.
* `unknown_as_before` is a new field of the station capabilities answer; a browser that does not know it applies the strict rule, a browser
  that does treats a missing field as false.
* Rollback is a revert: nothing is stored.

## Registry lines

* `management/tasks.json`: `STATION-AKUVOX-NO-ACCOUNT-2780` (REVIEW), depends on `STATION-LIVE-TOGGLE-2770`; requirement
  `R-STATION-AKUVOX-NO-ACCOUNT-2780-1` ("A station's picture uses Arx's own account when there is one and the platform's camera when there is
  none; a screen offers only what a station supports, and says where the account is set"); acceptance
  `AT-STATION-AKUVOX-NO-ACCOUNT-2780-1`.
* `management/test_catalog.json`: `AT-STATION-AKUVOX-NO-ACCOUNT-2780-1` - the four new test files above; on a real installation: NOT_RUN.
