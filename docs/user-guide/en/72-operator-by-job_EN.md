# Operator and installer guide by job (up to 2.59) - English index

Source: original (English index of `docs/user-guide/he/72-operator-by-job_HE.md`)

The guide itself is in Hebrew: `docs/user-guide/he/72-operator-by-job_HE.md`. This file is an index for English readers: what each
section covers, the version each item came in, and the full Hebrew page to read next. It adds no content of its own.

Items marked 2.59 belong to release 2.59.0, which was still in its release gate when the page was written (not released).

| # | Section (Hebrew heading) | What it covers | Versions | Full page |
|---|---|---|---|---|
| 1 | התקנה ראשונה באתר (first install at a site) | The getting-started list; the setup wizard; import from the old system (1.5.27); installer branding and the new "placement" tab (installer logo beside the developer logo or the SmplWise logo; all screens or sign-in and home only); hand-over | 2.53, 2.55, 2.59 | `he/70-setup-wizard_HE.md`, `he/71-getting-started-support_HE.md`, `he/60-backup_HE.md` |
| 2 | הוספת מקליטים ומצלמות (adding recorders and cameras) | Adding a recorder and the connection test that names the reason and the next step; the Provision vendor-auth box (API server > encryption type = Base64); the TLS compatibility level for old devices (pinned certificate only, never below TLS 1.2); push-only Provision recorders: map TCP port 18091 for Arx on the host, choose "events: push from the device", copy the push target (address, port, path, heartbeat) into the NVR's alarm-server page, verify read-only; finding cameras on the network and adding cameras without a recorder | 2.50, 2.58, 2.59 | `he/30-cameras_HE.md`, `he/70-setup-wizard_HE.md` |
| 3 | אזורים ומסכי מצלמות (areas and camera screens) | Buildings / floors / areas and several buildings; the camera wall at scale (pages, one toolbar row, full wall, filter by recorder / area / name, live budget per page, sub stream above 16 tiles, WebRTC -> MSE on the wall); the wall settings with defaults; kiosk and saved views (up to 200 cameras, 8x6, `?view=`); the single-camera player (digital zoom, mini-map, "how the video arrives", keep the screen on, picture-in-picture); the "WebRTC outside the site" check | 2.50, 2.55, 2.56, 2.59 | `he/30-cameras_HE.md`, `he/20-map_HE.md`, `he/40-devices_HE.md` |
| 4 | משתמשים, תפקידים ואימות דו־שלבי (users, roles and two-factor) | What came in 2.51-2.53 (one place for every sign-in method, the remote sign-in policy, confirmation before sensitive changes - off by default, approve on the phone, the personal alarm code, "my account" in the home interface); "last used" and a masked network address for every key (2.59); administrator steps | 2.51, 2.52, 2.53, 2.58, 2.59 | `he/81-roles_HE.md`, `he/82-second-factor_HE.md` |
| 5 | הממשק הביתי (the home interface) | Favourites (drag, holes), scenes (lock suggestion, confirmation for sensitive scenes, "not known whether the scene ran"), several buildings, the wall panel's rest screen and night mode, honest unknown states, shades (mark then confirm, the shade panel, up to 4 shared favourite positions, tilt) | 2.50, 2.52, 2.54, 2.56, 2.58, 2.59 | `he/23-home-interface_HE.md`, `he/45-wall-mode_HE.md` |
| 6 | האינטרקום WisKey (the WisKey intercom) | The intercom system card and the service permission (read only); visit filters; emergency release by the person who released; installing WisKey from a signed package uploaded by hand in Settings > Security > access-control readings, card "WisKey version": upload, install, restart notice and "I restarted", rollback, lab vs customer site, downgrade rules | 2.52, 2.56, 2.58, 2.59 | `he/50-wiskey_HE.md` |
| 7 | גיבויים ויומנים (backups and logs) | Backups that do not block the system, "storage full", going back to the previous version with the right automatic backup, off-box copies managed from the local network only, the redacted log export, reporting a problem, WisKey package backups | 2.54, 2.55, 2.59 | `he/60-backup_HE.md`, `he/83-updates_HE.md`, `he/71-getting-started-support_HE.md` |
| 8 | פתרון תקלות (troubleshooting) | Three tables: screen messages (unknown outcome, not sent, scene confirmation, the connection component that needs one restart, WisKey restart notice and refused package); every NVR connection-test reason and its cure; video and events (push-only recorder, unmapped port, stuck tiles, stills instead of live video, empty filter, remote MSE, screen may turn off) | 2.54, 2.58, 2.59 | `he/95-troubleshooting_HE.md` |

## Open items (TODO(verify) in the Hebrew page)

1. The exact host screen where port 18091 is mapped for Arx (checked against the configuration file, not the screen).
2. Whether the Android app 2.1.1 has shipped (needed to register a new phone key since 2.58).
3. The recommended way to restart after a WisKey package install (Arx's restarts card or outside Arx); Arx never restarts by itself.
4. Every 2.59 item until 2.59.0 is released, and the final wording of labels whose screens have not had their visual checks yet.
5. The camera-wall example values are a release-note recommendation, not a measurement.
