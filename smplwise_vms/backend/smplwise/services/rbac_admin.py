"""RBAC administration behind routers/access.py (CR-SPLIT-ACCESS-2440; review 05:P2-09, 05:P2-07): the permission label
catalogue (`PERMISSION_LABELS`, `SYSTEM_PERMISSIONS`, `SENSITIVE`), the shaping of users and bindings, the delegation rules (T082),
the last-administrator guard, session termination, the binding writes (`validate_binding`, `insert_binding`, `revoke_one`), the
delegated directory and the custom-role checks and impact.

All of it lived in the router and was imported back from there by five services and four routers; it is moved here unchanged
(same statements, same texts) and routers/access.py re-exports every name."""
from __future__ import annotations

import datetime as dt
import json
import sqlite3
from contextlib import contextmanager
from pathlib import Path
from typing import Any, Iterator

from fastapi import Request
from pydantic import BaseModel, Field

from .. import correlation_id, inside_only
from ..audit import audit
from ..db import bump_permission_revision, get_setting, new_id, now_iso, permission_revision, unlocked
from ..errors import ApiError
from ..i18n import CATALOGUE, t, text
from ..rbac import Evaluator, INSTALLATION, LEGACY_PERMISSIONS, LOCAL_ID_PREFIX, Principal, ROLES, STATION, STATION_PERMISSIONS, _active_bindings, all_roles, authorize, camera_floors, effective_permissions, entry_names, expand_legacy, permissions_anywhere, admin_count as rbac_admin_count, require, role_name, role_permissions, scope_name
from ..remote_channel import is_remote
from . import arx_admins, customer_rights, playback as pb, revocation
from .timeutil import parse_utc


PERMISSION_LABELS: dict[str, str] = {
    "map.read": "צפייה במפה",
    "entity.state.read": "מצב ההתקנים",
    # devices.read (CR-007 slice 1): the read-only "חשמל והתקנים" area - HA floors → areas → per-domain cards with live
    # counts. Granted like map.read (viewer and above, not kiosk); a floor-scoped binding narrows it to the entities
    # placed on those floors exactly as entity.state.read does in routers/ha.py. Control is a separate permission
    # (devices.control, slice 2) and is never implied by this one.
    "devices.read": "צפייה בחשמל והתקנים",
    # devices.control (CR-007 slice 2): one-tap single-entity actions from the devices area, for the everyday domains
    # only - light, switch, input_boolean, cover, climate, fan, media_player (services/ha_scope.DEVICES_CONTROL_DOMAINS).
    # It never reaches a lock, the alarm panel, a siren, a script, a scene or a button: those stay behind
    # ha.entity.control (plus door.unlock / alarm.disarm for the sensitive ones), enforced in routers/ha.py and tested.
    # Floor-scoped exactly like devices.read (the entity's own placement, not HA's floor). Granted by default to
    # operator, site_admin and system_admin - NOT to viewer / kiosk, and NOT to editor (coordinator ruling on the
    # slice-2 review, 2026-09-28, keeping the recorded decision below that editor holds no control permission at all).
    "devices.control": "שליטה בהתקן בודד (חשמל והתקנים)",
    # devices.control_bulk (CR-007 slice 3): the floor menu, the area popover and the building buttons of the devices
    # area - "turn off the lights / close the covers / turn off the climate / turn off the screens / turn everything
    # off" for a building, an HA floor or an HA area, many physical devices from one click, each behind a confirmation
    # dialog and the server's own `confirmed: true`. It reaches ONLY lights, switches / input_booleans, covers (never
    # a door / garage / gate cover), climate, fans and media players - never a lock, the alarm panel, a siren, a script,
    # a scene, a button or a switch placed on the map as a door (services/device_bulk.py), and never a switch an
    # administrator (or the CR-019 classifier) protected from group actions. Treated like access.release:
    # granted by default ONLY to site_admin and system_admin (not operator, whose devices.control stays single-entity),
    # listed in sensitive_permissions_not_implied, so a custom role grants it to one person only by naming it among its
    # sensitive permissions. Floor-scoped like devices.control (the entity's own placement): a floor binding runs floor
    # and area actions over the entities placed on its floors; a building action needs installation scope.
    "devices.control_bulk": "פעולות מרוכזות בחשמל והתקנים: כיבוי תאורה / מיזוג / מסכים וסגירת תריסים לאזור, קומה או מבנה",
    "video.live": "שידור חי",
    "wall.view": "מסך קיר (קריאה בלבד)",
    "video.playback": "ניגון הקלטות",
    "events.read": "צפייה באירועים",
    "events.ack": "סימון אירועים כטופלו",
    # CR-SHIFT114 (r114): the shift / 24-hour summary. Holding it opens the screen; every section inside needs its own module's right (operator, site_admin, system_admin).
    "reports.shift": "סיכום משמרת: מה קרה בבניין (סעיפים לפי ההרשאות שלך)",
    # SHIFT-ROSTER-2820: judged on the team's place (installation or building); a member and a team's manager need neither
    "shift.view": "משמרת: מי עובד, הלוח והאירועים",
    "shift.manage": "משמרת: ניהול צוותים, שיבוץ, היעדרויות ואירועים",
    "map.import": "ייבוא תוכניות",
    "map.edit": "עריכת מפה",
    "map.publish": "פרסום תוכנית",
    "placement.edit": "הצבת ציוד על המפה",
    "views.edit": "עריכת תצוגות",
    "catalog.manage": "ניהול ספריית העצמים",
    "site.content.configure": "הגדרות תוכן מקומיות",
    "system.configure": "הגדרות מערכת",
    "sources.configure": "הגדרת מקורות (NVR / go2rtc)",
    "identity.directory.read": "צפייה בספריית המשתמשים",
    "identity.local.manage": "ניהול משתמשי Arx (יצירה, קישורי כניסה, השבתה)",  # USR2: system_admin only, never delegable, never in a custom role
    "rbac.assign": "שיוך תפקידים",
    "rbac.roles.manage": "ניהול תפקידים",
    "audit.read": "צפייה באודיט",
    "backup.manage": "גיבוי ושחזור",
    "system.update": "עדכון המערכת",  # CR-021: check for and (S3) install a new version; system administrators only, never delegable
    # USR1 (docs/design/USR1_HA_USERS_FROM_ARX.md): create home-system users (ordinary, never administrators) with one Arx role,
    # and deactivate / activate / delete ONLY the users Arx itself created. A SYSTEM permission (built-in system_admin only,
    # never a custom role, never delegable: the security spec gives site administrators no home-system management); the actor
    # must also be an active home-system administrator in the synced directory (routers/ha_users.py).
    "users.ha_manage": "ניהול משתמשי מערכת הבית: יצירה, השבתה ומחיקה",
    # HMACACT2-295 (CR-034 section 7): starting or resuming a bridge key rotation. Sensitive, installation scope, system_admin only, never delegable,
    # never in a custom role (SYSTEM_PERMISSIONS). The route also still requires a system administrator.
    "bridge.key.rotate": "החלפת מפתח הגשר (הפעלה והמשך)",
    # PARTNERAPI113-295 (owner answer 166): the partner interface - partner tokens, webhook targets, secrets, the delivery log. A SYSTEM permission:
    # built-in system_admin only, never in a custom role, never delegable; a local Arx identity needs the second factor for it.
    "partner.manage": "ניהול ממשק השותפים: אסימונים, יעדי הודעות ויומן משלוחים",
    "video.export": "ייצוא וידאו",
    # EVIDENCE-LINK-2680: hand an investigation file to somebody outside by a temporary protected link (site_admin, system_admin; SENSITIVE; the
    # feature itself is OFF until switched on). Also needed: cases.manage on the whole file and video.export on every camera in it
    # PAGE-ACCESS-2770: held by built-in roles from the start and missing here, so no custom role could carry them ("add permission" of their pages)
    "cases.manage": "תיקי חקירה: צפייה, יצירה ועריכה",
    "rules.manage": "חוקי התראה: צפייה, יצירה ועריכה",
    "cases.share": "תיקי חקירה: מסירת תיק לגורם חיצוני בקישור מוגן",
    "ha.entity.control": "שליטה בהתקנים",
    "audio.talk": "דיבור דו־כיווני",
    "camera.ptz": "שליטת PTZ",
    # NN5 F2 (Frigate control, docs/changes/CR-029-FRIGATE-PROVIDER.md): the only permissions that write to a Frigate recorder. Every one is checked on the
    # camera it changes (profile: installation) AND needs its write class switched on for the recorder (system.configure, off by default). analytics.review
    # (operator and above, not sensitive) mirrors "reviewed" to Frigate; the other four are sensitive and held by site_admin and system_admin only.
    # camera.ptz (existing, held by no built-in role) is the PTZ step permission; the PTZ class is also behind a code flag that is OFF.
    "analytics.review": "Frigate: סימון פריטי סקירה כנסקרו גם ב־Frigate",
    "analytics.control": "Frigate: מתגי ניתוח של מצלמה (זיהוי, תנועה, שמע, התראות)",
    "analytics.record_control": "Frigate: הפעלה וכיבוי של הקלטה, צילומי תמונה והמצלמה עצמה",
    "analytics.profile": "Frigate: החלפת פרופיל פעיל",
    "analytics.events": "Frigate: שמירת אירוע מעבר לשמירה הרגילה ותיקון תווית",
    "analytics.exports": "Frigate: ייצוא קטע מצלמה בתוך Frigate (יצירה, שינוי שם, מחיקה של ייצוא שנוצר כאן)",
    "analytics.cases": "Frigate: תיקי תיעוד ב־Frigate (יצירה, שינוי שם, מחיקה של תיק שנוצר כאן)",
    "door.unlock": "פתיחת דלת",
    # CR-010 (אבטחה › אזעקה): the intrusion alarm section. alarm.view reads the panels and their zones (viewer and above,
    # not kiosk); alarm.arm arms a panel (operator and above - arming raises protection); alarm.disarm (T079, sensitive)
    # disarms, now granted by default to site_admin and system_admin like access.release; alarm.bypass (sensitive)
    # bypasses / restores one zone of a panel through the control the server paired with it - site_admin and
    # system_admin. All four are scoped like entity.state.read: installation-wide, or the panels placed on the
    # holder's floors (services/ha_scope.py). A custom role grants disarm / bypass only by naming them as sensitive.
    "alarm.view": "צפייה באזעקה ובחיישניה",
    "alarm.arm": "דריכת אזעקה",
    "alarm.disarm": "ניטרול אזעקה",
    "alarm.bypass": "עקיפת חיישן אזעקה (הוצאת אזור מהגנה)",
    # CR-014 (תזמונים, owner decision 2026-09-30): who edits schedules is a permission the owner grants to any user or role.
    # schedule.view reads them (site_admin, system_admin); schedule.manage creates / edits / enables / runs / deletes /
    # restores (site_admin, system_admin; sensitive - a custom role names it among its sensitive permissions);
    # schedule.sensitive adds the sensitive classes - alarm, locks, doors and gates (system_admin only; sensitive). All
    # three are scoped like devices.control (the action entity's own placement) and never implied by another permission.
    "schedule.view": "צפייה בתזמונים",
    "schedule.manage": "ניהול תזמונים: יצירה, עריכה, הפעלה והשבתה, הרצה מיידית, מחיקה ושחזור",
    "schedule.sensitive": "תזמון פעולות רגישות: אזעקה, מנעולים, דלתות ושערים",
    # CR-017 (אוטומציות · סצנות · סקריפטים, owner decisions 2026-10-01): six permissions, all scoped like devices.control - by the placement of the
    # item's TARGET entities (HA areas and floors are never a scope). there is NO view-only permission (owner decision 2026-10-01): who may not edit and save automations does not see them at all (at most they activate scenes and run scripts they may);
    # automation.manage creates / edits / enables / disables / runs / deletes automations, scene.manage the scenes (capture, edit), script.manage the
    # scripts (all SENSITIVE: a custom role names them among its sensitive permissions); script.run runs scripts (not sensitive); automation.code_view is
    # the second side of the editor's "builder / code" toggle (SENSITIVE). A step that arms, disarms, unlocks, locks, sounds a siren or moves a door needs the
    # same grant manual control needs at that entity (owner decision 6ג) - there is no separate "sensitive content" permission.
    "automation.manage": "יצירה, עריכה, הפעלה/השבתה, הרצה ומחיקה של אוטומציות",
    "scene.manage": "יצירה, צילום ועריכה של סצנות",
    "script.run": "הפעלת סקריפטים",
    "script.manage": "יצירה ועריכה של סקריפטים",
    "automation.code_view": "תצוגת קוד בעורך (הצד השני של המתג \"בונה · קוד\")",
    # screen.personalize (home redesign, owner decision 2026-09-30): the home screen's PERSONAL override - a direction of
    # its own and the user's own widget on / off / size / order (frontend החשבון שלי › המסך שלי, /me/prefs `home.personal`).
    # Presentation only, so it is not sensitive and is never implied by another permission; held by no default role except
    # system_admin - the owner grants it to one person through a custom role plus a binding. The server checks it on every
    # write AND every read: a stored value of a user who lost it is ignored (services/home_screen.py apply_personal).
    "screen.personalize": "התאמה אישית של המסך שלי",
    # CR-018 (התראות, owner decision 4b 2026-10-01): notify.manage is the ONE permission over what is sent - the settings tab "התראות": per-source
    # policies with recipients and channels, quiet hours and the pass-through matrix, escalation, lock-screen detail, retention, outgoing mail, and
    # everyone's delivery log. Installation scope, held by system_admin only, in sensitive_permissions_not_implied (a custom role grants it to one
    # person by naming it among its sensitive permissions). Receiving a notification needs NO permission - a user gets only what they may see.
    "notify.manage": "ניהול התראות: מקורות, נמענים, ערוצים, שעות שקט, הסלמה, דואר יוצא ויומן מסירה",
    # CR-027 (the phone app): presence.report lets a signed-in person register THEIR OWN phone and report what it shares
    # (held by every default role but kiosk - a kiosk display is not a person); presence.sensors.view (system_admin) sees
    # everyone's registered devices, what each one shares and its current presence state. Presence settings (the master
    # switch, the allowed sensors, the employee notice, the required-sensors policy, retention) are system.configure.
    "presence.report": "רישום המכשיר הנייד שלי ודיווח נוכחות",
    "presence.sensors.view": "צפייה במכשירים הניידים של כולם ובמה שהם משתפים",
    # BUILDING-PRESENCE-2271 (board r339): the anonymous "is the building / a room occupied" signal of the sensors the owner tagged (no person,
    # no phone). Administrators and site managers by default; the cockpit's trigger / condition read the same sensors.
    "presence.building.view": "צפייה בנוכחות במבנה ובחדרים (אנונימי: חיישני נוכחות מסומנים, ומספר האנשים בשורת הנוכחות של אזור - בלי שמות)",
    # WHOIN034-295 (board r034): presence.view opens "מי במבנה" - who the phone app currently places inside, by floor and area. Scoped like
    # the map (a floor-scoped holder sees that floor only; a person placed on a site only needs installation scope). system_admin only by
    # default and SENSITIVE (a custom role names it among its sensitive permissions): it shows where named people are right now.
    "presence.view": "צפייה במי שנמצא במבנה (מסך מי במבנה)",
    # 2.29.0 (owner decision 10, 2026-10-29): fire.acknowledge - a NEW, SEPARATE permission to acknowledge a fire alarm on the building board. SENSITIVE and held by no built-in role
    # (a custom role names it explicitly). Fire detection is NOT a product feature yet: no integration reports a fire, so nothing on the server checks this permission today; the
    # frontend alarm UI (off by default, option ui.xs fire_ui) reads it from /me and is demo-only until an integration exists.
    "fire.acknowledge": "אישור קבלת אזעקת אש (לוח הבניין; אין עדיין חיבור לגילוי אש)",
    # CR-TIMESCRUB101 section 6/7 (owner-approved 2026-10-24): the PAST of the presence sensors (motion / occupancy / presence) on the
    # historical map's time scrub - it tells who was where, so it is not implied by devices.read: floor scope, site_admin and system_admin
    # by default, in sensitive_permissions_not_implied; every serving writes one audit row per (user, floor, day) (history.presence.view).
    "history.presence": "היסטוריית נוכחות במפה ההיסטורית (חיישני תנועה ונוכחות בעבר)",
    # CR-015 (מולטימדיה · מסכים ושלט, docs/architecture/MEDIA_API.md 6 / CR 6.1): six permissions, all scoped like devices.control (the
    # screen's anchor entity placement; HA areas and floors are never a scope). media.read (viewer and above, not kiosk) sees the
    # page, the cards and the state; media.control (operator and above) sends volume, keys, transport and text; media.power (operator
    # and above) turns a screen on / off and changes its source, app or sound output; media.public (site_admin and system_admin;
    # SENSITIVE - a custom role names it among its sensitive permissions) also lets a caller change content on a screen marked public;
    # media.bulk (same default roles; SENSITIVE) is the floor / area "כבה מסכים"; media.layout (site_admin and system_admin) edits the
    # screens page and the remote. Merging devices, kinds, approval, the public flag, audio links and profiles are system.configure.
    "media.read": "צפייה במסכים ובמולטימדיה",
    "media.control": "שליטה במסכים: עוצמה, מקשים וניגון",
    "media.power": "הדלקה וכיבוי של מסכים והחלפת מקור",
    "media.public": "מסכים ציבוריים: החלפת מקור ואפליקציה והקלדה",
    "media.bulk": "כיבוי מרוכז של מסכים בקומה או באזור",
    "media.layout": "עריכת מסך המולטימדיה והשלט",
    # CR-016 (נגנים, רמקולים וקבוצות): media.group (operator and above) joins and leaves rooms, sets a group's volume and starts a saved group - it also
    # needs media.control at EVERY member's anchor; a group of four rooms or more, or one that spans more than one floor, needs a confirmation, and a
    # group over the whole building needs media.bulk as well. Not sensitive. Saving a group (the presets) is media.layout.
    "media.group": "קיבוץ רמקולים וקבוצות שמורות",
    # CR-016 phase 2b (the direct Music Assistant connection, CR 17.4): media.browse (operator and above, the media.group pattern) opens the library tab of a
    # player - browse and search; starting an item stays media.control. media.queue (operator, site_admin, system_admin, like media.browse; a custom role may add it) moves,
    # deletes, plays next and clears queue rows - with media.control, and at every follower's anchor when the queue is a live leader's. Neither is sensitive.
    "media.browse": "עיון וחיפוש בספריית המוזיקה",
    "media.queue": "עריכת תור הניגון",
    # CR-028 (שדר למסך): media.cast (operator, site_admin, system_admin; not sensitive) starts, extends, switches and stops a cast of a camera to a
    # media screen within scope (the screen's anchor placement, like media.control) - with video.live on the camera, and only to a screen the
    # administrator allowed (system.configure, per screen, off by default). Stopping anyone's cast on a screen is also media.bulk there.
    "media.cast": "שידור וידאו של מצלמה למסכים",
    # MU2 (הכרזות קוליות): media.announce (site_admin, system_admin; SENSITIVE, a custom role names it explicitly) speaks a typed text through the speakers the administrator
    # allowed for announcements, by room or by device, and lets a rule carry an announce action. Installation scope; the setup and the test button are system.configure.
    "media.announce": "הכרזה קולית ברמקולים",
    "nvr.config.write": "כתיבה להגדרות ה־NVR",
    "nvr.config.events": "NVR: הפעלת התראות (Notify Surveillance Center) ולוחות זימון",
    "nvr.config.detection": "NVR: עריכת אזורי זיהוי תנועה ורגישות",
    "nvr.config.privacy": "NVR: עריכת מסכות פרטיות",
    "nvr.config.smart": "NVR: עריכת כללי Smart Event",
    "nvr.config.schedule": "NVR: עריכת לוח ההקלטה",
    # nvr.configure (CR-020 S2, owner decision 2026-10-03): changing a camera stream's encoding on the NVR (SVC, codec,
    # resolution, bitrate ...) and undoing such a change. The installer's job: a SYSTEM permission (SYSTEM_PERMISSIONS
    # below), held by the built-in system_admin only, never by a custom role, never delegable; checked at installation
    # scope AND on the camera's own chain (T055). It replaced the unused sensitive nvr.config.stream (removed from
    # roles.json; migration 0050 strips it from stored custom roles).
    "nvr.configure": "NVR: שינוי קידוד הזרמים של המצלמות",
    "nvr.config.osd": "NVR: שם ערוץ ו־OSD",
    "nvr.config.time": "NVR: שעון ו־NTP",
    "nvr.record.manual": "NVR: הקלטה ידנית",
    "nvr.record.lock": "NVR: נעילת קטע הקלטה",
    "nvr.alarm_output": "NVR: הפעלת יציאת אזעקה",
    "nvr.storage.test": "NVR: בדיקת דיסק",
    "nvr.system.reboot": "NVR: הפעלה מחדש",
    # CAMERA-REBOOT-2407 (owner decision 2026-11-07): reboot ONE camera through its NVR channel; sensitive, camera-scoped.
    "nvr.camera.reboot": "NVR: הפעלה מחדש של מצלמה",
    "rules.ha_notify": "חוקים: התראה דרך מערכת הבית",
    # access.read is granted broadly in roles.json (viewer and above, not kiosk) on purpose: a product decision mirroring
    # map.read's own breadth, recorded as a deviation in docs/changes/CR-005-ACCESS-CONTROL-INTEGRATION.md (T054). Since
    # CR-036 it covers the stations of the entry center only (online, ringing, doors, camera stills): no person data - B0
    # removed the last-access record, and S3 moved the people directory and the entry log onto access.people.read /
    # access.events.read (below). Station-scoped through services/intercom_authority.py.
    "access.read": "צפייה בבקרת כניסה (WisKey)",
    # access.release (CR-005 §3, phase 3, T054) covers every PHYSICAL WisKey command SMPLWISE offers: door release,
    # call answer / reject / hang up, spoken announcement. Recorded decision 2026-09-27: granted by default ONLY to
    # site_admin and system_admin - the built-in roles that already carry operational authority over real systems
    # (ha.entity.control, rules.manage, rbac.assign; system_admin everything). NOT to viewer / kiosk (read-only roles),
    # NOT to editor (its management permissions are content authoring - maps, views, catalogue - not operational trust,
    # and it holds no control permission at all), and NOT to operator: operator does hold ha.entity.control, and a guard
    # desk is exactly who answers the intercom, but handing real-world door control to that broad role by default is a
    # policy expansion the owner has not decided; a custom role (or a later roles.json change) grants it narrowly.
    # It is in sensitive_permissions_not_implied (like door.unlock), so a custom role must list it explicitly among its
    # sensitive permissions. Installation scope only (stations are not mapped to sites): a site-scoped site_admin does
    # not get it. Narrowing it later = removing it from those two roles in roles.json and the design catalogue.
    # 2.4.9 (owner decision 2026-10-13): the call signal and the announcement moved onto access.call (below), so
    # access.release is the door permission alone (CR-033's one door rule, with door.unlock on the mapped lock).
    # WXPERM (owner decision 2026-10-13): renamed to the door-only access.doors.open (below). access.release stays a known,
    # sensitive LEGACY name (rbac.LEGACY_PERMISSIONS): a custom role saved with it keeps opening doors (and a deny of such a
    # role keeps refusing them); no built-in role lists it any more, and the role editor offers it only to a role that already
    # has it. Kept in the catalogue so stored roles and backups stay valid.
    "access.release": "בקרת כניסה: שחרור דלת (שם קודם של פתיחת דלתות; נשמר לתפקידים קיימים)",
    # access.doors.open (WXPERM, owner decision 2026-10-13): opening a door - the one door rule (services/door_authority.py)
    # on the station's chain, or door.unlock on the mapped lock. Door only: no call, announcement, entry log or people
    # directory (those are access.call / access.events.read / access.people.read). Sensitive (never implied; a custom role
    # names it explicitly), station-scope capable (rbac.STATION_PERMISSIONS). Default: site_admin, system_admin and the
    # door_opener grant role - the roles that held access.release before, so nothing regresses.
    "access.doors.open": "בקרת כניסה: פתיחת דלתות",
    # access.people.manage (CR-005 §3, phase 2 slice A1; owner decision 2026-09-28, answer 1 to the phase-2 brief):
    # create / edit / delete a person in WisKey - identity, phone, active, validity, PIN, cards, station assignments.
    # A configuration write that grants or revokes physical access once WisKey syncs it, so it gets exactly
    # access.release's treatment: granted by default ONLY to site_admin and system_admin, never to viewer / kiosk /
    # editor / operator, listed in sensitive_permissions_not_implied (a custom role must name it explicitly among its
    # sensitive permissions - that is how the owner grants it to one specific person: a custom role plus a binding),
    # installation scope only. Card capture (access.cards.capture, below) and door settings (access.doors.*) are separate
    # permissions; access.read still never implies any of them.
    "access.people.manage": "ניהול אנשים בבקרת כניסה (WisKey): יצירה, עריכה ומחיקה של אנשים, קודי PIN וכרטיסים",
    # access.cards.capture (CR-005 phase 2 slice A2; owner decision 2026-09-28, answer 2 to the phase-2 brief): reading a
    # presented card from a WisKey station's reader into the person editor - it puts a real reader at a door into
    # card-collection mode (PHYSICAL) and ends in a people write (the approved card opens the person's doors once WisKey
    # syncs it). Its own permission, required IN ADDITION to access.people.manage on every capture endpoint, so card
    # enrolment never rides along with the guard-desk access.release nor with people editing alone. Same treatment as
    # access.release / access.people.manage: default ONLY site_admin and system_admin, sensitive (never implied; a custom
    # role naming it among its sensitive permissions plus a binding is the per-person grant path), installation scope.
    "access.cards.capture": "קריאת כרטיס מקורא בעמדת WisKey (מפעיל את הקורא בדלת; דורש גם ניהול אנשים)",
    # CR-036 S3 (WisKey native screens; owner answers 2026-10-11): the split of what access.read used to cover, every one
    # scoped by the access-control station chain (station -> building -> site -> installation, CR-033 D2) and enforced by
    # the one projection filter (services/intercom_authority.py) on everything the add-on serves from WisKey. Owner answer
    # 3: an operator sees names only - the employee number, portraits, phone and profile values need access.people.sensitive.
    # Reads (not sensitive): stations.read = a station's technical details (model, firmware, relays, clock, door programs,
    # hold-open schedules, whether a public code is set - never its value); events.read = the entry log with person names;
    # people.read = people (names, station assignments, groups, validity); admin.read = the Settings status page (health,
    # sync, alerts, the intercom's own action log). Sensitive (never implied; a custom role names them explicitly):
    # events.export (CSV, audited), people.sensitive, call (answer / reject / hang up and spoken announcements - the
    # access.release split so answering a ring needs no door rights; 2.4.9, owner decision 2026-10-13: the call, announcement
    # and TTS-engine routes ride it on the station chain, held by operator, site_admin and system_admin by default - a custom
    # role may carry it too), and the three managers of the write phase (S15/S16) - catalogue entries only until
    # that phase gates its writes on them.
    "access.stations.read": "בקרת כניסה: פרטים טכניים של עמדות (דגם, קושחה, ממסרים, שעון, תוכניות דלת, לוחות החזקה, האם מוגדר קוד)",
    "access.events.read": "בקרת כניסה: יומן כניסות (כולל שמות)",
    "access.events.export": "בקרת כניסה: ייצוא יומן הכניסות לקובץ",
    "access.people.read": "בקרת כניסה: צפייה באנשים (שמות, שיוך לעמדות, קבוצות ותוקף)",
    "access.people.sensitive": "בקרת כניסה: פרטים רגישים של אנשים (מספר עובד, תמונה, טלפון, שדות פרופיל)",
    "access.people.message": "בקרת כניסה: שליחת הודעות וואטסאפ לאנשים",
    "access.call": "בקרת כניסה: מענה לשיחה מעמדה והכרזה קולית",
    "access.admin.read": "בקרת כניסה: מצב מערכת, סנכרון, התראות ויומן פעולות האינטרקום",
    "access.schedules.manage": "בקרת כניסה: עריכת לוחות זמנים של דלתות",
    # WISKEY-OPS-ANSWERS-2400 (owner 04.11, Q10 "a"): the label also names the station maintenance this permission gates
    # (routers/access_control_station_ops.py); built-in holder system_admin only (Q9 "a").
    "access.stations.manage": "בקרת כניסה: עריכת הגדרות עמדה ותחזוקת עמדות (תוכניות דלת, החזקה פתוחה, קודים ציבוריים; סנכרון, סריקה מחדש, רענון בריאות ובדיקת שעון)",
    "access.groups.manage": "בקרת כניסה: עריכת קבוצות ושדות פרופיל",
    # CR-036 S11 (owner decision 2026-10-12, PG): generating a person's PIN - a personal value shown once to the requesting
    # operator and stored, logged, cached or audited nowhere. Its own permission ON TOP of access.people.manage, in an interactive
    # session only (an HA frontend or Arx browser session, never a bearer-token client); sensitive (never implied); default
    # site_admin and system_admin, like access.cards.capture. Scoped by the access-control station chain like the people writes.
    "access.pin.generate": "בקרת כניסה: יצירת קוד PIN לאדם (מוצג פעם אחת למבקש; דורש גם ניהול אנשים)",
    # CR-ARX-WISKEY-SHARED-IDENTITY D5 (owner answer 2, 2026-10-17): approving a time-bounded door grant for an EXTERNAL person (a vendor,
    # a technician) - per station (the access-control station chain), together with people.manage + people.sensitive (+ pin.generate for
    # a code). Sensitive, never implied; built-in holder system_admin only; the owner hands it to a user through a custom role.
    "access.external.grant": "בקרת כניסה: אישור גישה זמנית לאדם חיצוני (ספק או טכנאי)",
    # EXTERNALBUILD-297 (CR-VISITOR105): invite a visitor to the visitor-entrance doors of a station (approved by the host inside the envelope)
    "access.visitor.invite": "בקרת כניסה: הזמנת מבקר עם קוד כניסה זמני",
    # CR-AUTODOORS-295: create, edit, arm and stop the "open a door" blocks of automations - only for doors the person may open
    # themselves (checked at arm time and again at every fire). Opens nothing by itself. Sensitive, never implied; built-in holder
    # system_admin only; may be carried by a station-scope role (rbac.STATION_PERMISSIONS).
    "access.doors.automate": "בקרת כניסה: אוטומציות שפותחות דלתות (הגדרה, חימוש ועצירה)",
    "access.people.stations": "בקרת כניסה: מתן וחסימת גישה לאדם לפי עמדה",
    # CR-039 / DOORWIN-295 (owner decisions 2026-10-13): door windows and emergency controls - four separate sensitive permissions, never
    # implied, on the access-control station chain. Built-in holders: system_admin all four (emergency OPEN: system administrators only),
    # site_admin manage + cancel + emergency lock, operator the guard override (cancel). Everyone else through a custom role.
    "access.windows.manage": "בקרת כניסה: ניהול חלונות פתיחה של דלתות (שעות פתיחה מתוזמנות)",
    "access.windows.cancel": "בקרת כניסה: הפסקת חלון פתיחה פעיל ואימות ידני שהדלת חזרה למצב רגיל",
    "access.emergency.lock": "בקרת כניסה: נעילת חירום של כל הדלתות בהיקף",
    "access.emergency.open": "בקרת כניסה: פתיחת חירום של כל הדלתות בהיקף (פינוי)",
    # EMROLE-295 (owner decisions 2026-10-24): who may give the built-in emergency_open role to a person (guard, temporary guard, reception), with an expiry.
    # System administrators always; the built-in security_manager role (this permission alone) while the setting doors.emergency.grant.by_security_manager is on.
    # Sensitive, never implied, never delegable: it grants the single emergency_open role and nothing else (no rbac.assign, no other role).
    "emergency.open.grant": "מתן תפקיד פתיחת חירום לאנשים (עם תוקף) וביטולו",
    # CR-023 (electricity meters and bills; owner decision 2026-10-04: three permissions only). energy.view: meters, kWh and
    # account status without money (operator and above). energy.bills: money (prices, amounts, bills, PDFs), customer
    # contact fields, and every bill act - draft, issue, mark sent/paid, correct, cancel (site_admin, system_admin; SENSITIVE,
    # never implied). energy.manage: meters, accounts and formulas, customers, prices and VAT, business details, the
    # operational electricity settings (site_admin, system_admin). Installation scope only in v1. The retention values stay
    # behind system.configure and the backup switch behind backup.manage.
    # ZONECOUNT107-295 (CR-ZONECOUNT107): how many people are in an area now and over time (counts only). Sensitive, never implied; judged on every
    # camera that feeds the area; built-in holder system_admin only. The mapping and the switch stay behind system.configure.
    "occupancy.view": "צפייה בספירת אנשים לפי אזור",
    # XSCENARIO109-295 (CR-SCENARIO109 section 17): cross-module scenarios. view + manage: the managers and the system administrator from day
    # one (owner Q6 = 215 b); admin (settings, kill switch, reassign): the system administrator. All three are grantable to any role.
    "scenario.view": "צפייה בתרחישים חוצי מודולים",
    "scenario.manage": "כתיבה ועריכה של תרחישים חוצי מודולים",
    "scenario.admin": "הגדרות תרחישים, עצירת חירום והעברת בעלות",
    "energy.view": "צפייה במונים ובצריכה",
    "energy.bills": "חשבונות: סכומים, לקוחות, הפקה וביטול",
    "energy.manage": "ניהול מונים, קבוצות מונים, לקוחות ומחירים",
    # CR-031 (generator control screen; owner 2026-10-05): generator.view = the live screen, history charts, alerts and their
    # acknowledge / mute (operator and above); generator.manage = detection, the sensor mapping, rated values, thresholds and the
    # alert routing (site_admin, system_admin). View and alerts only: there is NO command to the controller, so no control permission.
    "generator.view": "צפייה בגנרטור והתראותיו",
    "generator.manage": "ניהול הגנרטור: זיהוי, מיפוי חיישנים וניתוב התראות",
    # CR-WATER78 (water meters; owner decisions 2026-10-23): water.view = the tab, meters, consumption, readings (operator and above -
    # NOT viewer: consumption of a tenant's sub-meter is personal data, Q4), scoped by the floors of the meter's entity (Q5); water.ack =
    # acknowledge / mute leak warnings (slice 2; operator and above); water.manage = define / edit / replace / retire meters, manual
    # readings, leak rule defaults, entity ids (site_admin, system_admin; installation scope). The module switch and the retention stay
    # behind system.configure, the backup choice behind backup.manage. No actuation permission: the module never writes a device (Q6).
    "water.view": "צפייה במוני מים ובצריכה",
    "water.ack": "התראות מים: אישור והשתקה",
    "water.manage": "ניהול מוני מים: הגדרה, קישור, כללי דליפה",
    # CR-WATER78 slice 3 (section 16): money of the water billing - prices, amounts, open balances, the bills and every bill action, the
    # customers' contact fields. Sensitive, never implied; site_admin and system_admin by default (operator / viewer: off).
    "water.bills": "חשבונות מים: סכומים, לקוחות, הפקה וביטול",
    # CR-INFRA-ELEVATORS: define elevators and link their state sensors (site_admin, system_admin; installation scope). Viewing the
    # elevators needs no permission of its own: devices.read, scoped by the floors of the linked sensors (routers/elevators.py).
    "infra.elevators.manage": "ניהול מעליות: הגדרה וקישור חיישני מצב",
    # CR-INFRA-TEMPERATURE 2.9.1: viewing the temperature units needs devices.read (scoped by the unit's sensors, routers/temperature.py).
    # ack = acknowledge a unit's alerts and mute its WARNINGS for a while (operator, site_admin, system_admin); manage = define units, link
    # sensors, thresholds, rules, the installation defaults and the learned defrost windows (site_admin, system_admin; installation scope).
    "infra.temperature.ack": "טמפרטורות: אישור התראות והשתקת אזהרות",
    "infra.temperature.manage": "ניהול טמפרטורות: יחידות, חיישנים, ספים וכללים",
    # TEMPLINK-295: create / revoke a temporary download link of a temperature report (site_admin, system_admin; installation scope; the
    # feature itself is OFF until the temperature settings turn it on)
    "infra.temperature.report_link": "טמפרטורות: יצירה וביטול של קישור הורדה זמני לדוח",
    # WALINK-295: send that link as a plain-text WhatsApp message to the recipients the settings name (site_admin, system_admin; OFF until the settings turn it on)
    "infra.temperature.report_link_send": "טמפרטורות: שליחת קישור הדוח בוואטסאפ לנמענים שהוגדרו",
    # CR-INSIGHT215 (2.15.0): read-only insights (door openings without an entry event, waste) scoped by the entity they are about; their
    # thresholds and door pairs; the monthly building report (installation). Defaults: site_admin, system_admin. Every part ships OFF.
    "insights.read": "תובנות: פתיחות דלת לא מוסברות וצריכת אנרגיה",
    "insights.manage": "תובנות: ספים וזוגות דלת",
    "reports.building": "דוח בניין חודשי (PDF)",
    # SITE-HANDOVER-2640: the site handover report (PDF, installation; site_admin, system_admin). Its settings and the equipment register are
    # edited with system.configure.
    "reports.handover": "דוח מסירת אתר (PDF)",
    # CR-MAINT215 (2.15.0, the maintenance module; OFF by default): view = the ledger, plans, rounds, supplier documents and a scanned tag
    # (operator, site_admin, system_admin); perform = walk a round, mark a plan done (same roles); manage = create / edit / delete tasks,
    # renew a certificate or a document, print and revoke tags (site_admin, system_admin). Scoped by the task's place (floor / building /
    # site; a placeless task is an installation-level task). Not sensitive: no money, no person data, no physical action.
    "maintenance.view": "אחזקה: צפייה בפנקס, בתוכניות ובסבבים",
    "maintenance.perform": "אחזקה: ביצוע סבבים וסימון עבודות שבוצעו",
    "maintenance.manage": "אחזקה: ניהול משימות, אישורים, מסמכי ספקים ותגיות",
    # CR-EMERG104 (owner q202): the emergency readiness view is opened by maintenance.view OR emergency.view, configured by maintenance.manage OR
    # emergency.manage (and its contact list); each row is still redacted by the permission of its own source. Default: site_admin, system_admin.
    "emergency.view": "מוכנות לחירום: צפייה בדף ובהיסטוריה",
    "emergency.manage": "מוכנות לחירום: הגדרות, קישור משימות, מצלמות חירום ואנשי קשר",
    # CR-038 (the optional tickets module, docs/changes/CR-038-TICKETS-MODULE.md section 8; owner decisions D15 / D25): WHAT a person
    # may do with tickets - WHERE is the ticket's place AND department membership (services/tickets/access.py visible()). view: see
    # tickets (own, assigned to me, my departments') and be assignable in a department one is a member of (operator, site_admin,
    # system_admin); create: open a ticket (same roles); manage: assign / close / edit in the departments one MANAGES (site_admin,
    # system_admin); external: send to an outside contact or vendor (sensitive; site_admin, system_admin); all_departments: manage /
    # view every department without membership (sensitive; system_admin); configure: departments, members, categories, the contact
    # directory, the module's display name (sensitive; system_admin). Each is also a single-permission built-in role
    # (tickets_<name>, roles.json) so it can be given to ONE person with an ordinary binding (D25, section 8.2).
    # D33: the labels carry the module's display name as the token {module} (owner rename 2026-10-14); every place that serves them renders it
    # (rendered_labels below) - never write the default name here.
    "tickets.view": "{module}: צפייה",
    "tickets.create": "{module}: פתיחה",
    "tickets.manage": "{module}: ניהול המחלקות שבאחריותי (שיוך, עריכה וסגירה)",
    "tickets.external": "{module}: שליחה לגורם חיצוני (ספקים ואנשי קשר)",
    "tickets.all_departments": "{module}: כל המחלקות",
    "tickets.configure": "{module}: הגדרות (מחלקות, חברים וספרייה)",
    # CR-038 D31 (slice 9, section 11A.8): cost claims of external vendors - both sensitive, each also a single-permission role.
    # costs.view: see amounts, lines, invoice files, cost columns and reports (site_admin, system_admin); costs: approve / adjust /
    # reject, mark paid, enter a claim on the vendor's behalf, reopen the window, override the close gate (system_admin).
    "tickets.costs.view": "{module}: צפייה בעלויות (סכומים, חשבוניות ודוחות)",
    "tickets.costs": "{module}: אישור עלויות (אישור, תיקון, דחייה וסימון תשלום)",
    # Owner 14.10 (docs/changes/CR-038-DELETE-NOTES.md): full, irreversible deletion of a ticket with everything hanging off it
    # (notes, photos, links, costs). Sensitive, not delegable, a single-permission role tickets_delete; system_admin only.
    "tickets.delete": "{module}: מחיקה מלאה (כולל הערות, תמונות, קישורים ועלויות)",
    # CR-DEPT-MANAGER-HANDLERS (owner 2026-10-17, docs/changes/CR-DEPT-MANAGER-HANDLERS.md): a department MANAGER manages the handlers
    # and vendors of HIS departments on "מטפלים וספקים" (add / remove members without a manager role, attach / detach directory rows,
    # create a directory row, edit / erase the rows he created that no other department uses). Effective only together with
    # tickets.manage AND a manager membership of the department (services/tickets/dept_handlers.py). Sensitive, not delegable by
    # default, a single-permission role tickets_handlers; system_admin only among the built-in roles.
    "tickets.handlers": "{module}: ניהול מטפלים וספקים במחלקות שבאחריותי",
    # VPORTALRFQ (owner 2026-10-17): approve / reject the company technician requests vendors send from the portal - only for vendors
    # of the departments the holder manages (all of them with tickets.all_departments); tickets.configure keeps approving every one.
    # Sensitive, not delegable by default, the single-permission role tickets_technician_requests; system_admin only among built-ins.
    # SMALL-294 (CR-038 18A, D15): keep the contact / vendor directory (create, edit, erase, export, full phone numbers, every row) without
    # tickets.configure; tickets.configure still covers it. Sensitive, not delegable by default, a single-permission role tickets_directory.
    "tickets.directory": "{module}: ספרייה - ספקים ואנשי קשר חיצוניים",
    "tickets.technician_requests": "{module}: אישור בקשות טכנאים מספקים (במחלקות שבאחריותי)",
    # CR-INTAKE99 (owner 143, 2026-10-24): see and decide the free-text requests that arrive from known numbers (drafts). Sensitive, not
    # delegable by default, the single-permission role tickets_intake; department managers and system admins hold it implicitly.
    "tickets.intake": "{module}: קליטת פניות בטקסט חופשי (טיוטות לאישור)",
    # CR-038 D9: choosing which linked WhatsApp account sends each kind of message (installation level, slice 5a's screen; the
    # permission is catalogued here with the module so 5a does not touch the shared files). Sensitive; system_admin.
    "messaging.accounts.manage": "בחירת חשבונות וואטסאפ לשליחת הודעות",
    # CR-WA-PACING-295: the dedicated WisKey service principal may reserve and release a send on the shared WhatsApp budget - nothing else.
    # Sensitive, in no built-in role (a custom role holding only this permission is bound to the principal the owner created).
    "messaging.pacing.reserve": "הקצאת שליחה בתקציב הוואטסאפ המשותף (שירות WisKey בלבד)",
    # CR-READY96 (demo mode, owner decision 2026-10-24): starting / extending / stopping a demo on a separate database is for the SYSTEM INSTALLER only -
    # sensitive, in no built-in role (an administrator names it in a custom role). demo.run_anywhere: the owner may also start one over the remote channel on any server
    # (elsewhere the remote demo runs only where the installer switched `demo.allow_remote` on).
    "demo.run": "הפעלת מצב הדגמה על מסד נתונים נפרד (מתקין המערכת בלבד)",
    "demo.run_anywhere": "הפעלת מצב הדגמה מרחוק בכל שרת (הבעלים בלבד)",
    # CR-NOTICE106 section 6: the building notice board (module OFF by default). view = read my notices; manage = write, publish,
    # archive, tag to TV boards (scoped: the audience must fit the writer's scope); push = publish with a push (slice 2); boards =
    # the TV boards (links, display settings, tokens). manage / push / boards have single-permission grant roles.
    "notices.view": "לוח הודעות: צפייה",
    "notices.manage": "לוח הודעות: כתיבה, פרסום וארכוב",
    "notices.push": "לוח הודעות: שליחת התראה לנמענים",
    "notices.boards": "לוח הודעות: לוחות תצוגה (קישורים והגדרות מסך)",
    # NOTICEDEL-295: real deletion of a published or archived notice (a draft is deleted by its writer). site_admin + system_admin; not delegable by default.
    "notices.delete": "לוח הודעות: מחיקה סופית של הודעה",
    # CALENDARS-298 section 6.1 (module OFF by default): installation permissions; the per-calendar roles (view / book / edit / manage) sit on top.
    "calendar.view": "יומנים: צפייה",
    "calendar.book": "יומנים: יצירת אירועים והזמנות שלי",
    "calendar.book_for_others": "יומנים: הזמנה בשם צוות, חוג או לקוח",
    "calendar.manage": "יומנים: ניהול יומנים (יצירה, מנהלים, תפקידים)",
    "calendar.maintenance": "יומנים: חלונות תחזוקה",
    "calendar.guests": "יומנים: צפייה בפרטי אורחים (שם וטלפון)",
    "calendar.configure": "יומנים: הגדרות המודול",
    "calendar.connect": "יומנים: חיבור יומנים חיצוניים ופידים",
    # TENANTS-CORE-2690 (CR-TENANTS-2690 section 7.1; module OFF by default): every permission is evaluated on the BUILDING. No existing role
    # holds one; the built-in roles tenants_manager / tenants_committee / tenants_treasurer and system_admin do (roles.json). The committee
    # visibility settings are a second condition on top of the permission (services/tenants/access.py). Sensitive: phones, file, export,
    # reveal, urgent, receipts, payments.manage, configure.
    # CUSTOMER-ROLE-2800: the customers behind the bills, without the prices, the settings and the meters that energy.manage / water.manage carry, and
    # without the acts on a bill that stay with energy.bills / water.bills (paid, void, correct). Both SENSITIVE, both for the whole installation, a site or a building
    # (services/customer_rights.py); held by the built-in role customers_manager alone.
    "customers.manage": "לקוחות: הוספה, עריכה, התאמה לדיירים, החלפה, וחשבונות חשמל ומים",
    "customers.bills": "לקוחות: סכומים, הפקת חשבונות וסימון שנשלחו",
    "tenants.view": "קשרי דיירים: צפייה ביחידות ובכרטיסי הדיירים (בלי מספרי טלפון)",
    "tenants.manage": "קשרי דיירים: ניהול כרטיסי דיירים, ייבוא, שליחת קישור לאפליקציה וניתוק טלפונים",
    "tenants.structure": "קשרי דיירים: עריכת מבנה היחידות (אשף, קומות, איחוד והסרה)",
    "tenants.phones": "קשרי דיירים: צפייה במספרי הטלפון של הדיירים (כל חשיפה נרשמת)",
    "tenants.file": "קשרי דיירים: תיק דייר ותיק יחידה מלאים",
    "tenants.file.export": "קשרי דיירים: ייצוא תיק או יומן פעילות (נרשם)",
    "tenants.reveal": "קשרי דיירים: הצגת ערך מוסתר בתיק (נרשמת)",
    "tenants.messages.send": "קשרי דיירים: כתיבה ושליחה של הודעות לדיירים",
    "tenants.messages.urgent": "קשרי דיירים: סימון הודעה כדחופה (וואטסאפ לכולם)",
    "tenants.receipts": "קשרי דיירים: מי קרא הודעה, לפי שם",
    "tenants.inbox": "קשרי דיירים: פניות לחברת הניהול (קריאה ומענה)",
    "tenants.inbox.committee": "קשרי דיירים: פניות לוועד (קריאה ומענה)",
    "tenants.payments.view": "קשרי דיירים: צפייה בדרישות תשלום ובמי ששילם",
    "tenants.payments.manage": "קשרי דיירים: ניהול דרישות תשלום ואישור תשלומים",
    "tenants.committee": "קשרי דיירים: מסמן חבר ועד (הגדרות הוועד קובעות מה הוא רואה)",
    "tenants.configure": "קשרי דיירים: הגדרות המודול של חברת הניהול וקישור הבניין",
    # TENANTS-COMMITTEE-SCREEN-2740 (CR-TENANTS-1B-2740 section 4.1): committee mode of phase 1B - sensitive, never implied
    "tenants.committee.manage": "קשרי דיירים: ניהול חברי ועד ואישור טלפונים למצב ועד",
    "tenants.committee.expose": "קשרי דיירים: חשיפת ערכי תזמון לוועד",
    "tenants.committee.approve": "קשרי דיירים: אישור או דחייה של שינויים שהוועד ביקש",
}

# I18N-BACKEND-2490: every label is a `Msg` (smplwise/i18n.py; the texts in services/rbac_admin_text.py): its string value is the Hebrew
# above, byte for byte (what other modules quote in their own sentences and what the tests compare), and the role screens render it in
# the reader's interface language (`rendered_labels(conn, lang)`).
from . import rbac_admin_text  # noqa: E402,F401 - registers `perm.*` and `rbac.*`

PERMISSION_LABELS = {k: (t(f"perm.{k}") if CATALOGUE.get(f"perm.{k}", {}).get("he") == v else v) for k, v in PERMISSION_LABELS.items()}
SYSTEM_PERMISSIONS = {"system.configure", "sources.configure", "identity.directory.read", "rbac.roles.manage", "audit.read", "backup.manage", "nvr.configure", "system.update",
                      "users.ha_manage", "identity.local.manage", "bridge.key.rotate", "partner.manage"}  # rbac.assign is delegable (T082); USR1: users.ha_manage; USR2: identity.local.manage (system_admin only, never in a custom role)
# T082 (R164): the per-installation allow-list of roles a delegated administrator may hand out. Setting key
# `rbac.delegable_roles` (shipped in 0.1.36 - kept, so an allow-list the owner already edited survives); the default
# narrowed to viewer + operator. Never on it, whatever the setting says: system_admin / site_admin, a role with a
# system permission or with rbac.assign itself (no delegating the delegation), a custom role with a sensitive grant.
# DOORWIN2-295 (CR-039 7.2): door_windows_guard (end a running window) is delegable by default; door_windows_manager, emergency_lock and emergency_open are NOT
# (a delegated administrator cannot hand out building-wide hold-open or emergency rights unless the owner adds them to `rbac.delegable_roles`).
DEFAULT_DELEGABLE = ["viewer", "operator", "tickets_view", "tickets_create", "tickets_manage", "door_windows_guard",  # CR-038 8.2: the three plain ticket grants
                     "notices_manage", "notices_push", "notices_boards",  # CR-NOTICE106 section 6: the notice board's grants are delegable
                     "calendar_booker", "calendar_on_behalf",  # CALENDARS-298 section 6.1: the two plain booking grants are delegable
                     "announcer"]  # ANNOUNCE-295 (owner 2026-10-25): easy to hand out; every announcement is audited
NEVER_DELEGABLE = {"system_admin", "site_admin"}
SENSITIVE: list[str] = list(json.loads((Path(__file__).resolve().parents[1] / "roles.json").read_text(encoding="utf-8")).get("sensitive_permissions_not_implied", []))
SCOPE_TABLES = {"site": "sites", "building": "buildings", "floor": "floors"}
STALE_S = 300  # the integration pushes the directory every 60 s


def _rid(request: Request) -> str | None:
    return correlation_id.of(request)


def rendered_labels(conn: sqlite3.Connection, lang: str = "he") -> dict[str, str]:
    """PERMISSION_LABELS as a screen shows them: in the reader's interface language (I18N-BACKEND-2490), a module's templated label
    rendered with its display name in that language (CR-038 D33)."""
    from ..services.tickets import naming

    return naming.render_catalogue(conn, {k: text(v, lang) for k, v in PERMISSION_LABELS.items()}, lang)


# ---------------------------------------------------------------- shaping

def _subject_name(conn: sqlite3.Connection, kind: str, subject_id: str) -> str:
    if kind == "group":
        row = conn.execute("SELECT name FROM groups WHERE id = ?", (subject_id,)).fetchone()
        return row["name"] if row else subject_id
    ha = conn.execute("SELECT name, username FROM ha_users WHERE id = ?", (subject_id,)).fetchone()
    if ha and (ha["name"] or ha["username"]):
        return ha["name"] or ha["username"]
    vms = conn.execute("SELECT display_name, username FROM users WHERE id = ?", (subject_id,)).fetchone()
    if vms and (vms["display_name"] or vms["username"]):
        return vms["display_name"] or vms["username"]
    return subject_id


def _binding_dict(conn: sqlite3.Connection, b: sqlite3.Row, via_group: str | None = None) -> dict[str, Any]:
    return {
        "id": b["id"],
        "subject_kind": b["subject_kind"],
        "subject_id": b["subject_id"],
        "subject_name": _subject_name(conn, b["subject_kind"], b["subject_id"]),
        "role_id": b["role_id"],
        "role_name": role_name(conn, b["role_id"]),
        "scope_type": b["scope_type"],
        "scope_id": b["scope_id"],
        "scope_name": scope_name(conn, b["scope_type"], b["scope_id"]),
        "effect": b["effect"],
        "permission_revision": b["permission_revision"],
        "assigned_by": b["assigned_by"],
        "created_at": b["created_at"],
        "expires_at": b["expires_at"],
        "via_group": via_group,
    }


def _active_bindings_sql(extra: str = "") -> str:
    return f"SELECT * FROM bindings WHERE revoked_at IS NULL AND (expires_at IS NULL OR expires_at > ?) {extra} ORDER BY created_at"


def _user_bindings(conn: sqlite3.Connection, user_id: str) -> list[dict[str, Any]]:
    now = now_iso()
    out = [_binding_dict(conn, b) for b in conn.execute(_active_bindings_sql("AND subject_kind = 'user' AND subject_id = ?"), (now, user_id)).fetchall()]
    for g in conn.execute("SELECT g.id, g.name FROM groups g JOIN group_members m ON m.group_id = g.id WHERE m.user_id = ?", (user_id,)).fetchall():
        out += [_binding_dict(conn, b, via_group=g["name"]) for b in conn.execute(_active_bindings_sql("AND subject_kind = 'group' AND subject_id = ?"), (now, g["id"])).fetchall()]
    return out


def _binding_summary(conn: sqlite3.Connection, kind: str, subject_id: str) -> list[str]:
    now = now_iso()
    return [f"{b['role_id']}@{b['scope_type']}:{b['scope_id']}:{b['effect']}" for b in conn.execute(_active_bindings_sql("AND subject_kind = ? AND subject_id = ?"), (now, kind, subject_id)).fetchall()]


def _sync_status(ha: dict[str, Any] | None, vms: dict[str, Any] | None, paired: bool) -> str:
    if ha:
        if not ha["is_active"]:
            return "removed"
        try:
            age = (dt.datetime.now(dt.timezone.utc) - parse_utc(ha["synced_at"])).total_seconds()
        except ValueError:
            age = STALE_S + 1
        return "verified" if age <= STALE_S else "stale"
    if vms and vms.get("source") == "dev":
        return "dev"
    return "unavailable" if paired else "unknown"


def _users(conn: sqlite3.Connection, principal: Principal) -> list[dict[str, Any]]:
    ha = {r["id"]: dict(r) for r in conn.execute("SELECT * FROM ha_users").fetchall()}
    vms = {r["id"]: dict(r) for r in conn.execute("SELECT * FROM users").fetchall()}
    paired = bool(get_setting(conn, "bridge.paired_at"))
    try:  # CR-008: the per-user remote-access flag (migration 0033)
        remote_ids = {r[0] for r in conn.execute("SELECT user_id FROM remote_access_users").fetchall()}
    except sqlite3.OperationalError:
        remote_ids = set()
    try:  # CR-008 P2: the last remote sign-in (migration 0035) and the live remote sign-ins per user
        last_remote = {r["user_id"]: r["last_at"] for r in conn.execute("SELECT user_id, last_at FROM remote_sign_ins").fetchall()}
    except sqlite3.OperationalError:
        last_remote = {}
    from ..rbac import is_system_admin
    from ..services import ha_user_auth

    # CR-008 amendment: under remote.policy = flag with remote.admins_default on, an administrator is admitted without a flag
    rs = ha_user_auth.remote_settings(conn)
    admins_default = rs.get("remote.policy", "flag") == "flag" and str(rs.get("remote.admins_default", "true")) == "true"
    remote_live: dict[str, int] = {}
    for entry in ha_user_auth.STORE.chains():
        uid = entry["session"].principal.user_id
        remote_live[uid] = remote_live.get(uid, 0) + 1
    entries = entry_names(conn, principal)
    groups_of: dict[str, list[dict[str, str]]] = {}
    for r in conn.execute("SELECT m.user_id, g.id, g.name FROM group_members m JOIN groups g ON g.id = m.group_id").fetchall():
        groups_of.setdefault(r["user_id"], []).append({"id": r["id"], "name": r["name"]})
    out = []
    for uid in sorted(set(ha) | set(vms), key=lambda i: (ha.get(i, {}).get("name") or vms.get(i, {}).get("display_name") or vms.get(i, {}).get("username") or i).lower()):
        h, v = ha.get(uid), vms.get(uid)
        active = bool(h["is_active"]) if h else bool(v["active"]) if v else False
        if h and v and not v["active"]:
            active = False
        admin_default = admins_default and active and is_system_admin(conn, uid)
        remote_basis = "local" if uid.startswith(LOCAL_ID_PREFIX) else "flag" if uid in remote_ids else "admin_default" if admin_default else None  # USR2 Q2: the role is the admission
        out.append({
            "id": uid,
            "name": (h or {}).get("name") or (v or {}).get("display_name") or (v or {}).get("username") or uid,
            "username": (h or {}).get("username") or (v or {}).get("username") or "",
            "is_admin": bool((h or {}).get("is_admin")),
            "active": active,
            "source": "local" if uid.startswith(LOCAL_ID_PREFIX) else "both" if h and v else "ha_directory" if h else "vms",  # USR2: an Arx-only identity
            "sync_status": _sync_status(h, v, paired),
            "synced_at": (h or {}).get("synced_at"),
            "first_seen_at": (v or {}).get("first_seen_at"),
            "last_seen_at": (v or {}).get("last_seen_at"),
            "groups": groups_of.get(uid, []),
            "bindings": entries(_user_bindings(conn, uid)),
            "is_self": uid == principal.user_id,
            "remote_access": remote_basis is not None,
            "remote_access_basis": remote_basis,  # flag | admin_default | None; the admin default is the setting's, not the user's switch
            "remote_admin_default": admin_default,  # the administrator default would admit this user without the flag
            "remote_last_sign_in": last_remote.get(uid),
            "remote_sessions": remote_live.get(uid, 0),
        })
    return out


def _ensure_user_row(conn: sqlite3.Connection, user_id: str) -> None:
    """A binding may be granted before the person ever opened the add-on: mirror the directory row into users."""
    if conn.execute("SELECT 1 FROM users WHERE id = ?", (user_id,)).fetchone():
        return
    ha = conn.execute("SELECT * FROM ha_users WHERE id = ?", (user_id,)).fetchone()
    if not ha:
        raise ApiError(404, "user_unknown", t("rbac.user_unknown"))
    now = now_iso()
    conn.execute(
        "INSERT INTO users(id, username, display_name, source, active, first_seen_at, last_seen_at) VALUES (?, ?, ?, 'ingress', ?, ?, ?)",
        (user_id, ha["username"] or "", ha["name"] or ha["username"] or "", 1 if ha["is_active"] else 0, now, now),
    )


def _scope_exists(conn: sqlite3.Connection, scope_type: str, scope_id: str) -> bool:
    if scope_type == "installation":
        return scope_id == "*"
    if scope_type == "camera":  # T055: a registered camera (cameras are never soft-deleted)
        return conn.execute("SELECT 1 FROM cameras WHERE id = ?", (scope_id,)).fetchone() is not None
    if scope_type == STATION:  # CR-033 D2: a station the WisKey copy lists, or one already placed or mapped
        from ..services import intercom_doors

        return intercom_doors.station_known(conn, scope_id)
    table = SCOPE_TABLES.get(scope_type)
    if not table:
        return False
    return conn.execute(f"SELECT 1 FROM {table} WHERE id = ? AND deleted_at IS NULL", (scope_id,)).fetchone() is not None


def full_authority(conn: sqlite3.Connection, principal: Principal) -> bool:
    """Full RBAC authority = rbac.assign AND rbac.roles.manage installation-wide (a VMS system administrator).
    Everyone else who holds rbac.assign - a site_admin at any scope (even one bound installation-wide) or a custom
    role naming rbac.assign - is a DELEGATED administrator and goes through every T082 limit below. (Before T082 the
    line was "rbac.assign at installation scope", which let a site_admin bound installation-wide hand out
    system_admin.)"""
    return authorize(conn, principal, "rbac.roles.manage", INSTALLATION).allowed and authorize(conn, principal, "rbac.assign", INSTALLATION).allowed


def assigns_anywhere(conn: sqlite3.Connection, principal: Principal) -> bool:
    """rbac.assign at some scope - the coarse gate a delegated administrator passes (the real checks are per item).
    MFA-STEPUP-GATES-2490: this grant skips require(), so it calls the step-up hook itself - a permissions change of a delegated
    administrator (DELETE /access/bindings/{id}, the group routes) needs a fresh proof like the installation-wide one (a GET, a
    read-only preview and a caller outside a request are never gated)."""
    held = "rbac.assign" in permissions_anywhere(conn, principal)
    if held:
        from . import step_up

        step_up.on_grant(conn, principal, "rbac.assign")
    return held


def delegation_block(conn: sqlite3.Connection, role_id: str) -> str | None:
    """Why a role can never be on the delegation allow-list (None = it may be)."""
    roles = all_roles(conn)
    if role_id not in roles:
        return "role_unknown"
    perms = set(roles[role_id])
    if role_id in NEVER_DELEGABLE or perms & SYSTEM_PERMISSIONS:
        return "system_role"
    if "rbac.assign" in perms:
        return "assign_role"
    if role_id not in ROLES and perms & set(SENSITIVE):
        return "sensitive_custom_role"
    return None


def delegable_roles(conn: sqlite3.Connection) -> list[str]:
    """Roles a delegated administrator may assign: the configured allow-list plus custom roles flagged delegable,
    minus anything delegation_block() rules out (a stale setting or flag can never widen it)."""
    raw = get_setting(conn, "rbac.delegable_roles")
    try:
        chosen = [r for r in json.loads(raw) if isinstance(r, str)] if raw else list(DEFAULT_DELEGABLE)
    except ValueError:
        chosen = list(DEFAULT_DELEGABLE)
    custom = [r["id"] for r in conn.execute("SELECT id FROM custom_roles WHERE deleted_at IS NULL AND delegable = 1").fetchall()]
    return sorted(r for r in set(chosen) | set(custom) if delegation_block(conn, r) is None)


def _refuse(conn: sqlite3.Connection, principal: Principal, action: str, scope: tuple[str, str], reason: str, message: str, details: dict[str, Any] | None = None, status: int = 403) -> ApiError:
    audit(conn, actor=principal, action=action, decision="denied", resource_type=scope[0], resource_id=scope[1], reason=reason, details=details or {})
    return ApiError(status, reason, message, details=details or {})


def group_reach_problem(conn: sqlite3.Connection, principal: Principal, group_id: str) -> dict[str, Any] | None:
    """Whether a DELEGATED administrator may touch this group at all (its membership, its bindings). Every active
    binding of the group must lie where the actor holds rbac.assign, carry an allow-listed role and stay within the
    actor's own permissions there (security spec §6: a group bound on two floors of two sites cannot be managed by
    someone delegated one floor) - deny bindings included, since removing a member lifts the group's deny for them -
    and the group needs at least one binding - an unanchored group has no scope a delegated administrator could vouch
    for. None = in reach."""
    rows = conn.execute(_active_bindings_sql("AND subject_kind = 'group' AND subject_id = ?"), (now_iso(), group_id)).fetchall()
    if not rows:
        return {"reason": "group_unanchored"}
    delegable = set(delegable_roles(conn))
    for b in rows:
        scope = (b["scope_type"], b["scope_id"])
        if not scope_in_reach(conn, principal, scope):
            return {"reason": "scope", "binding_id": b["id"]}
        if b["role_id"] not in delegable:
            return {"reason": "role", "binding_id": b["id"]}
        if set(role_permissions(conn, b["role_id"])) - set(effective_permissions(conn, principal, scope)):
            return {"reason": "ceiling", "binding_id": b["id"]}
    return None


def scope_in_reach(conn: sqlite3.Connection, principal: Principal, scope: tuple[str, str]) -> bool:
    """Whether a scope lies inside the actor's subtree: rbac.assign there (on its whole chain, deny-overrides) and, for
    a camera (T055), rbac.assign on EVERY floor the camera is anchored on - a camera that also hangs on a floor outside
    the actor's subtree would otherwise hand that floor's drawing (§15 camera context) to someone the actor may not
    reach. An unanchored camera is therefore in reach only of an installation-wide assigner."""
    if not authorize(conn, principal, "rbac.assign", scope).allowed:
        return False
    if scope[0] == "camera":
        return all(authorize(conn, principal, "rbac.assign", ("floor", f)).allowed for f in camera_floors(conn, scope[1]))
    return True


def is_member(conn: sqlite3.Connection, group_id: str, user_id: str) -> bool:
    return conn.execute("SELECT 1 FROM group_members WHERE group_id = ? AND user_id = ?", (group_id, user_id)).fetchone() is not None


def delegated_group_problem(conn: sqlite3.Connection, principal: Principal, group_id: str) -> dict[str, Any] | None:
    """A delegated administrator manages a group only when it is in reach AND they are not one of its members (a
    change to a group they belong to would change their own access). None = theirs to manage."""
    if is_member(conn, group_id, principal.user_id):
        return {"reason": "self_member"}
    return group_reach_problem(conn, principal, group_id)


def check_delegation(conn: sqlite3.Connection, principal: Principal, role_id: str, scope: tuple[str, str], subject_kind: str = "user",
                     subject_id: str | None = None, op: str = "bind", effect: str = "allow") -> None:
    """Pilot rule (§7) plus T082 (R164). Only holders of rbac.assign on the target scope assign or revoke; system_admin
    is installation-wide only. Full authority (full_authority) stops there. A DELEGATED administrator additionally:
    only allow-listed roles (never system_admin / site_admin / a role with a system permission, rbac.assign or - for a
    custom role - a sensitive grant); never a deny binding; only permissions they hold themselves at that scope (when
    granting an allow and when revoking a deny - both hand the permissions out); never their own
    bindings, directly or through a group they belong to (no self-escalation); a group only when every binding of it
    is in their reach (group_reach_problem). Every refusal is an audited `denied` row with its reason."""
    action = "rbac.bind" if op == "bind" else "rbac.unbind"
    require(conn, principal, "rbac.assign", scope)
    if op == "bind" and effect == "allow" and role_id == "system_admin" and scope != INSTALLATION:
        raise ApiError(422, "scope_not_allowed_for_role", t("rbac.admin_installation_only"))
    if op == "bind" and effect == "allow" and scope[0] == "camera" and "rbac.assign" in role_permissions(conn, role_id):
        # T055 ruling R3: no "administrator of one camera" - an ALLOW at camera scope carries viewing / operating roles
        # only; a full administrator may still DENY any role (system_admin, site_admin) on one camera (review M2)
        raise ApiError(422, "scope_not_allowed_for_role", t("rbac.assign_not_camera"), details={"role_id": role_id})
    if op == "bind" and effect == "allow" and scope[0] == STATION and "rbac.assign" in role_permissions(conn, role_id):
        # CR-033 D2, as the camera rule: no "administrator of one station" - an ALLOW at station scope carries operating roles only
        raise ApiError(422, "scope_not_allowed_for_role", t("rbac.assign_not_station"), details={"role_id": role_id})
    if op == "bind" and effect == "allow" and scope[0] == STATION and set(role_permissions(conn, role_id)) - STATION_PERMISSIONS:
        # SEC-WXD L4: a station binding grants nothing above or beside itself - an ALLOW there carries the door permissions only
        raise ApiError(422, "scope_not_allowed_for_role", t("rbac.station_door_roles_only"), details={"role_id": role_id})
    if op == "bind":
        customer_rights.refuse_smaller(role_id, role_permissions(conn, role_id), [scope[0]])
    if full_authority(conn, principal):
        return
    if scope[0] == "camera" and not scope_in_reach(conn, principal, scope):
        raise _refuse(conn, principal, action, scope, "delegation_camera_scope", t("rbac.delegation_camera_scope"),
                      {"role_id": role_id, "camera_id": scope[1]})
    if op == "bind" and effect == "deny":
        # security review T082 (M2): a delegated administrator could deny people above them (a system admin, a peer
        # site admin) inside their scope. Deny bindings stay a full-authority tool.
        raise _refuse(conn, principal, action, scope, "delegation_deny_forbidden", t("rbac.delegation_deny_forbidden"), {"role_id": role_id, "subject_kind": subject_kind, "subject_id": subject_id})
    perms = set(role_permissions(conn, role_id))
    if perms & SYSTEM_PERMISSIONS:
        raise _refuse(conn, principal, action, scope, "delegation_exceeded", t("rbac.delegation_exceeded"), {"role_id": role_id})
    if role_id not in delegable_roles(conn):
        raise _refuse(conn, principal, action, scope, "role_not_delegable", t("rbac.role_not_delegable"), {"role_id": role_id, "delegable": delegable_roles(conn)})
    if op == "bind" or effect == "deny":
        # granting an allow, or revoking a deny (security review T082, M1): either one hands out these permissions
        missing = sorted(perms - set(effective_permissions(conn, principal, scope)))
        if missing:
            raise _refuse(conn, principal, action, scope, "delegation_escalation", t("rbac.delegation_escalation"), {"role_id": role_id, "missing": missing})
    if subject_id is not None:
        if (subject_kind == "user" and subject_id == principal.user_id) or (subject_kind == "group" and is_member(conn, subject_id, principal.user_id)):
            raise _refuse(conn, principal, action, scope, "delegation_self", t("rbac.delegation_self"), {"role_id": role_id, "subject_kind": subject_kind, "subject_id": subject_id})
        if subject_kind == "group":
            problem = group_reach_problem(conn, principal, subject_id)
            if problem:
                raise _refuse(conn, principal, action, scope, "delegation_group_scope", t("rbac.delegation_group_scope"), {"role_id": role_id, "group_id": subject_id, **problem})


def assign_scopes(conn: sqlite3.Connection, principal: Principal) -> list[dict[str, str]]:
    """Every scope node where the actor holds rbac.assign (installation, sites, buildings, floors), with the path name
    the screens show - what a delegated administrator's scope picker offers."""
    out: list[dict[str, str]] = []
    ev = Evaluator(conn, principal)  # CR-ADMIN-GATE-2438 (02:P1-5): one bindings read for every node of the picker, not one per node
    if ev.authorize("rbac.assign", INSTALLATION).allowed:
        out.append({"type": "installation", "id": "*", "name": t("rbac.scope.installation")})
    for s in conn.execute("SELECT id, name FROM sites WHERE deleted_at IS NULL ORDER BY sort_order, name").fetchall():
        if ev.authorize("rbac.assign", ("site", s["id"])).allowed:
            out.append({"type": "site", "id": s["id"], "name": t("rbac.scope.site", name=s["name"])})
        for b in conn.execute("SELECT id, name FROM buildings WHERE site_id = ? AND deleted_at IS NULL ORDER BY sort_order, name", (s["id"],)).fetchall():
            if ev.authorize("rbac.assign", ("building", b["id"])).allowed:
                out.append({"type": "building", "id": b["id"], "name": f"{s['name']} · {b['name']}"})
            for f in conn.execute("SELECT id, name FROM floors WHERE building_id = ? AND deleted_at IS NULL ORDER BY sort_order, level, name", (b["id"],)).fetchall():
                if ev.authorize("rbac.assign", ("floor", f["id"])).allowed:
                    out.append({"type": "floor", "id": f["id"], "name": f"{s['name']} · {b['name']} · {f['name']}"})
    # T055: the cameras the actor may bind at camera scope - the camera picker of the bindings editor
    from ..services.access import camera_scope

    reach = camera_scope(conn, principal, "rbac.assign")
    full = full_authority(conn, principal)
    for c in conn.execute("SELECT id FROM cameras ORDER BY sort_order, channel").fetchall():
        if reach.allows(c["id"]) and (full or scope_in_reach(conn, principal, ("camera", c["id"]))):
            out.append({"type": "camera", "id": c["id"], "name": scope_name(conn, "camera", c["id"])})
    # CR-033 D2: the WisKey stations the actor may bind at station scope (names from the WisKey copy, never ids on screen)
    from ..services import intercom_doors

    for station_id in intercom_doors.known_station_ids(conn):
        if ev.authorize("rbac.assign", (STATION, station_id)).allowed:
            out.append({"type": STATION, "id": station_id, "name": scope_name(conn, STATION, station_id)})
    return out


def in_reach(conn: sqlite3.Connection, principal: Principal, b: dict[str, Any] | sqlite3.Row) -> bool:
    return scope_in_reach(conn, principal, (b["scope_type"], b["scope_id"]))


def _principal_of(conn: sqlite3.Connection, user_id: str) -> Principal:
    u = conn.execute("SELECT username, display_name, source FROM users WHERE id = ?", (user_id,)).fetchone()
    return Principal(user_id=user_id, username=(u["username"] if u else ""), display_name=(u["display_name"] if u else ""), source=(u["source"] if u else "ingress"))


def _terminate(conn: sqlite3.Connection, settings: Any, user_ids: set[str]) -> None:
    """Immediate effect of a change that may take access away (§11, T055 §15): mark the users - their live relays
    re-check their camera leases and the shell's /me/ws says `permissions_changed` - then, re-evaluated per user with
    the change already written: close the playback sessions of cameras they no longer hold video.playback on, and
    cancel their queued / running exports of cameras they no longer hold video.export on (download re-checks too)."""
    if not user_ids:
        return
    from ..services import exports as ex
    from ..services.access import camera_scope

    revocation.mark(user_ids)
    sessions = []
    for uid in user_ids:
        p = _principal_of(conn, uid)
        playback = camera_scope(conn, p, "video.playback")
        sessions += [s for s in pb.REGISTRY.by_user(uid) if not playback.allows(getattr(s, "camera_id", None))]
        export = camera_scope(conn, p, "video.export")
        for job in conn.execute("SELECT id, camera_id FROM export_jobs WHERE owner_user_id = ? AND state IN ('queued', 'running')", (uid,)).fetchall():
            if export.allows(job["camera_id"]):
                continue
            try:
                ex.request_cancel(conn, job["id"])
            except ApiError:  # finished in between: the download refuses it anyway
                continue
            audit(conn, actor=None, action="video.export.cancel", decision="allowed", resource_type="camera", resource_id=job["camera_id"],
                  reason="access_lost", details={"job": job["id"], "owner_user_id": uid})
    if sessions:
        with unlocked(conn):
            for s in sessions:
                try:
                    pb.close(settings, s, "revoked")
                except Exception:  # noqa: BLE001 - never let a stream cleanup block the revocation
                    pass


def _group_members(conn: sqlite3.Connection, group_id: str) -> list[str]:
    return [r["user_id"] for r in conn.execute("SELECT user_id FROM group_members WHERE group_id = ?", (group_id,)).fetchall()]


def admin_count(conn: sqlite3.Connection) -> int:
    """Active users who hold rbac.roles.manage installation-wide right now - allow and deny bindings, direct and through
    groups (security review T082, M3: counting allow bindings alone missed denies). CR-ADMIN-GATE-2438: the one definition
    lives in rbac.admin_count (lead decision L5); this name stays for its importers (routers/ha_users, the tests)."""
    return rbac_admin_count(conn)


@contextmanager
def keep_an_admin(conn: sqlite3.Connection) -> Iterator[None]:
    """Around ANY binding or membership write (allow or deny, user or group): if the installation had an active VMS
    system administrator before and has none after, every write of the block is rolled back and the call refused (§10)."""
    before = admin_count(conn)
    conn.execute("SAVEPOINT t082_keep_admin")
    try:
        yield
        if before and not admin_count(conn):
            raise ApiError(409, "last_admin", t("rbac.last_admin"))
    except BaseException:
        conn.execute("ROLLBACK TO t082_keep_admin")
        conn.execute("RELEASE t082_keep_admin")
        raise
    conn.execute("RELEASE t082_keep_admin")


def active_user_ids(conn: sqlite3.Connection) -> set[str]:
    """The people the delegated directory lists (active in HA and in the VMS) - a delegated administrator may name no
    one else, in a membership change or in its preview. CR-RBAC-EVAL-2438: the system-wide definition (services/active_users)."""
    from ..services.active_users import active_user_ids as _ids

    return _ids(conn)


def delegated_sees(conn: sqlite3.Connection, principal: Principal, b: dict[str, Any] | sqlite3.Row) -> bool:
    """A binding a delegated administrator may see: inside their reach and not a system role's (a site_admin bound
    installation-wide reaches every scope, yet the system administrators' bindings stay out of their view)."""
    return in_reach(conn, principal, b) and not set(role_permissions(conn, b["role_id"])) & SYSTEM_PERMISSIONS


def _delegated_directory(conn: sqlite3.Connection, principal: Principal) -> dict[str, Any]:
    """What a delegated administrator (rbac.assign somewhere, no identity.directory.read) sees - security spec §4: not
    the organisation's directory, only what assigning inside their scope needs. Active people by name (there is no
    other way to pick an assignee), no HA admin flag, no sync diagnostics, and of each person only the bindings and
    groups inside the actor's reach."""
    reach_groups = {g["id"] for g in conn.execute("SELECT id FROM groups").fetchall() if delegated_group_problem(conn, principal, g["id"]) is None}
    users = []
    for u in _users(conn, principal):
        if not u["active"]:
            continue
        users.append({
            **u,
            "username": "",
            "is_admin": False,
            "synced_at": None,
            "first_seen_at": None,
            "last_seen_at": None,
            "remote_access": False,
            "remote_access_basis": None,
            "remote_admin_default": False,
            "remote_last_sign_in": None,
            "remote_sessions": 0,
            "groups": [g for g in u["groups"] if g["id"] in reach_groups],
            "bindings": [b for b in u["bindings"] if delegated_sees(conn, principal, b)],
        })
    return {
        "users": users,
        "directory": {"paired": bool(get_setting(conn, "bridge.paired_at")), "last_directory_at": None, "users": len(users)},
        "revision": permission_revision(conn),
        "can_assign": True,
        "delegated": True,
        "assign_scopes": assign_scopes(conn, principal),
        "assignable_roles": delegable_roles(conn),
    }


class BindingBody(BaseModel):
    subject_kind: str = Field(pattern="^(user|group)$")
    subject_id: str = Field(min_length=1, max_length=200)
    role_id: str = Field(min_length=1, max_length=60)
    scope_type: str = Field(pattern="^(installation|site|building|floor|camera|access_control_station)$")
    scope_id: str = Field(min_length=1, max_length=200)
    effect: str = Field(default="allow", pattern="^(allow|deny)$")
    expires_at: str | None = None


def building_least(conn: sqlite3.Connection, role_id: str) -> bool:
    """Whether the role is given for the installation, a site or a building, and for nothing smaller (customer_rights.refuse_smaller)."""
    return customer_rights.building_least(role_permissions(conn, role_id))


def validate_binding(conn: sqlite3.Connection, principal: Principal, body: BindingBody, request: Request | None = None) -> None:
    """Every check of one new binding, without writing anything but the audit row of a refusal: known role and scope,
    a future expiry, the delegation limits (check_delegation), an existing subject, no active duplicate. Shared by the
    single route, the group route and the all-or-nothing bulk route (routers/access_groups.py). The permission comes
    before any lookup: a caller without rbac.assign learns nothing about scopes or groups (security review T082)."""
    if not assigns_anywhere(conn, principal):
        require(conn, principal, "rbac.assign", INSTALLATION)
    if body.role_id not in all_roles(conn):
        raise ApiError(422, "role_unknown", t("rbac.role_unknown"))
    scope = (body.scope_type, body.scope_id)
    require(conn, principal, "rbac.assign", scope)
    if not _scope_exists(conn, *scope):
        raise ApiError(422, "scope_unknown", t("rbac.scope_unknown"))
    if body.expires_at:
        try:
            if parse_utc(body.expires_at) <= dt.datetime.now(dt.timezone.utc):
                raise ApiError(422, "validation", t("rbac.expires_past"))
        except ValueError:
            raise ApiError(422, "validation", t("rbac.expires_utc"))
    if body.subject_kind == "group" and not conn.execute("SELECT 1 FROM groups WHERE id = ?", (body.subject_id,)).fetchone():
        raise ApiError(404, "group_unknown", t("rbac.group_unknown"))
    check_delegation(conn, principal, body.role_id, scope, body.subject_kind, body.subject_id, op="bind", effect=body.effect)
    if body.subject_kind == "user" and not user_known(conn, body.subject_id):
        raise ApiError(404, "user_unknown", t("rbac.user_unknown"))
    if body.subject_kind == "user" and body.effect == "allow":
        from ..services import service_identity

        if service_identity.is_service_user(conn, body.subject_id):
            # USR2 P3 security review F4: the service identity is never a person - it holds no Arx role (a deny stays possible)
            audit(conn, actor=principal, action="rbac.bind", decision="denied", resource_type="user", resource_id=body.subject_id, reason="service_account",
                  details={"role_id": body.role_id})
            raise ApiError(422, "service_account", service_identity.SERVICE_ACCOUNT_HE)
    if body.role_id == "system_admin" and body.effect == "allow":
        arx_admins.refuse_appointment(conn, principal, body.subject_kind, body.subject_id, remote=True if request is None else is_remote(request))
    elif body.effect == "deny":
        if body.role_id == "system_admin" and scope == INSTALLATION:  # a block of the role at the whole installation ends it
            inside_only.refuse_change(conn, principal, request, subject=body.subject_id, role_id=body.role_id, action="rbac.bind", resource_type=body.subject_kind,
                                      resource_id=body.subject_id)
        _refuse_block(conn, principal, request, "rbac.bind", body.subject_kind, body.subject_id, body.role_id)
    if body.subject_kind == "user" and body.subject_id.startswith(LOCAL_ID_PREFIX):
        # USR2-FIX F1: without a request the channel is unknown - fail closed (treated as remote)
        # ARX-SYSTEM-ADMIN-2860: `admin_target` of inside_only.py - an Arx system administrator gives a managing role from outside too
        local_binding_check(conn, principal, body.subject_id, body.role_id, body.effect,
                            remote=True if request is None else inside_only.refuses(request, conn, principal, "admin_target"))
    dup =conn.execute(
        _active_bindings_sql("AND subject_kind = ? AND subject_id = ? AND role_id = ? AND scope_type = ? AND scope_id = ? AND effect = ?"),
        (now_iso(), body.subject_kind, body.subject_id, body.role_id, body.scope_type, body.scope_id, body.effect),
    ).fetchone()
    if dup:
        raise ApiError(409, "binding_exists", t("rbac.binding_exists"), details={"binding_id": dup["id"]})


def _refuse_block(conn: sqlite3.Connection, principal: Principal, request: Any, action: str, kind: str, subject: str, role_id: str) -> None:
    inside_only.refuse_block(conn, principal, request, kind=kind, subject=subject, role_id=role_id, action=action, resource_type=kind, resource_id=subject)


LOCAL_ONE_BINDING_HE = t("rbac.local_one_binding")  # I18N-BACKEND-2490: `Msg`s - their string value is the Hebrew, as before
LOCAL_ROLE_HE = t("rbac.local_role")
LOCAL_DENY_HE = t("rbac.local_deny")


def local_binding_check(conn: sqlite3.Connection, principal: Principal, user_id: str, role_id: str, effect: str, *, remote: bool = True) -> None:
    """USR2 section 12.1 (owner answer Q3): an Arx-only identity holds exactly ONE allow binding - never a custom role with a system
    permission, never a deny, never a second binding. Every refusal is audited. ARX-SYSTEM-ADMIN-2860: system_admin too, after
    arx_admins.refuse_appointment (validate_binding).
    USR2-FIX F1 (CR-USR2 §1a.3): a role carrying an administrative permission is given to a local identity only from the local
    (Ingress) channel - on the remote channel (or when the caller's channel is unknown: `remote` defaults to True, fail closed)
    the refusal looks exactly like the dedicated routes' (404 `not_found`, as if the route did not exist), audited
    `rbac.bind` denied `local_admin_target_remote`."""
    from ..services import local_identity, support_windows

    support_windows.refuse_support_user(conn, user_id)  # SUPPORT-WINDOW-2670: no role, ever (the window's own is written with the window)

    def refuse(code: str, message: str, status: int) -> ApiError:
        audit(conn, actor=principal, action="rbac.bind", decision="denied", resource_type="user", resource_id=user_id, reason=code, details={"role_id": role_id})
        return ApiError(status, code, message, details={"role_id": role_id})

    if effect != "allow":
        raise refuse("local_user_no_deny", LOCAL_DENY_HE, 422)
    if local_identity.role_refusal(conn, role_id):
        raise refuse("role_not_allowed_for_local_user", LOCAL_ROLE_HE, 422)
    if remote and local_identity.role_is_admin(conn, role_id):
        audit(conn, actor=principal, action="rbac.bind", decision="denied", resource_type="user", resource_id=user_id, reason="local_admin_target_remote",
              details={"role_id": role_id})
        raise ApiError(404, "not_found", "Not found")
    # EMROLE-295 (owner answer 2026-10-25): the emergency_open grant (always expiry-bound, audited, through /doors/emergency/grants) is the one exception to
    # "one binding": it neither counts as the person's role nor is refused for already holding one.
    existing = conn.execute(_active_bindings_sql("AND subject_kind = 'user' AND subject_id = ? AND role_id != 'emergency_open'"), (now_iso(), user_id)).fetchone()
    if existing and role_id != "emergency_open":
        raise refuse("local_user_one_binding", LOCAL_ONE_BINDING_HE, 409)


def user_known(conn: sqlite3.Connection, user_id: str) -> bool:
    return bool(conn.execute("SELECT 1 FROM users WHERE id = ?", (user_id,)).fetchone() or conn.execute("SELECT 1 FROM ha_users WHERE id = ?", (user_id,)).fetchone())


def touch_group(conn: sqlite3.Connection, group_id: str, principal: Principal) -> int:
    """Every change of a group - its name, members or its own bindings - moves its revision (the T082 guard)."""
    conn.execute("UPDATE groups SET revision = revision + 1, updated_at = ?, updated_by = ? WHERE id = ?", (now_iso(), principal.user_id, group_id))
    row = conn.execute("SELECT revision FROM groups WHERE id = ?", (group_id,)).fetchone()
    return int(row["revision"]) if row else 0


def insert_binding(conn: sqlite3.Connection, principal: Principal, request: Request, body: BindingBody, extra_audit: dict[str, Any] | None = None) -> tuple[str, int]:
    """Write one already-validated binding: bump the permission revision, audit (ids only) with the subject's
    before/after binding summary. Returns (binding id, permission revision). The caller terminates sessions.
    MFA-RESET-HARDENING-2510: a binding that makes someone a system administrator (`system_admin`, allow) is a conditional once-action -
    while step-up applies to the caller it needs a once-proof (services/step_up.require_once_when_on; nothing with step-up off).
    ARX-SYSTEM-ADMIN-2860: the one place that appoints an Arx-only user (arx_admins.record) - the rule is asked here again."""
    if body.role_id == "system_admin" and body.effect == "allow":
        arx_admins.refuse_appointment(conn, principal, body.subject_kind, body.subject_id, remote=True if request is None else is_remote(request))
        if request is not None:
            from . import step_up

            step_up.require_once_when_on(conn, request, principal, step_up.ONCE_ADMIN_ROLE)
    if body.effect == "deny":  # every write of an entry passes here, so the rule is asked here again
        _refuse_block(conn, principal, request, "rbac.bind", body.subject_kind, body.subject_id, body.role_id)
    with keep_an_admin(conn):
        if body.subject_kind == "user":
            _ensure_user_row(conn, body.subject_id)
        before = _binding_summary(conn, body.subject_kind, body.subject_id)
        rev = bump_permission_revision(conn)
        bid = new_id()
        conn.execute(
            "INSERT INTO bindings(id, subject_kind, subject_id, role_id, scope_type, scope_id, effect, permission_revision, assigned_by, created_at, expires_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
            (bid, body.subject_kind, body.subject_id, body.role_id, body.scope_type, body.scope_id, body.effect, rev, principal.user_id, now_iso(), body.expires_at),
        )
        details: dict[str, Any] = {"binding_id": bid, "role_id": body.role_id, "scope": f"{body.scope_type}:{body.scope_id}", "effect": body.effect, "before": before,
                                   "after": _binding_summary(conn, body.subject_kind, body.subject_id), "revision": rev, **(extra_audit or {})}
        if body.subject_kind == "group":
            details["group_revision"] = touch_group(conn, body.subject_id, principal)
        audit(conn, actor=principal, action="rbac.bind", decision="allowed", resource_type=body.subject_kind, resource_id=body.subject_id, request_id=_rid(request), details=details)
        if body.role_id == "system_admin" and body.effect == "allow" and (body.scope_type, body.scope_id) == INSTALLATION:
            arx_admins.clear(conn, body.subject_id)  # a role that waited is given
        if body.subject_kind == "user" and body.subject_id.startswith(LOCAL_ID_PREFIX) and body.effect == "allow":
            _invalidate_links_on_admin_role(conn, principal, request, body.subject_id, body.role_id)
            if body.role_id != "emergency_open" and arx_admins.record(conn, body.subject_id, body.role_id, bid, principal.user_id):
                from . import local_identity, notify_sources

                local_identity.revoke_user_sessions(conn, body.subject_id, "admin")  # the next sign-in shows the second factor, or sets it up
                notify_sources.arx_admin_appointed(conn)
    return bid, rev


def _invalidate_links_on_admin_role(conn: sqlite3.Connection, principal: Principal, request: Request, user_id: str, role_id: str) -> int:
    """USR2-FIX F1: a local identity that becomes an administrative target keeps no open first-login / reset link - a link minted
    before the promotion may have been issued on the remote channel, and an administrative target's links are local-channel only
    (CR-USR2 §1a.3). Runs for every route that writes the binding (the generic one, bulk, and `PUT .../role`)."""
    from ..services import local_identity

    if not local_identity.role_is_admin(conn, role_id):
        return 0
    n = local_identity.invalidate_links(conn, user_id)
    if n:
        audit(conn, actor=principal, action="auth.local.link.invalidated", decision="allowed", resource_type="user", resource_id=user_id,
              reason="admin_role", request_id=_rid(request), details={"links": n, "role_id": role_id})
    return n


def affected_users(conn: sqlite3.Connection, subject_kind: str, subject_id: str) -> set[str]:
    return {subject_id} if subject_kind == "user" else set(_group_members(conn, subject_id))


def revoke_one(conn: sqlite3.Connection, principal: Principal, request: Request, b: sqlite3.Row) -> int:
    """Revoke one active binding after the same delegation checks as granting it (a delegated administrator revokes
    only allow-listed roles inside their reach, never their own) and the last-administrator guard."""
    scope = (b["scope_type"], b["scope_id"])
    check_delegation(conn, principal, b["role_id"], scope, b["subject_kind"], b["subject_id"], op="unbind", effect=b["effect"])
    if arx_admins.is_arx(principal) and b["subject_kind"] == "user" and b["subject_id"] == principal.user_id:
        # ARX-SYSTEM-ADMIN-2860: nobody but an administrator of the home system could give it back
        raise _refuse(conn, principal, "rbac.unbind", scope, "self_target", t("rbac.self_target"), {"role_id": b["role_id"]}, status=409)
    from . import local_identity

    if b["effect"] == "deny":
        _refuse_block(conn, principal, request, "rbac.unbind", b["subject_kind"], b["subject_id"], b["role_id"])
    if b["role_id"] == "system_admin" and b["effect"] == "deny" and scope == INSTALLATION:  # without the block the role counts again
        arx_admins.refuse_appointment(conn, principal, b["subject_kind"], b["subject_id"], remote=is_remote(request))
    if b["effect"] == "allow" and local_identity.role_is_admin(conn, b["role_id"]):
        inside_only.refuse_change(conn, principal, request, subject=b["subject_id"], role_id=b["role_id"], action="rbac.unbind", resource_type=b["subject_kind"],
                                  resource_id=b["subject_id"])
    return _end_binding(conn, principal, request, b)


def _end_binding(conn: sqlite3.Connection, principal: Principal, request: Request, b: sqlite3.Row, reason: str | None = None) -> int:
    with keep_an_admin(conn):
        before = _binding_summary(conn, b["subject_kind"], b["subject_id"])
        rev = bump_permission_revision(conn)
        conn.execute("UPDATE bindings SET revoked_at = ? WHERE id = ?", (now_iso(), b["id"]))
        if b["role_id"] == "system_admin" and b["subject_kind"] == "user" and b["subject_id"].startswith(LOCAL_ID_PREFIX):
            arx_admins.clear(conn, b["subject_id"])
        details: dict[str, Any] = {"binding_id": b["id"], "role_id": b["role_id"], "scope": f"{b['scope_type']}:{b['scope_id']}", "before": before,
                                   "after": _binding_summary(conn, b["subject_kind"], b["subject_id"]), "revision": rev}
        if b["subject_kind"] == "group":
            details["group_revision"] = touch_group(conn, b["subject_id"], principal)
        audit(conn, actor=principal, action="rbac.unbind", decision="allowed", resource_type=b["subject_kind"], resource_id=b["subject_id"], reason=reason,
              request_id=_rid(request), details=details)
    return rev


def own_blocks(conn: sqlite3.Connection, principal: Principal, request: Request) -> list[sqlite3.Row]:
    """ARX-SYSTEM-ADMIN-2860: the blocks on an administrator of the home system who works from inside, his own and his groups'. He always sees
    them and may end them, whatever they take away, so nobody locks him out of his own system. The role itself he must have; for anybody else,
    and from outside: none. A block of the role itself is another administrator's decision about him: it is here only when no other active
    administrator of the home system is left to end it."""
    from .active_users import is_disabled

    if arx_admins.is_arx(principal) or is_remote(request) or is_disabled(conn, principal.user_id) or not inside_only.has_the_role(conn, principal.user_id):
        return []
    blocks = [b for b in _active_bindings(conn, principal) if b["effect"] == "deny"]
    of_role = {b["id"] for b in blocks if b["role_id"] == arx_admins.ROLE and (b["scope_type"], b["scope_id"]) == INSTALLATION}
    if of_role and _another_administrator(conn, principal.user_id):
        return [b for b in blocks if b["id"] not in of_role]
    return blocks


def _another_administrator(conn: sqlite3.Connection, user_id: str) -> bool:
    """Is somebody else an active system administrator of the home system now."""
    from ..rbac import is_system_admin

    return any(uid != user_id and not uid.startswith(LOCAL_ID_PREFIX) and is_system_admin(conn, uid) for uid in active_user_ids(conn))


def end_own_block(conn: sqlite3.Connection, principal: Principal, request: Request, b: sqlite3.Row) -> int:
    """One of `own_blocks` ends; for a group, for everybody in it."""
    from . import step_up

    step_up.on_grant(conn, principal, "rbac.assign")
    return _end_binding(conn, principal, request, b, "own_block")


def refuse_role_edit(conn: sqlite3.Connection, principal: Principal, request: Any, role_id: str, after: set[str]) -> None:
    """ARX-SYSTEM-ADMIN-2860: an edit of a custom role that an Arx user holds, when the role is a managing one before it or after it; and of one
    that blocks a system administrator."""
    from .local_identity import LOCAL_ADMIN_PERMISSIONS

    for b in conn.execute(_active_bindings_sql("AND role_id = ? AND effect = 'deny'"), (now_iso(), role_id)).fetchall():
        inside_only.refuse_block(conn, principal, request, kind=b["subject_kind"], subject=b["subject_id"], role_id=role_id, action="rbac.role.update", resource_type="role",
                                 resource_id=role_id)
    if not (set(role_permissions(conn, role_id)) | set(expand_legacy(sorted(after)))) & LOCAL_ADMIN_PERMISSIONS:
        return
    for b in conn.execute(_active_bindings_sql("AND role_id = ? AND subject_kind = 'user' AND effect = 'allow' AND substr(subject_id, 1, 2) = 'l_'"),
                          (now_iso(), role_id)).fetchall():
        inside_only.refuse_change(conn, principal, request, subject=b["subject_id"], role_id=role_id, action="rbac.role.update", resource_type="role", resource_id=role_id)


def _custom_role_dict(conn: sqlite3.Connection, r: sqlite3.Row) -> dict[str, Any]:
    perms = json.loads(r["permissions_json"])
    sens = json.loads(r["sensitive_json"] or "[]")
    allp = sorted(set(perms) | set(sens))
    return {
        "id": r["id"], "name": r["name_he"], "description": r["description"], "permissions": allp, "custom": True, "revision": r["revision"], "delegable": bool(r["delegable"]),
        "sensitive_included": [p for p in allp if p in SENSITIVE], "sensitive_missing": [p for p in SENSITIVE if p not in allp and p not in LEGACY_PERMISSIONS], "system_role": False,  # WXPERM: an old name is never "missing"
        "created_by_username": r["created_by_username"], "updated_by_username": r["updated_by_username"], "updated_at": r["updated_at"],
        "delegation_block": "sensitive_custom_role" if set(allp) & set(SENSITIVE) else "assign_role" if "rbac.assign" in allp else None,
    }


def _validate_role_body(permissions: list[str], sensitive: list[str]) -> tuple[list[str], list[str]]:
    perms = sorted({p for p in permissions if p})
    sens = sorted({p for p in sensitive if p})
    unknown = [p for p in perms + sens if p not in PERMISSION_LABELS]
    if unknown:
        raise ApiError(422, "permission_unknown", t("rbac.permission_unknown"), details={"unknown": unknown})
    if set(perms) & set(SENSITIVE):
        raise ApiError(422, "sensitive_in_permissions", t("rbac.sensitive_in_permissions"), details={"sensitive": sorted(set(perms) & set(SENSITIVE))})
    if set(perms) & SYSTEM_PERMISSIONS or set(sens) & SYSTEM_PERMISSIONS:
        raise ApiError(422, "system_permission_not_allowed", t("rbac.system_permission_not_allowed"), details={"system": sorted((set(perms) | set(sens)) & SYSTEM_PERMISSIONS)})
    if set(sens) - set(SENSITIVE):
        raise ApiError(422, "not_sensitive", t("rbac.not_sensitive"), details={"invalid": sorted(set(sens) - set(SENSITIVE))})
    if not perms and not sens:
        raise ApiError(422, "validation", t("rbac.role_needs_permission"))
    return perms, sens


def _check_delegable_flag(delegable: bool, perms: list[str], sens: list[str]) -> None:
    """T082 (R164): a custom role with a sensitive grant (or with rbac.assign) is never delegable - refused, not
    silently dropped, so the dialog says why."""
    if delegable and (sens or "rbac.assign" in perms):
        raise ApiError(422, "sensitive_role_not_delegable", t("rbac.sensitive_role_not_delegable"),
                       details={"sensitive": sens, "assign": "rbac.assign" in perms})


def _role_impact(conn: sqlite3.Connection, role_id: str | None, new_perms: list[str]) -> dict[str, Any]:
    """Who is touched by a role change: bindings, users (direct and through groups), groups and scopes, plus the permission diff."""
    current = role_permissions(conn, role_id) if role_id else []
    new_perms = expand_legacy(new_perms)  # WXPERM: compare like with like (role_permissions expands legacy names)
    out: dict[str, Any] = {"role_id": role_id, "added": sorted(set(new_perms) - set(current)), "removed": sorted(set(current) - set(new_perms)), "bindings": 0, "users": [], "groups": [], "scopes": []}
    if not role_id:
        return out
    now = now_iso()
    users: dict[str, str] = {}
    groups: dict[str, str] = {}
    scopes: set[str] = set()
    for b in conn.execute(_active_bindings_sql("AND role_id = ?"), (now, role_id)).fetchall():
        out["bindings"] += 1
        scopes.add(scope_name(conn, b["scope_type"], b["scope_id"]))
        if b["subject_kind"] == "user":
            u = conn.execute("SELECT display_name, username FROM users WHERE id = ?", (b["subject_id"],)).fetchone()
            users[b["subject_id"]] = (u["display_name"] or u["username"]) if u else b["subject_id"]
        else:
            g = conn.execute("SELECT name FROM groups WHERE id = ?", (b["subject_id"],)).fetchone()
            groups[b["subject_id"]] = g["name"] if g else b["subject_id"]
            for uid in _group_members(conn, b["subject_id"]):
                u = conn.execute("SELECT display_name, username FROM users WHERE id = ?", (uid,)).fetchone()
                users[uid] = (u["display_name"] or u["username"]) if u else uid
    out["users"] = [{"id": k, "name": v} for k, v in sorted(users.items(), key=lambda kv: kv[1])]
    out["groups"] = [{"id": k, "name": v} for k, v in sorted(groups.items(), key=lambda kv: kv[1])]
    out["scopes"] = sorted(scopes)
    return out
