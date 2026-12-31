"""Project backups (T026 / T036): one zip with the project tables as JSON and the plan files. Written before
every version upgrade (rollback safety), once a day, on request, or uploaded by an administrator; restored in
a single transaction. Never contains secrets in the clear (the NVR connection's table and every key file stay out, CR-022 section 9;
the local accounts' password hashes and the HMAC keys in `backup_sensitive.SENSITIVE_SETTINGS` travel only in the section encrypted
with the administrator's backup password, BACKUP-HASH-ENC) and never video. A restore writes only the plan files its own rows reference (`restorable`): an archive member naming a key, the
database, the add-on options or any other path is ignored (CR-022 security review F1)."""
from __future__ import annotations

import asyncio
import contextlib
import datetime as dt
import errno
import io
import json
import logging
import os
import re
import sqlite3
import struct
import threading
import time
import zipfile
import zlib
from collections.abc import Collection, Iterator
from pathlib import Path
from typing import Any

from .. import __version__
from ..config import Settings
from ..db import Database, bump_permission_revision, get_setting, now_iso, set_setting
from ..test_reset import register_reset
from . import backup_sensitive as sens
from . import backup_access_rules, backup_left_out, backup_measured, backup_space, restore_files, safe_paths

log = logging.getLogger("smplwise.backup")

FORMAT = 1
PROJECT_TABLES = ["settings", "sites", "buildings", "floors", "plan_assets", "plan_versions", "plan_geometry", "catalog_items", "map_anchors", "recorders", "cameras", "spatial_zones", "floor_images", "floor_image_layout", "shared_spaces", "shared_space_members", "cases", "case_items", "saved_views", "device_layouts", "alarm_zone_overrides", "notify_settings", "notify_policies", "device_bulk_protected", "device_switch_classified"]
# CR-023: every electricity table (meters and billing) is listed ONCE, in services/energy_backup (MAIN_TABLES,
# KEEP_WHEN_ABSENT, FILE_COLUMNS); the restore allow-list below is built from these lists.
from . import energy_backup as _energy_backup  # noqa: E402

PROJECT_TABLES = PROJECT_TABLES + [t for t in _energy_backup.MAIN_TABLES if t not in PROJECT_TABLES]
# CR-WATER78 slice 1: the water meter registry (migration 0150), listed once in services/water_backup (the energy pattern).
from . import water_backup as _water_backup  # noqa: E402

PROJECT_TABLES = PROJECT_TABLES + [t for t in _water_backup.MAIN_TABLES if t not in PROJECT_TABLES]
PROJECT_TABLES = PROJECT_TABLES + ["bill_payments"]  # BILL-PAID-AMOUNT-2830: the payments of electricity and water bills, after both lists of bills
# NN5-F2 (2.2.0 gap): the Frigate write-class tables. The class approvals (frigate_write_policy), the change log with the data to undo
# (frigate_changes), the alarm-state -> profile mapping (frigate_profile_rules) and the per-user reviewed state with its mirror columns
# (frigate_review_state: mirrored_at / mirror_error) travel with the project. NOT included: frigate_reviews and frigate_sync_state
# (re-polled from Frigate), camera_links (no behaviour yet). A restore never touches Frigate; it only brings back Arx's own records.
FRIGATE_TABLES = ["frigate_write_policy", "frigate_changes", "frigate_profile_rules", "frigate_review_state"]
PROJECT_TABLES = PROJECT_TABLES + [t for t in FRIGATE_TABLES if t not in PROJECT_TABLES]
# DEVTYPE (owner 2026-10-09): the administrator's fixed device types (migration 0073). An archive written before the table keeps the
# current rows (KEEP_WHEN_ABSENT): an older backup must not silently send every fixed type back to the name-based guess.
# 2.4.4 (owner 2026-10-10): the climate-kind override (migration 0040: an administrator's "air conditioning" / "heating" group of a
# climate entity) travels the same way - it was missing from the archive, so a restore onto a new installation lost it.
DEVICE_TYPE_TABLES = ["device_type_override", "device_climate_kind"]
PROJECT_TABLES = PROJECT_TABLES + [t for t in DEVICE_TYPE_TABLES if t not in PROJECT_TABLES]
# CR-029 S0 (Plan Studio 6): each person's own look override of the realistic 3D (plan_view_prefs, migration 0074); the
# installation's dials are the `plan.view` setting (already in `settings`). An archive written before the table keeps them.
PROJECT_TABLES = PROJECT_TABLES + ["plan_view_prefs"]
# CR-029 S3: the stills, room masks and lightmaps of every floor (plan_bakes, migration 0075; files under plans/bakes/). The
# regenerate requests (plan_bake_jobs) are runtime state and stay out. An archive written before the table restores no bake: the
# floors show their live view until an editor bakes again (a replace restore sweeps the files nobody names).
PROJECT_TABLES = PROJECT_TABLES + ["plan_bakes"]
# DOORHARD-295 (owner answer CR-AUTODOORS-295 12.3, 2026-10-21): the "open a door" blocks travel with the project (migration 0133) but a restore
# NEVER revives one: every restored block comes back `disarmed` (reason `restored`) and a person arms it again - see `_disarm_restored_blocks`.
# Their fire history (`door_automation_fires`: the cooldown / cap counters and the block's decisions) is runtime state: never exported, never
# restored (NEVER_EXPORTED_TABLES). The `doors.*` switches (feature, kill, limits) are SETTINGS_KEEP_PREFIXES and are never carried either.
PROJECT_TABLES = PROJECT_TABLES + ["door_automations"]
# CR-MAINT215 slice 2 (owner answer 24.10 q18): the maintenance ledger travels with the project - the tasks (certificates, plans, rounds,
# supplier documents), their history (completions and round runs) and the QR / NFC tags (an opaque token; a scan still needs a signed-in
# person who may see the target). Parents first (records and tags name a task). An archive written before the module KEEPS the current rows.
# REPORT-STICKER-2820: the public fault-report stickers travel like the tags (they are on the walls); the reports made from them never do.
MAINTENANCE_TABLES = ["maint_tasks", "maint_records", "maint_tags", "report_stickers"]
PROJECT_TABLES = PROJECT_TABLES + MAINTENANCE_TABLES
# LOGOS-295 (migration 0166): the company logo, base64 text so it travels as JSON with its stamps (the `brand.*` settings). An archive
# written before the table restores no logo and no error; a replace restore of an archive that has the table brings both back with the same stamps.
PROJECT_TABLES = PROJECT_TABLES + ["brand_assets"]
# HOME-SIMPLE-2420 (migration 0211): each person's home-interface favourites and layout, and the administrator's starting favourites.
# Presentation only (no permission, no device command). An archive written before the tables restores none: people see the defaults.
PROJECT_TABLES = PROJECT_TABLES + ["home_user_prefs", "home_favourites_seed"]
# HOME-SIMPLE-2421 (migration 0212): each person's own room wallpaper picture (base64 text, re-encoded on upload). An archive written
# before the table restores none: the room shows the gallery choice or no wallpaper.
PROJECT_TABLES = PROJECT_TABLES + ["home_room_image"]
# HOME-V3-P2-2431 (migration 0214): each person's own "do not disturb" night window. An archive written before the table restores none.
PROJECT_TABLES = PROJECT_TABLES + ["home_notify_quiet"]
# WALL-ROOMS-2630 (migration 0232): the rooms of cameras chosen by hand (the automatic room is never stored). Travels with `cameras`;
# an archive written before the table keeps the current choices (KEEP_WHEN_ABSENT below) - a row of a camera the archive lacks is ignored.
PROJECT_TABLES = PROJECT_TABLES + ["camera_rooms"]
# FLOOR-SUBAREAS-2850 (migration 0283): the sub-areas of the floors and the rooms in them, kept by the ids of the home platform. In another
# installation those ids may be others: the assignments are then shown as detached, with the names, and never given to another room.
PROJECT_TABLES = PROJECT_TABLES + ["floor_sub_areas", "area_sub_areas"]
# RENAME-PLACES-2860 (migration 0285): our names for the floors and the rooms of the home platform, by its ids. In another installation they name nothing.
PROJECT_TABLES = PROJECT_TABLES + ["place_names"]
# SITE-HANDOVER-2640 (migration 0235): the equipment register (install date, warranty, supplier note, the serial a person typed - private data,
# like every other row of a project archive). An archive written before the table keeps the current register (KEEP_WHEN_ABSENT below).
PROJECT_TABLES = PROJECT_TABLES + ["equipment_register"]
# TENANTS-CORE-2690 (CR-TENANTS-2690 section 5.9): Tenant Relations - units, resident cards, the activity log and the later rows' tables
# (services/tenants/backup_lists.py owns the lists: a later row of the module edits that file only). Personal data, like the rest of an
# archive; paired devices, credentials and pairing attempts are NEVER exported (NEVER_EXPORTED_TABLES below), nor `tenants.gate.*`.
from .tenants import backup_lists as _tenants_backup  # noqa: E402

PROJECT_TABLES = PROJECT_TABLES + [t for t in _tenants_backup.PROJECT if t not in PROJECT_TABLES]
# SHIFT-ROSTER-2820: the teams and their plan (services/shifts/backup_lists.py says what travels, what does not and why)
from .shifts import backup_lists as _shift_backup  # noqa: E402

PROJECT_TABLES = PROJECT_TABLES + _shift_backup.PROJECT
# SCHEDULE-AREA-TARGET-2850 (migration 0287): the places of the schedules. The home system's own backup brings a schedule back with the id of its
# place only, so the place has to come back too. The runs are not carried (services/backup_left_out.py).
SCHEDULE_TARGET_TABLES = ["schedule_targets", "schedule_target_places", "schedule_target_kinds", "schedule_target_excluded", "schedule_target_members"]
PROJECT_TABLES = PROJECT_TABLES + SCHEDULE_TARGET_TABLES
# RECORDING-CERT-2650 (lead 13.12): the recording proof's nightly rows (migration 0234) and the signed monthly certificates with their file
# records (migration 0237) are evidence of the site and travel in every project archive - an off-box copy: the stored PDFs
# (recording_certificates/<id>-<lang>.pdf) travel as files (_file_refs), and each certificate and PDF can be checked offline with the site's
# public key. Re-review 13.12 N1: they are EXPORT ONLY - a restore never writes them and a `replace` restore never empties them (the live
# rows and PDFs stay). The nightly rows are not signed, so an archive whose rows were edited (every night fine) would otherwise let the next
# certificate - signed by the live key - vouch for a month that never happened; and a restore of an older archive would delete certificates a
# customer already holds. The smaller safe fix of the two the lead offered (the other: sign every nightly row and check it when a certificate
# is built - a stage-1 format change, a migration and a check per row): one exclusion here, nothing else changes.
RECORDING_EVIDENCE_TABLES = ["recording_proof_days", "recording_certificates", "recording_certificate_files"]
EXPORT_ONLY_TABLES = frozenset(RECORDING_EVIDENCE_TABLES)
PROJECT_TABLES = PROJECT_TABLES + RECORDING_EVIDENCE_TABLES
# USR2 (owner answer Q8): the Arx-only identities' password hashes travel with the access part of a project backup (a restore to a
# new host keeps the users) - the rows hold PHC hashes only, and since BACKUP-HASH-ENC (owner 2026-10-17) the hash column travels
# ONLY inside the encrypted sensitive section (backup_sensitive.py; an export without a backup password leaves it out); sessions, links, the failure counters and the TOTP secrets
# (auth_local_sessions, auth_local_links, auth_local_failures, auth_totp*) are never written to an archive. identity_links: the
# manual "same person" link. Listed right after `users` (they reference it).
# USR2 phase 4 put the passkeys' public keys (auth_webauthn_credentials) here too. MFA-SECFIX-2500 SR-6: no more - since slice 4 a
# passkey is a step-up method for every user, and a restore of an older archive brought back a passkey the user had removed (a lost
# phone's). Passkeys now follow the other factor material (NEVER_EXPORTED_TABLES): never written to an archive, never read from one,
# and a restore keeps the installation's CURRENT passkeys (`_keep_passkeys` / `_put_back_passkeys`: deleting `users` would cascade).
ACCESS_TABLES = ["users", "auth_local_credentials", "identity_links", "groups", "group_members", "bindings", "custom_roles",
                 # CR-033: where stations sit (station scope), which relay each WisKey lock is, and the door grant card's own bindings
                 "intercom_station_placement", "intercom_door_map", "door_grant_bindings",
                 # HOME-SIMPLE-2420 (migration 0211): who sees the home or the full interface, home-only and wall-panel locks
                 "home_interface_policy",
                 # PAGE-ACCESS-2770 (migration 0260): the page and recorder choice of a user or a role - losing it would OPEN what was closed
                 "page_access"]
# USR2-FIX F9 (CR-USR2 §1a.6 "failure counters never travel in a backup"): the per-account failure counter, the ceiling lock and
# who last unlocked it are columns of auth_local_credentials. They are left out of every archive and ignored in an archive that
# has them (an older one), so a restored row starts with the column defaults (no failures, no lock).
NEVER_EXPORTED_COLUMNS: dict[str, frozenset[str]] = {"auth_local_credentials": frozenset({"failed_count", "last_failed_at", "delay_until", "unlocked_by"})}
# USR2 / USR2-P2B: runtime security state of the Arx-only identities. Never written to an archive and never read from one (a
# `replace` restore leaves the rows alone): the sessions, the links, the failure tiers, the TOTP state and the self-service
# reset codes and their send counters (migration 0097 - a restore must neither revive a code nor hand back a fresh daily budget).
# The archive format is an allow-list (PROJECT_TABLES / ACCESS_TABLES / OPTIONAL_TABLES); this set is the guard that none of them
# is ever added to it, checked at import and again by `snapshot`.
NEVER_EXPORTED_TABLES = frozenset({"auth_local_sessions", "auth_local_links", "auth_local_failures", "auth_totp", "auth_totp_failures",
                                   # MFA-RECOVERY-CODES-2490: the recovery codes' hashes belong to the TOTP factor, which never travels either
                                   "auth_recovery_codes",
                                   # MFA-DEVICEKEY-2490: the phone keys are factor material (design 6: they never travel, like auth_totp)
                                   "auth_device_keys",
                                   # MFA-SECFIX-2500 SR-6: passkeys too - a restore never brings back a removed one
                                   "auth_webauthn_credentials",
                                   # MFA-RESET-HARDENING-2510: who must enrol again after an administrator's reset (runtime state of this box)
                                   "auth_factor_resets",
                                   # ARX-SYSTEM-ADMIN-2860: which Arx-only users are system administrators is decided here, never by an archive
                                   "arx_system_admins",
                                   "auth_local_reset_codes", "auth_local_reset_sends",
                                   # CR-WISKEY-HMAC-ROTATION-295: the bridge HMAC key set (sealed material) and its rotation history
                                   "bridge_keys", "bridge_rotations",
                                   # DOORHARD-295: the door-automation fire history (cooldown / cap counters, decisions) is never in an archive
                                   "door_automation_fires",
                                   # ECCACT-295: durable WisKey intents / relay map / feature registry - a restore must never revive an old intent
                                   "wiskey_fence_intents", "wiskey_relay_map", "wiskey_feature_registry", "wiskey_feature_intents",
                                   # WISKEY-RELAYMAP-2310: the relay map station revisions (with the map itself, never restored)
                                   "wiskey_relay_map_stations",
                                   # WISKEY-RELAYEXPORT-2320: the sealed relay map export log (a restore must never rewind an export number)
                                   "wiskey_relay_map_exports",
                                   # APPREFRESH-295: the phone app's refresh-token families and access tokens (hashes only) - a restore must
                                   # never revive a revoked family or an already-used refresh token
                                   "app_refresh_families", "app_refresh_tokens", "app_access_tokens",
                                   # CR-FLEET215: what this installation sent to the fleet receiver - runtime history of THIS box
                                   "fleet_report_log",
                                   # MAINT215B: the certificate files (the bytes are on the data volume and do not travel) and the reminder log (runtime history)
                                   "maint_files", "maint_reminder_log",
                                   # SUPPLIERDOCS-297: document-reading proposals - short-lived drafts tied to maint_files (which do not travel)
                                   "doc_extractions",
                                   # APPREFRESH2-295: the single-use device-key proof nonces
                                   "app_refresh_nonces",
                                   # APPREFRESH3-295: the device-key pins - a restore must neither drop one (a new key would bind without
                                   # the old key's proof) nor revive one
                                   "app_refresh_device_keys",
                                   # SESSIONEXCH2-295: the app WebView sessions and their one-time codes (hashes only) - a restore must never
                                   # revive a session or a code
                                   "app_web_sessions", "app_session_codes",
                                   # PARTNERAPI113-295: partner tokens (hashes), webhook targets and sealed secrets, queued payloads, the delivery log,
                                   # idempotency answers and the partner links of requests - a restore leaves the partner state of the target box alone
                                   "partner_clients", "partner_tokens", "partner_endpoints", "partner_outbox", "partner_deliveries",
                                   "partner_idempotency", "partner_ticket_links",
                                   # ATTEST232-295: hardware-attestation verdicts - a restore must never manufacture a "verified" device
                                   "app_refresh_attestations",
                                   # SUPPORT-WINDOW-2670: a restore must never open a support window again (its user and role rows stay out too: `snapshot`)
                                   "support_windows",
                                   # EVIDENCE-LINK-2680: the temporary evidence links, their log and the packages on disk - an archive never carries
                                   # one and a restore can never bring a withdrawn link back
                                   "evidence_links", "evidence_link_files", "evidence_link_transfers", "evidence_link_events"})
NEVER_EXPORTED_TABLES = NEVER_EXPORTED_TABLES | _tenants_backup.NEVER  # TENANTS-CORE-2690: pairings never travel (security document T19)
NEVER_EXPORTED_TABLES = NEVER_EXPORTED_TABLES | _shift_backup.NEVER  # SHIFT-ROSTER-2820: what happened on a shift stays where it happened
# CR-019 section 6.6: switch protection is safety state. A `replace` restore of an archive WITHOUT these tables (one written before
# them) keeps the current rows instead of emptying them - an older backup must never unprotect every switch.
# Frigate: the change log and the reviewed state are history, so an archive written before them does not empty them; the write-class
# policy is NOT kept (an older archive without it leaves every class OFF - the default - never a class that happened to be on).
KEEP_WHEN_ABSENT = frozenset({"door_automations", "device_bulk_protected", "device_switch_classified", "frigate_changes", "frigate_review_state", *DEVICE_TYPE_TABLES, "plan_view_prefs", *MAINTENANCE_TABLES}) | _energy_backup.KEEP_WHEN_ABSENT | _water_backup.KEEP_WHEN_ABSENT
# REPORT-STICKER-2820: a row that exists today stays exactly as it is, the archive only adds the missing ones - an old archive must not bring back
# the public code of a sticker that was replaced, turned off or removed since
KEPT_AS_THEY_ARE = frozenset({"report_stickers"})
KEEP_WHEN_ABSENT = KEEP_WHEN_ABSENT | {"bill_payments"}  # BILL-PAID-AMOUNT-2830: an older archive does not say what was paid, so it does not empty it
KEEP_WHEN_ABSENT = KEEP_WHEN_ABSENT | {"camera_rooms"}  # WALL-ROOMS-2630: an older archive does not forget the rooms chosen by hand
KEEP_WHEN_ABSENT = KEEP_WHEN_ABSENT | {"floor_sub_areas", "area_sub_areas"}  # FLOOR-SUBAREAS-2850: an older archive does not forget the division
KEEP_WHEN_ABSENT = KEEP_WHEN_ABSENT | {"place_names"}  # RENAME-PLACES-2860: an older archive does not forget the names
KEEP_WHEN_ABSENT = KEEP_WHEN_ABSENT | {"equipment_register"}  # SITE-HANDOVER-2640: an older archive does not forget the register
KEEP_WHEN_ABSENT = KEEP_WHEN_ABSENT | {"page_access"}  # PAGE-ACCESS-2770: an older archive never opens what was closed to somebody
KEEP_WHEN_ABSENT = KEEP_WHEN_ABSENT | _tenants_backup.KEEP_WHEN_ABSENT  # TENANTS-CORE-2690: an older archive never wipes the residents' list
KEEP_WHEN_ABSENT = KEEP_WHEN_ABSENT | _shift_backup.KEEP_WHEN_ABSENT  # SHIFT-ROSTER-2820: an older archive does not forget the teams
KEEP_WHEN_ABSENT = KEEP_WHEN_ABSENT | set(SCHEDULE_TARGET_TABLES)  # SCHEDULE-AREA-TARGET-2850: an older archive does not empty the schedules on a place
OPTIONAL_TABLES = {"audit": ["audit_log"], "events": ["events"]}
if NEVER_EXPORTED_TABLES & set(PROJECT_TABLES + ACCESS_TABLES + OPTIONAL_TABLES["audit"] + OPTIONAL_TABLES["events"]):
    raise RuntimeError("a never-exported table is listed for backup")
FILE_COLUMNS = {"plan_assets": ["storage_path"], "plan_versions": ["image_path", "stylized_path"], "floor_images": ["path"], "plan_bakes": ["path"], **_energy_backup.FILE_COLUMNS}
NAME_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,120}\.zip$")
KEEP = {"auto-pre-upgrade": 5, "auto-daily": 7, "auto-pre-restore": 3, "auto-pre-legacy-import": 5}  # OFFBOX-RESTORE-2300: the safety archive written before a restore from an off-box copy
CLOCK_SLACK_S = 600  # a folder on another machine may be dated a little ahead of the clock here
PART = ".tmp"  # beside the name of an archive that is being written
SETTINGS_KEEP = {"permission_revision", "instance_id", "installation_id", "app.version", "bridge.secret", "bridge.pairing_code", "bridge.paired_at",
                 # BRIDGE-STALE-DISCOVERY-2383: which Supervisor discovery messages THIS installation posted - local infrastructure state
                 "bridge.discovery_messages", "bridge.discovery_swept_at",
                 "multimedia.ma_direct",  # CR-016 17.3: the Music Assistant server address (its token is a file outside the archive)
                 "nvr.legacy_import_done",  # CR-022 section 7: a restore never re-arms the one-time import of the add-on options
                 "system.addon_restart_at",  # CR-022 review F6: the restart guard is local state, never restored
                 # SEC246 L4 (owner 2026-10-11): the self-update switch is the installation's current policy. A restore never takes it
                 # from an archive (an archive written while it was on - or before 2.4.4 - must not switch installing from Arx back on);
                 # the restore answer and its own `system.update.apply_enabled` audit row say what was kept and what the archive held.
                 "update.apply_enabled",
                 "site.ha_location",  # CR-029 S2: the home's location as last read (services/site_location.py) - re-read on connect, never carried
                 # CR-038 (review C4 / T13): the tickets module's switch, its settings document (public address, link durations, send
                 # hours ...), its display name (D33) and the WhatsApp account mapping describe THIS installation - never exported in a
                 # project backup and never restored from one. The module's tables are not project tables either (slice 1 notes,
                 # docs/changes/CR-038-S1-NOTES.md: a replace restore must not delete departments that open tickets reference).
                 "tickets.enabled", "tickets.settings", "tickets.name", "messaging.whatsapp", "messaging.pacing", "messaging.wa_policy",
                 # TKRULES-291: the rules that open tickets from alerts - a restore never switches a rule on or re-routes one
                 "tickets.rules",
                 # CR-NOTICE106: the notice board's switch and whether its TV links open on the remote channel are this installation's
                 # policy - a restore never switches the module on or opens the boards outside the LAN. The module's tables are not
                 # project tables (the tickets precedent: TV board tokens describe this installation's screens). NOTICESLIDES-295: the same
                 # classification for `notice_slides` / `notice_board_slides` (migration 0172: promo slides, the board photos): operational
                 # tables of the module, not in PROJECT_TABLES, because they hang off `notice_boards` ids that an archive does not carry
                 # (tests/test_notice_slides_295.py pins it).
                 "notices.enabled", "notices.boards.remote",
                 # BUSTIMES-295: the bus-times module's switch and stops describe THIS building (a restore must not switch a third-party feed on or
                 # re-aim it); the catalogue snapshot's status describes the local `transit_*` tables, which an archive does not carry
                 "transit.config", "transit.catalogue",
                 # BUSSTATUS-297: the source health (an outage in progress) is runtime state of this installation, not project data
                 "transit.health",
                 # NOTIFWA: the WhatsApp notification channel's master switch - a restore can never switch WhatsApp sending on
                 "notify.whatsapp",
                 # USR2: the Arx-only identity switch is the installation's own policy - a restore never switches local sign-in on
                 "security.local_identity",
                 # SVCIDENT2: the extended mode of the service identity - a restore never switches it on
                 "security.local_identity_extended",
                 # SVCIDENT3 (review S1 a): the scripts / scenes / automations Arx-only users may run - a restore never widens it
                 "security.local_identity_runnable",
                 # SCHEDIMPACT-295: the bridge's last report that it judges a local person's schedules (its schedule fences) - runtime
                 # state; an archive's "true" must never stand in for the live report (a script schedule would go to a bridge without them)
                 "bridge.schedule_fences",
                 # USR2 phase 2: where links sent by WhatsApp point - an archive never re-aims reset links
                 "security.local_public_url",
                 # USR2 phase 4: passwordless sign-in and the Android app association - an archive never switches them on / re-aims them
                 "security.local_passkey_first", "security.local_passkey_android",
                 # CR-WISKEY-LEASE-REVOCATION-EVENT 7.3: the capture-lease route switch, its lease length and the C03 lookup scope are
                 # this installation's security policy - never taken from an archive, so a restore can never loosen them
                 "access.capture_lease", "access.capture_lease_seconds", "access.lookup_scope",
                 # BACKUP-HASH-ENC: the backup password's minimum length is this installation's policy - never loosened by an archive
                 "backup.password_min",
                 "backup.measurements_hold_days",  # BACKUP-HONEST-REST-2830: how long this installation keeps the older backup
                 # DATASTORE-295: the monthly restore drill's switch is this installation's own schedule - never exported or restored
                 "backup.drill.monthly",
                 # HARDEN271 item 1 (2.7.0 integration notes, open risk 9): what 2.7.0 added that describes THIS installation.
                 # WA-SEND-FIX: the HMAC key of the phone hashes - restored, every number-based opt-out stops matching; exported,
                 # the key sits in the archive in the clear.
                 "access.messaging.phone_key",
                 # people messaging (its `enabled` switch, WA-SEND-FIX caps / send hours, WA-CONSENT-LINK `consent_by_link`): an
                 # archive never switches messaging or consent by link on and never loosens a cap (the notify.whatsapp precedent)
                 "access.messaging",
                 # WISKEYID: the external-grant switch and its limits are security policy - never loosened by an archive
                 "access.external_grants", "access.external.max_days", "access.external.max_doors",
                 "access.external.phone_fresh_days", "access.external.code_hour", "access.external.local_approvers",
                 # PHYSENTRY070-295: the post-assignment entry tick and its vendor notice (default off) - never switched on by an archive
                 "access.external.arrival_after_grant",
                 # K7: the resume cursor of an interrupted grant re-decision is this database's runtime state, never an archive's
                 "access.external.redecide_cursor",
                 # CR-BULKPEOPLE-295: the bulk people switch is security policy too - never switched on by an archive
                 "access.bulk_people",
                # WKR5ADOPT-295 (W-006): the WisKey-verified people CSV preview switch and its authority binding - never from an archive
                "access.people_csv_preview", "access.people_csv_binding",
                 # STATIONPERM-295: the per-station permission switch is security policy - never changed by an archive
                 "access.station_permissions",
                 # COMPLY108-295: the compliance export switch is security policy - never switched on by an archive
                 "access.compliance_export",
                 # SECFIX2-295 / PUB-03: the retention period and the per-vendor cap of vendor-typed technicians (privacy policy)
                 "access.external.pending_retention_days", "access.external.pending_max_per_vendor",
                 # SVCIDENT2: the bridge's last reported copy of the extended switch is runtime state (re-read on the next push)
                 "bridge.local_identity_extended",
                 # EXTID-295 (CR-USR2 13.6, owner decision 3 of 2026-10-21): the bridge's last report that the service user is restricted -
                 # runtime state; an archive's "true" must never stand in for the live report (it would admit extended items until the next push)
                 "bridge.service_policy_restricted",
                 # DOOR-BRIDGE-BLOCK-2404: the bridge's last report of its WisKey door block (bridge 0.10.5) - runtime state, re-read on the next push
                 "bridge.wiskey_execute_policy",
                # CR-WISKEY-HMAC-ROTATION-295: the key rotation switch and its reminder are this installation's policy - never from an archive
                "bridge.key_rotation", "bridge.key_rotation.reminder_days",
                # BKPFIX-295: the four WisKey ACR5 read switches (wiskey_acr5.FLAGS) are this installation's go-live decision - never exported
                # in a backup and never switched on by a restore (they stay as the installation has them, default OFF)
                "wiskey.acr5_access_state", "wiskey.acr5_normalize_user", "wiskey.acr5_presence", "wiskey.acr5_feature_plans"}
UPDATE_SWITCH_KEY = "update.apply_enabled"
BACKGROUND_ROOT = "ui_backgrounds/"
# CR-022 section 9: `recorder_connections` (the NVR connection with its encrypted password) is deliberately NOT a backup table:
# never written to an archive, never read from one, and a `replace` restore leaves the row alone (it is not in PROJECT_TABLES).
# Its key file lives in keys/, which never enters an archive (`_rel`).
# CR-022 security review F1: what a restore may write into the data directory. Only the plan files the archive's own rows
# reference (FILE_COLUMNS), under these roots, never the key folder, a database file or the add-on options - whatever the
# archive contains. The same rule drops an archive row whose file column points anywhere else (it could steer a later read).
RESTORABLE_ROOTS = ("plans/", "ui_backgrounds/") + _energy_backup.RESTORABLE_ROOTS  # CR-023: stored bill PDFs and business logos (energy/bills/, energy/assets/); CRY: the background pictures
# CR-038 S4 (spec 7.4, public-core notes wiring item 8, W11): the tickets attachments folder may be written by a restore - a root of
# its own, disjoint from every other module's. The ticket tables are operational data and are not in PROJECT_TABLES, so a project
# archive references no ticket file today: the root is what the spec asks, and it lets a later archive kind carry the photos.
RESTORABLE_ROOTS = RESTORABLE_ROOTS + ("tickets/",)
FILE_COLUMNS["tenant_document_files"] = ["path"]  # TENANT-DOCUMENTS-2820: the originals travel; the page pictures are made again
RESTORABLE_ROOTS = RESTORABLE_ROOTS + ("tenants/documents/",)
# BACKUP-NOT-INCLUDED-2820: the rows of these pictures were always carried and the pictures were not. A photo of a resident's inquiry goes by the usual
# rule. The three columns of PICTURES may be empty, and an unsafe value empties them (safe_paths.RESTORE_SHAPES) instead of dropping the row: what
# is before the stored value on the disk, and what the value starts with. An imported case (`imported/`) stays out: it is brought in again from its file.
FILE_COLUMNS["tenant_inquiry_files"] = ["path"]
PICTURES = (("case_items", "file_path", "", "cases/"), ("sites", "image_path", "catalog_images/", "site-"), ("buildings", "image_path", "catalog_images/", "building-"))
JPEG_ROOTS = ("cases/", "catalog_images/", "tenants/inquiries/")  # Arx writes nothing but JPEG there
RESTORABLE_ROOTS = RESTORABLE_ROOTS + JPEG_ROOTS
# RECORDING-CERT-2650: recording_certificates/ is NOT a restorable root - the stored certificate PDFs are export only (N1, above)
_NEVER_RESTORED_NAME = re.compile(r"(^options\.json$|\.db$|\.db-|\.sqlite|-wal$|-shm$|-journal$|\.key$)", re.IGNORECASE)
# CR-020 S2C security review finding 4: runtime state of the multi-camera batches (the batch record with who started it and
# the request id, its heartbeat, the device lock). Never exported, never restored, never deleted by a `replace` restore -
# a restore in the middle of a batch must not drop the device lock, and an old archive must not bring back a stale one.
# CR-033 section 9: the door settings (`doors.trusted_path`, default `off`) are never exported and never restored - a restore
# can never loosen them (the installation keeps its own, fail-closed value). Simplification recorded in the wave-1 report: the
# CR's "apply the stricter one" also never tightens from an archive.
# CR-FLEET215: `fleet.*` (the consent switch and the last-attempt state) describes THIS installation - an archive never switches the
# fleet report on, and never carries it to another box. READYFLEET-295: `demo.*` (CR-READY96 demo mode; today `demo.allow_remote`) is kept
# the same way - a restore can never allow a remote demo on a box that did not allow it (stricter than CR-READY96's first note, recorded
# in docs/changes/READYFLEET-295.md). PARTNERAPI113-295: `partner.*` (the partner switches and limits) are this installation's policy.
SETTINGS_KEEP_PREFIXES = ("nvr.batch.", "doors.", "fleet.", "demo.", "partner.",
                          "evidence_links.")  # EVIDENCE-LINK-2680: sending evidence outside is this installation's policy - a restore never turns it on
SETTINGS_KEEP_PREFIXES = SETTINGS_KEEP_PREFIXES + _tenants_backup.SETTINGS_KEEP_PREFIXES  # TENANTS-CORE-2690: the gate's exposure stays with this box
# SAFE2-295 (2.10.0 release notes, open items): the external-grant card switch (GRANTS3-295 X5, `access.external.cards`) is security policy
# like its siblings above (WISKEYID) - never exported, never taken from an archive, so a restore can never switch card grants on.
SETTINGS_KEEP = SETTINGS_KEEP | {"access.external.cards", "privacy.local_purge", "privacy.local_purge_days", "privacy.personal_export"}  # IDENT146: purge / export policy of THIS installation
# HEALTH-GO2RTC-FOLLOWUP-2431: the chosen video service is an address of THIS installation's internal network - never exported, never restored
SETTINGS_KEEP = SETTINGS_KEEP | {"media.video_service_selection"}
# APPREFRESH-295: the phone app's persistent sign-in switch and its lifetimes are security policy - never exported, never restored
SETTINGS_KEEP = SETTINGS_KEEP | {"security.app_refresh", "security.app_refresh_absolute_days", "security.app_refresh_idle_days",
                                 "security.app_refresh_access_minutes", "security.app_refresh_admin_absolute_days",
                                 "security.app_refresh_admin_idle_hours"}
# REL2140 review M-2: the people-count privacy switch and its retention (ZONECOUNT107) are this installation's privacy policy - a restore
# never switches counting on, and never switches it off behind the audited PUT /occupancy/settings; the denied-attempt alert switch
# (DENYALERT133) is policy too, and its cursor is runtime state (an archive's older cursor would replay up to an hour of denials)
SETTINGS_KEEP = SETTINGS_KEEP | {"occupancy.enabled", "occupancy.retention_days", "access.external.denied_alert", "access.external.denied_cursor"}
# APPREFRESH2-295: the device-key mode (off | optional | required) - a restore must never weaken it
SETTINGS_KEEP = SETTINGS_KEEP | {"security.app_refresh_device_key"}
# MFA-STEPUP-TRAIN-2490: the step-up switch, its window and its channel are security policy - a restore must never weaken them
SETTINGS_KEEP = SETTINGS_KEEP | {"security.step_up", "security.step_up_minutes", "security.step_up_local"}
# MFA-T095-REST-2530: the phone approval and the alarm-code step-up switches are security policy too
SETTINGS_KEEP = SETTINGS_KEEP | {"security.push_approval", "security.step_up_alarm_pin"}
# MFA-PASSKEYS-2490: whether passkeys count for every user is security policy too
SETTINGS_KEEP = SETTINGS_KEEP | {"security.passkeys_all_users"}
# MFA-HA-PASSKEY-2520: whether a home-system user's passkey is a remote sign-in factor is security policy too
SETTINGS_KEEP = SETTINGS_KEEP | {"security.passkey_remote_factor"}
# MFA-POLICY-2490: the sign-in factor policy, its mode, the wall exemption and the long-lived-token rule - a restore never changes them
SETTINGS_KEEP = SETTINGS_KEEP | {"security.factor_policy", "security.factor_policy_mode", "security.factor_wall_exempt", "security.remote_long_lived_tokens"}
# MFA-DEVICEKEY-2490: what a phone key needs per signature is security policy too
SETTINGS_KEEP = SETTINGS_KEEP | {"security.device_key_auth"}
# MFA-DEVICEKEY-ATTEST-2490: the phone-key attestation mode (off | preferred | required) - a restore must never weaken it
SETTINGS_KEEP = SETTINGS_KEEP | {"security.device_key_attestation"}
# MFA-RESET-HARDENING-2510: from which channel an administrator may reset another user's factors (owner Q53) - never from an archive
SETTINGS_KEEP = SETTINGS_KEEP | {"security.factor_reset_channel"}
# RELEASE-2510-TRAIN: the re-enrolment after a recovery-code sign-in (owner Q14: off) - a restore never changes it
SETTINGS_KEEP = SETTINGS_KEEP | {"security.recovery_reenrol"}
# WKWRITE-295: the anchor of the WisKey people-write lineage (generation + last intent sequence) describes THIS installation's lineage
# file, which lives outside every backup - an archive must never carry it or move it backwards (services/wiskey_write_lineage.py)
SETTINGS_KEEP = SETTINGS_KEEP | {"wiskey.native_write.lineage_anchor"}
# SESSIONEXCH2-295: the WebView session exchange switch and its lifetimes are this box's security state
SETTINGS_KEEP = SETTINGS_KEEP | {"security.app_session_exchange", "security.app_session_idle_minutes", "security.app_session_max_days"}
# APPREFRESH3-295: the key-reset notice wording sits with the rest of the app sign-in policy (kept, never taken from an archive)
SETTINGS_KEEP = SETTINGS_KEEP | {"security.app_refresh_key_reset_notice_title", "security.app_refresh_key_reset_notice_body",
                                 "security.app_refresh_key_released_notice_title", "security.app_refresh_key_released_notice_body"}
# ATTEST232-295: the attestation mode, minimum level and trust roots are security policy - a restore must never weaken or swap them
SETTINGS_KEEP = SETTINGS_KEEP | {"security.app_refresh_attestation", "security.app_refresh_attestation_min_level",
                                 "security.app_refresh_attestation_android_roots"}
# WISKEY-ADOPT-2272 review H2: WisKey's automatic installation describes THIS box - the switch (an archive must never switch staging /
# restarts / the bridge's automatic pairing on elsewhere), the restart claim and the staged-tree digest (an archive must never make a
# restart repeat or let Arx overwrite a tree it did not stage), the WisKey account list of the last signed registry sync, and the event
# cursor (an older archive cursor would replay events or hide a gap). Never exported, never restored (`wiskey.installation.*` by prefix).
SETTINGS_KEEP = SETTINGS_KEEP | {"wiskey.auto_install", "wiskey.installation.restart_digest", "wiskey.events.cursor"}
# DOCS-ONBOARDING-2530: whether the getting-started checklist is on describes THIS installation's first run - an archive of another box
# (or of this one before its setup) never switches it on or off
SETTINGS_KEEP = SETTINGS_KEEP | {"onboarding.enabled"}
SETTINGS_KEEP_PREFIXES = SETTINGS_KEEP_PREFIXES + ("wiskey.installation.",)
# WISKEY-MANAGED-INSTALL-2382: the owner's managed-installation switches, the adoption record, the last run and the tree Arx installed
# describe THIS box - an archive must never switch managed installs on, claim an adoption or offer a rollback of another box's tree
SETTINGS_KEEP_PREFIXES = SETTINGS_KEEP_PREFIXES + ("wiskey.managed.",)
# WISKEY-PKG-2590: whether this installation is the lab (lab WisKey packages allowed) describes THIS box - an archive of the lab must
# never turn a customer site into a lab
SETTINGS_KEEP_PREFIXES = SETTINGS_KEEP_PREFIXES + ("wiskey.package.",)
# OFFBOX-RESTORE-2300 (owner 2026-10-30): the restore defaults and the local safety-archive switch are this installation's policy
SETTINGS_KEEP = SETTINGS_KEEP | {"bootstrap_state"}  # OFFBOX-OWN-COPIES-2820: a restore does not carry the installation's first-run mark
SETTINGS_KEEP = SETTINGS_KEEP | {"backup.offbox_restore_scope", "backup.local_restore_scope", "backup.safety_before_local_restore"}
# WXH-LEFTOVERS-2405 (CR-034 section 7): who is "the owner" for the bridge-key notices is security policy (an archive must never redirect
# them), and the watchdog's record of what it reported plus the bridge's last reported key generation are runtime state of THIS box
SETTINGS_KEEP = SETTINGS_KEEP | {"security.owner_contacts", "bridge.watchdog", "bridge.peer_key_generation", "bridge.peer_key_generation_at"}
# WXH4-EMERGENCY-REVOKE-2407: an emergency revocation of the bridge key is THIS box's security state - a restore can neither lift it (the
# bridge operations stay blocked until the bridge proves the new code) nor invent one
SETTINGS_KEEP = SETTINGS_KEEP | {"bridge.revocation"}
# SEC-FIX-2520 SEC-3 (DEEP-REVIEW-2520-SECURITY): the older remote sign-in policy was not on this list, so every restore put the
# archive's (older, possibly looser) values back: the second-factor policy and its bearer switch, the remote-access policy, the
# administrators' MFA rule and default, the strict CSP, and the Arx-only identities' session / password / lockout rules.
SETTINGS_KEEP = SETTINGS_KEEP | {"security.second_factor_policy", "security.second_factor_bearer", "remote.policy", "remote.require_mfa_admin",
                                 "remote.admins_default", "remote.csp_enforce", "remote.session",
                                 "remote.idle_lock_minutes", "security.local_session", "security.local_admin_session_days",
                                 "security.local_password_min", "security.local_lock_mode", "security.local_link_ttl_h",
                                 "security.building_reach",  # round 14: how far a building binding reaches (permission reach)
                                 "security.area_rule",  # AREA-RULE-2830: the mark or the area decides under a deny (permission reach)
                                 "security.area_rule_doors",  # AREA-RULE-DOORS-2830: the same about opening a door
                                 "security.alarm_pages", "page_access.alarm_told",  # ALARM-PAGES-2830: what closing the alarm pages takes away, and its notice
                                 "access.place_deny_told",  # PLACE-DENY-NOTICE-2830: told once in an installation
                                 "access.area_rule_told",  # AREA-RULE-NOTICE-2830: the same
                                 "access.upgraded_from"}  # UPGRADE-NOTICE-2850: the release that ran before here; a restore writes its own
# SEC-FIX-2520 SEC-3: the security and remote-access families are kept BY DEFAULT (fail closed): a `security.*` / `remote.*` key is
# never exported and never restored unless it is named in SETTINGS_TRAVEL - presentation and resource preferences that hold no
# sign-in or access rule. Every key of the families is classified by name in SETTINGS_KEEP or SETTINGS_TRAVEL
# (tests/test_secfix_restore_settings_2520.py fails for a new key that is in neither).
POLICY_PREFIXES: tuple[str, ...] = ("security.", "remote.", "access.station_")
# DEEP-REVIEW-2520-BACKEND-CORE CORE-04: listening and media through the door stations (privacy policy, the `access.station_*` family -
# fail closed like the families above) and how long the audit is kept (an archive must never shorten it)
SETTINGS_KEEP = SETTINGS_KEEP | {"access.station_listen", "access.station_media", "access.station_media_max_talk_s",
                                 "access.station_media_provider", "audit.retention_days"}
# WISKEY-MEDIA-V2-2530 (classified by RELEASE-2530-TRAIN after the 2.53 gate): which signed protocol carries station video / talk /
# listen (system administrator only, needs bridge 0.10.9+) - station media policy like the keys above; an archive never switches it
SETTINGS_KEEP = SETTINGS_KEEP | {"access.station_media_direct_v2"}
# STATION-CAPS-2600 review fixes: whether the door screens enforce WisKey's capabilities before a successful read - a door policy of this
# installation (system administrator only); an archive never switches it
SETTINGS_KEEP = SETTINGS_KEEP | {"access.station_caps_only_when_read"}
# AKUVOX-READONLY-2610: the stations Arx learned are read only (services/akuvox_readonly.py KNOWN_KEY) and whether this WisKey ever
# answered the capabilities read (OFFERED_KEY) - runtime knowledge of THIS installation's WisKey; an archive's older set could forget a
# read-only station, so neither is exported or restored. Review round 2 (H3, the lead's decision): the installation switch
# `access.akuvox_writes_allowed` is never exported either, and EVERY restore (replace and merge) ends with it written `off`, audited
# (via: restore) - a restore never turns Akuvox writes on (`restore`, _akuvox_writes_off).
SETTINGS_KEEP = SETTINGS_KEEP | {"access.station_providers_known", "access.station_caps_offered", "access.akuvox_writes_allowed"}
SETTINGS_TRAVEL = frozenset({"remote.default_profile", "remote.wall_profile", "remote.max_live_streams", "remote.mse_fallback"})

# CORE-02 (DEEP-REVIEW-2520-BACKEND-CORE): when the automatic daily backup last ran and which archive was last handed to the off-box
# copies - runtime state of THIS installation (an archive's older record would make the next copy late), never exported or restored
DAILY_STATE_KEY = "backup.daily.state"
SETTINGS_KEEP = SETTINGS_KEEP | {DAILY_STATE_KEY}
# PRE-UPGRADE-COPY-2800: {"to", "at", "reason"} of an upgrade that went on without its safety copy; speaks of the files of THIS installation
PRE_UPGRADE_KEY = "backup.pre_upgrade.failed"
SETTINGS_KEEP = SETTINGS_KEEP | {PRE_UPGRADE_KEY}
# BACKUP-SIZE-2820: {"at", "kind", "reason", "needed_bytes", "free_bytes"} of the last daily or manual copy that was not written, until the next good one
LAST_FAILED_KEY = "backup.last_failed"
SETTINGS_KEEP = SETTINGS_KEEP | {LAST_FAILED_KEY}
# RESTORE-SAFE-2820: which restores of THIS installation were committed (their files are settled by it)
SETTINGS_KEEP = SETTINGS_KEEP | {restore_files.MARK_KEY}
# REPORT-UPTIME-2650 (review F1): when THIS installation first ran the recorder alerts of 2.64.1 (building_report_extra.UPGRADE_KEY) - it speaks of
# this installation's notifications, which no archive carries, and a restore does not restart the backend to mark it again: never exported or restored
SETTINGS_KEEP = SETTINGS_KEEP | {"report.uptime.upgrade"}
# CALL-ON-WALL-KIOSK-2830: in the archive, and restored only where this installation has no value of its own (a new computer). An older archive
# must not switch a screen on again that was switched off here since.
SETTINGS_KEEP_WHEN_SET = frozenset({"intercom.call_screens"})


def _kept_setting(key: Any) -> bool:
    return isinstance(key, str) and (key in SETTINGS_KEEP or key.startswith(SETTINGS_KEEP_PREFIXES)
                                     or (key.startswith(POLICY_PREFIXES) and key not in SETTINGS_TRAVEL))


def _patch_fields() -> dict[str, Any]:
    """The PATCH /settings model's fields by their settings key (call time: the router is imported only when a restore runs)."""
    from ..routers.settings import SettingsPatch

    return {f.alias: f for f in SettingsPatch.model_fields.values() if f.alias}


def _valid_setting_value(key: str, value: Any, fields: dict[str, Any]) -> bool:
    """CORE-04 (DEEP-REVIEW-2520-BACKEND-CORE): an archive's settings row passes the checks a normal settings write runs - the
    PATCH /settings model's type, pattern, enum and range for a key it knows (the stored text as it is, or its JSON for an object,
    a list or a number), an integer for INT_KEYS. A key that neither knows (a module's own setting, written through its own route)
    is taken as before. Stored values are text: anything else is refused."""
    from pydantic import ValidationError

    from ..routers.settings import SettingsPatch
    from .settings_store import INT_KEYS

    if value is None or value == "":
        return True  # an empty row reads as the default (settings_store.read_settings: `stored or default`)
    if not isinstance(value, str):
        return False
    if key in INT_KEYS:
        try:
            int(value)
        except ValueError:
            return False
    if key not in fields:
        return True
    try:
        SettingsPatch.model_validate({key: value})
        return True
    except ValidationError:
        pass
    try:
        parsed = json.loads(value)
    except ValueError:
        return False
    if parsed is None:
        return False
    try:
        SettingsPatch.model_validate({key: parsed})
        return True
    except ValidationError:
        return False


def _drop_invalid_settings(data: dict[str, list[dict[str, Any]]]) -> list[str]:
    """CORE-04: remove, in place, the archive's settings rows whose value a settings write would refuse; returns their keys. The
    installation keeps its current value of such a key (a `replace` restore does not delete it) - never a value that breaks
    GET /settings or the housekeeping pass."""
    rows = data.get("settings")
    if not rows:
        return []
    fields = _patch_fields()
    keep: list[dict[str, Any]] = []
    bad: list[str] = []
    for r in rows:
        key = r.get("key") if isinstance(r, dict) else None
        if isinstance(key, str) and not _kept_setting(key) and not _valid_setting_value(key, r.get("value"), fields):
            bad.append(key)
            continue
        keep.append(r)
    rows[:] = keep
    return sorted(set(bad))


MAX_UPLOAD = 200 * 1024 * 1024
# LOWS-BACKEND-2550 (CORE-09): the decompressed size of an archive member is checked before it is read - the upload limit above is on
# the COMPRESSED file, and a highly compressible member would otherwise be held whole in memory (by the upload, by every list of the
# backups and by the notification monitor's pass). Far above anything a real installation writes.
MANIFEST_MAX_BYTES = 1024 * 1024
TABLE_MEMBER_MAX_BYTES = 256 * 1024 * 1024
FILE_MEMBER_MAX_BYTES = 512 * 1024 * 1024
# BACKUP-SIZE-2820: zipfile builds an object for every line of the contents list, about ten times its size, so an uploaded file is judged by
# its end record first. Far above a real installation as well.
MEMBERS_MAX = 100_000
DIRECTORY_MAX_BYTES = 16 * 1024 * 1024
AHEAD_MAX_S = 2 * 86400  # a backup dated further ahead than this was not made by a computer with a right clock
WORD_MAX, NOTE_MAX = 40, 1000  # characters the list shows of a manifest's kind and version, and of its note


def read_member_capped(z: zipfile.ZipFile, name: str, cap: int) -> bytes:
    """One archive member, refused (ValueError) when its declared or its real decompressed size is over `cap`."""
    info = z.getinfo(name)
    if info.file_size > cap:
        raise ValueError(f"backup member {name} is too large ({info.file_size} bytes, at most {cap})")
    with z.open(info) as f:
        data = f.read(cap + 1)
    if len(data) > cap:
        raise ValueError(f"backup member {name} is too large (at most {cap} bytes)")
    return data


def check_member_sizes(z: zipfile.ZipFile) -> None:
    """Every member against its cap, before anything of a restore is deleted or written (ValueError names the first one over)."""
    for info in z.infolist():
        name = info.filename
        cap = (MANIFEST_MAX_BYTES if name == "manifest.json" else TABLE_MEMBER_MAX_BYTES if name.startswith("data/")
               else FILE_MEMBER_MAX_BYTES if name.startswith("files/") else None)
        if cap is not None and info.file_size > cap:
            raise ValueError(f"backup member {name} is too large ({info.file_size} bytes, at most {cap})")
DAILY_SECONDS = 24 * 3600


def backups_dir(settings: Settings) -> Path:
    d = settings.data_dir / "backups"
    d.mkdir(parents=True, exist_ok=True)
    return d


def _tables(conn: sqlite3.Connection) -> set[str]:
    return {r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type = 'table'").fetchall()}


def _columns(conn: sqlite3.Connection, table: str) -> list[str]:
    return [r[1] for r in conn.execute(f"PRAGMA table_info({table})").fetchall()]


def schema_version(conn: sqlite3.Connection) -> int:
    if "schema_migrations" not in _tables(conn):
        return 0
    row = conn.execute("SELECT MAX(version) FROM schema_migrations").fetchone()
    return int(row[0] or 0)


def snapshot(conn: sqlite3.Connection, include_access: bool = True, include_audit: bool = False, include_events: bool = False) -> dict[str, list[dict[str, Any]]]:
    existing = _tables(conn)
    tables = PROJECT_TABLES + (ACCESS_TABLES if include_access else []) + (OPTIONAL_TABLES["audit"] if include_audit else []) + (OPTIONAL_TABLES["events"] if include_events else [])
    out = {t: [dict(r) for r in conn.execute(f"SELECT * FROM {t}").fetchall()] for t in tables if t in existing and t not in NEVER_EXPORTED_TABLES}
    for t, cols in NEVER_EXPORTED_COLUMNS.items():
        if t in out:
            out[t] = [{k: v for k, v in r.items() if k not in cols} for r in out[t]]
    _shift_backup.export(conn, out)
    from . import support_windows

    support = support_windows.support_user_ids(conn)
    for t, key in (("users", "id"), ("auth_local_credentials", "user_id"), ("bindings", "subject_id"), ("identity_links", "local_user_id")):
        if t in out and support:
            out[t] = [r for r in out[t] if r.get(key) not in support]
    if "settings" in out:  # review M3: what a restore never writes back (secrets, identity, pairing) never leaves in an archive either
        out["settings"] = [r for r in out["settings"] if not _kept_setting(r.get("key"))]
    return out


def _file_refs(data: dict[str, list[dict[str, Any]]]) -> list[str]:
    refs: dict[str, None] = {}  # in order, each once
    for table, cols in FILE_COLUMNS.items():
        for row in data.get(table, []):
            refs.update((str(v), None) for c in cols if (v := row.get(c)))
    refs.update((rel, None) for table, *_rest in PICTURES for row in data.get(table, []) if (rel := _picture(table, row)))
    # CRY (2026-10-10): the background pictures are referenced by a settings row (`ui.background_images`, the stamp of each uploaded
    # slot), not by a table column: a slot with a stamp travels with the archive and comes back with a restore
    from ..routers.ui_background import STAMPS_KEY, rel_path, stored_stamps

    for row in data.get("settings", []):
        if row.get("key") == STAMPS_KEY:
            for slot, stamp in stored_stamps(row.get("value")).items():
                if stamp:
                    refs[rel_path(slot)] = None
    # RECORDING-CERT-2650: the stored PDF of every certificate and language with a file record (well-formed names only)
    from .recording_certificate import backup_refs

    refs.update((r, None) for r in backup_refs(data.get("recording_certificate_files", [])))
    return list(refs)


def _picture(table: str, row: dict[str, Any]) -> str | None:
    """Where the picture of a case item, a site or a building is, from the data directory; None when the row has none that Arx could have written."""
    column, before, starts = next(p[1:] for p in PICTURES if p[0] == table)
    v = row.get(column)
    return before + v if isinstance(v, str) and v.startswith(starts) and safe_paths.RESTORE_SHAPES[(table, column)].fullmatch(v) else None


def _pictures_here(settings: Settings, conn: sqlite3.Connection, data: dict[str, list[dict[str, Any]]]) -> set[str]:
    """A merge leaves a row that is here as it is, so its picture too: the same path in an archive may hold other bytes. Only a picture the row of today
    names, and whose file is gone, comes back. A row of the archive that is new here does not write over the picture of another one either."""
    kept: set[str] = set()
    for table, column, before in (*(p[:3] for p in PICTURES), ("tenant_inquiry_files", "path", "")):
        rows = data.get(table, [])
        now = {r[0]: r[1] for r in conn.execute(f"SELECT id, {column} FROM {table}").fetchall()} if rows else {}
        named = set(now.values())
        for r in rows:
            if isinstance(r, dict) and isinstance(v := r.get(column), str) and isinstance(rid := r.get("id"), str):
                if now.get(rid, v) != v or (v in named and (settings.data_dir / (before + v)).exists()):
                    kept.add(before + v)
    return kept


def _rel(settings: Settings, ref: str) -> str | None:
    """Zip member name for a stored file reference (paths are kept relative to the data directory)."""
    p = Path(ref)
    if p.is_absolute():
        try:
            p = p.relative_to(settings.data_dir)
        except ValueError:
            return None
    rel = p.as_posix()
    if rel.startswith("../") or "/../" in rel or rel.startswith("/"):
        return None
    if rel == "keys" or rel.startswith("keys/"):
        return None  # private signing keys never enter a backup (T067); a restored installation gets its own key
    return rel


def restorable(rel: str | None) -> bool:
    """True when `rel` (a path relative to the data directory, `/`-separated) is a file a restore may write: under
    RESTORABLE_ROOTS; no absolute path, drive, backslash, NUL, empty / `.` / `..` segment; never a `keys` folder, a database
    file, a key file or `options.json` (review F1)."""
    if not isinstance(rel, str) or not rel or rel.startswith("/") or "\\" in rel or ":" in rel or "\x00" in rel:
        return False
    parts = rel.split("/")
    # `secrets/` (CR-038: the tickets module key `tickets_key.<id>`, the messaging key) is named here too, not only left out of
    # RESTORABLE_ROOTS: a later root added to that list can never let an archive write a key (code review V16)
    if any(p in ("", ".", "..") for p in parts) or any(p.lower() in ("keys", "secrets") for p in parts):
        return False
    if not rel.startswith(RESTORABLE_ROOTS):
        return False
    return _NEVER_RESTORED_NAME.search(parts[-1]) is None


class Damaged(OSError):
    """BACKUP-CHECKED-2830: an archive that was just written and does not read back."""


def _read_back(path: Path) -> None:
    """Every file of the archive against its checksum, or `Damaged`. What was written is sent to the disk and dropped from the memory first where the
    system can do that (Linux), so that the disk is what is read."""
    with open(path, "r+b") as f:
        os.fsync(f.fileno())
        if hasattr(os, "posix_fadvise"):
            with contextlib.suppress(OSError):
                os.posix_fadvise(f.fileno(), 0, 0, os.POSIX_FADV_DONTNEED)
    try:
        with zipfile.ZipFile(path) as z:
            bad = z.testzip()
    except (zipfile.BadZipFile, zlib.error, struct.error, EOFError) as exc:
        raise Damaged(errno.EIO, f"the archive does not read back ({type(exc).__name__})") from None
    if bad:
        raise Damaged(errno.EIO, f"the archive does not read back: {bad}")


@contextlib.contextmanager
def _whole(out: Path, *, read_back: bool = False) -> Iterator[Path]:
    """PRE-UPGRADE-COPY-2800: an archive is written beside its name and takes it only when it is whole. A write that failed leaves nothing.
    BACKUP-CHECKED-2830: `read_back` (an archive that is made here): every file in it is read and compared with its checksum first - a list of
    contents that reads says nothing about what is behind it."""
    tmp = out.with_name(out.name + PART)
    try:
        yield tmp
        if read_back:
            _read_back(tmp)
        tmp.replace(out)
    except BaseException:
        with contextlib.suppress(OSError):
            tmp.unlink(missing_ok=True)
        raise


# ONCE-REST-2830: the archives being written now, in the order they came, each with what its files weigh. Two that run together (the daily one and a
# manual one, or two uploads: BACKUP-UPLOAD-NAME-2850) never share a name, and each leaves room for what those before it have still to write.
_WRITING: dict[Path, int] = {}
_WRITING_LOCK = threading.Lock()
register_reset(__name__, ("_WRITING",), _WRITING.clear)  # tests/test_singletons_registered.py


def _room(folder: Path, heavy: int, reserve: int, out: Path | None = None) -> None:
    """Refuse (NoSpace) what does not fit beside the archives that came before `out` (None: before a new one). Called with the lock held."""
    ahead = 0
    for path, weight in _WRITING.items():
        if path == out:
            break
        if path.parent == folder:
            ahead += max(0, weight - backup_space.size_of(path.with_name(path.name + PART)))
    backup_space.require(folder, heavy + ahead, reserve)


@contextlib.contextmanager
def _named(settings: Settings, kind: str, stamp: str, heavy: int, reserve: int) -> Iterator[Path]:
    """A name that no archive has, in the folder or in the making, held until the block ends. The room is asked for in the same step, so of two
    that start together the first one gets it. Nothing to write and nothing to leave (a file that is on the disk already): no room is asked for."""
    folder = backups_dir(settings)
    with _WRITING_LOCK:
        if heavy or reserve:
            _room(folder, heavy, reserve)
        out = folder / f"{kind}-{stamp}.zip"
        n = 1
        while out.exists() or out in _WRITING:
            n += 1
            out = folder / f"{kind}-{stamp}-{n}.zip"
        _WRITING[out] = heavy
    try:
        yield out
    finally:
        with _WRITING_LOCK:
            _WRITING.pop(out, None)


def _file_bytes(settings: Settings, data: dict[str, list[dict[str, Any]]], energy_history: bool, water_history: bool) -> int:
    """What the files of an archive weigh before they are compressed (most of them hardly shrink). A measurement database counts twice: it is
    copied beside before it goes in."""
    refs = {rel for rel in (_rel(settings, ref) for ref in _file_refs(data)) if rel}
    stores = (["energy.db", "measure.db"] if energy_history else []) + (["water.db"] if water_history else [])
    return sum(backup_space.size_of(settings.data_dir / rel) for rel in refs) + 2 * sum(backup_space.size_of(settings.data_dir / n) for n in stores)


def _restore_bytes(settings: Settings, z: zipfile.ZipFile) -> int:
    """What a restore adds to the disk while it runs, as far as the sizes tell (`Swap.differing` asks again, by content): every file that is not here, and the
    measurement databases, which are unpacked beside."""
    grow = 0
    for info in z.infolist():
        if info.filename.startswith("files/"):
            rel = info.filename[len("files/"):]
            grow += info.file_size if restorable(rel) and info.file_size != backup_space.size_of(settings.data_dir / rel) else 0
        elif info.filename.endswith(".db"):
            grow += 2 * info.file_size
    return grow


def write_zip(settings: Settings, data: dict[str, list[dict[str, Any]]], kind: str, schema: int, note: str = "", energy_history: bool = False, water_history: bool = False,
              backup_password: str | None = None, min_chars: int = sens.PASSWORD_MIN_CHARS, split: dict[str, Any] | None = None,
              with_files: bool = True, not_included: list[str] | None = None, start_here: bool = False, access_rules: dict[str, str] | None = None,
              sign_in: list[str] | None = None) -> Path:
    """BACKUP-HASH-ENC: the sensitive values (local password hashes, SENSITIVE_SETTINGS) never enter the data files. With a backup
    password they are sealed into `secure/sensitive.bin` (AES-256-GCM, scrypt key; header in the manifest); without one they are
    left out and the manifest says so (`sensitive.state = omitted`). BACKUP-SIZE-2820: `with_files=False` writes the tables alone and says so
    in the manifest (`without_files`): a way back on the installation whose files are still there. BACKUP-NOT-INCLUDED-2820: `not_included`, what is
    here and stays out of every archive (backup_left_out.topics), in the manifest and in words.
    `start_here`: what the older backups had more of is not missed any more (backup_measured.new_start)."""
    now = dt.datetime.now(dt.timezone.utc)
    created_at = now.replace(microsecond=0).isoformat().replace("+00:00", "Z")
    data, payload = sens.split(data)
    sealed: tuple[dict[str, Any], bytes] | None = None
    if backup_password is not None:
        sealed = sens.seal(payload, backup_password, {"format": FORMAT, "created_at": created_at, "schema_version": schema}, min_chars)
    stamp = now.strftime("%Y%m%d-%H%M%S")
    files = 0
    missing: list[str] = []
    # BACKUP-HONEST-2820: the measurements the last archive had
    was = backup_measured.before(settings, data)
    heavy = _file_bytes(settings, data, energy_history, water_history) if with_files else 0
    reserve = backup_space.RESERVE if with_files else backup_space.RESERVE_TABLES
    # BACKUP-SIZE-2820: the space is asked for before a byte is written, and again when the tables are in
    with _named(settings, kind, stamp, heavy, reserve) as out, _whole(out, read_back=True) as tmp, zipfile.ZipFile(tmp, "w", compression=zipfile.ZIP_DEFLATED) as z:
        for table, rows in data.items():
            z.writestr(f"data/{table}.json", json.dumps(rows, ensure_ascii=False))
        with _WRITING_LOCK:
            _room(out.parent, heavy, reserve, out)
        for ref in _file_refs(data) if with_files else ():
            rel = _rel(settings, ref)
            src = (settings.data_dir / rel) if rel else None
            if rel and src and src.is_file():
                z.write(src, f"files/{rel}", zipfile.ZIP_STORED if rel.startswith(JPEG_ROOTS) else None)  # a JPEG does not get smaller
                files += 1
            else:
                missing.append(ref)
        from . import energy_backup  # CR-023: daily totals always, the energy.db copy only when the setting asks for it

        energy = energy_backup.add_to_zip(settings, z, with_history=energy_history, split=(split or {}).get("energy", ()), was=was.days.get("energy", frozenset()),
                                           was_hours=was.hours)
        from . import water_backup  # CR-WATER78: daily totals whenever water.db exists, the file only when the setting asks for it

        water = water_backup.add_to_zip(settings, z, with_history=water_history, split=(split or {}).get("water", ()), was=was.days.get("water", frozenset()))
        starts = (created_at, *was.starts) if backup_measured.new_start((energy, water), start_here) else was.starts
        if sealed is not None:
            z.writestr(sens.MEMBER, sealed[1])
        if not_included is not None:
            z.writestr(backup_left_out.TEXT_MEMBER, backup_left_out.text(not_included, with_files))
        manifest = {
            "format": FORMAT,
            "app_version": __version__,
            "schema_version": schema,
            "created_at": created_at,
            "kind": kind,
            "note": note,
            "tables": {t: len(rows) for t, rows in data.items()},
            "files": files,
            "missing_files": missing[:50],
            "missing_files_count": len(missing),
            **({} if with_files else {"without_files": True}),
            **({} if not_included is None else {"not_included": not_included}),
            **({} if access_rules is None else {backup_access_rules.FIELD: access_rules}),
            **({} if sign_in is None else {backup_access_rules.NAMES: sign_in}),  # RESTORE-SIGNIN-NOTICE-2870
            **({"measured_from": backup_measured.carried(starts)} if starts else {}),
            "energy": energy,
            "water": water,
            "sensitive": sealed[0] if sealed is not None else sens.omitted_header(payload),
        }
        z.writestr("manifest.json", json.dumps(manifest, ensure_ascii=False, indent=1))
    return out


def read_manifest(path: Path) -> dict[str, Any]:
    with zipfile.ZipFile(path) as z:
        if "manifest.json" not in z.namelist():
            raise ValueError("not a SMPLWISE backup (manifest.json missing)")
        m = json.loads(read_member_capped(z, "manifest.json", MANIFEST_MAX_BYTES).decode("utf-8"))
    if not isinstance(m, dict) or m.get("format") != FORMAT:
        raise ValueError("unsupported backup format")
    return m


def _of(m: dict[str, Any], key: str, kind: type) -> Any:
    """A field of a manifest, None when it is not of its kind (True is no number), or a text that no answer can carry (`_sendable`)."""
    v = m.get(key)
    return v if type(v) is kind and (kind is not str or _sendable(v)) else None


def _sendable(text: str) -> bool:
    """JSON may hold half a pair of characters ("\\ud800"), which UTF-8 cannot write: one such text would fail the whole answer."""
    try:
        text.encode("utf-8")
    except UnicodeEncodeError:
        return False
    return True


def _date(value: Any) -> str | None:
    """The date of a manifest as Arx writes it (UTC, seconds, "Z"): the list is sorted by it and its age is counted from it. None for one that has no
    zone, cannot be read or is far ahead of the clock."""
    try:
        at = dt.datetime.fromisoformat(value.replace("Z", "+00:00")) if isinstance(value, str) and len(value) <= 40 else None
        if at is None or at.tzinfo is None or at.timestamp() > time.time() + AHEAD_MAX_S:
            return None
        return at.astimezone(dt.timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")
    except (ValueError, OSError, OverflowError):
        return None


def _check_manifest(m: Any) -> None:
    """The fields the list and a restore read are of their kind (ValueError names the first that is not). One that is missing is no fault: archives
    of earlier versions have fewer."""
    if not isinstance(m, dict) or type(m.get("format")) is not int or m["format"] != FORMAT:
        raise ValueError("unsupported backup format")
    for key, kind in (("kind", str), ("note", str), ("app_version", str), ("schema_version", int), ("tables", dict), ("files", int),
                      (backup_access_rules.FIELD, dict)):
        if m.get(key) is not None and _of(m, key, kind) is None:
            raise ValueError(f"the manifest is damaged ({key})")
    if not all(type(n) is int and _sendable(t) for t, n in (m.get("tables") or {}).items()):
        raise ValueError("the manifest is damaged (tables)")
    if m.get("created_at") is not None and _date(m["created_at"]) is None:
        raise ValueError("the manifest is damaged, or its date has no time zone or is ahead of this computer's clock (created_at)")


def check_directory(f: Any) -> None:
    """The contents list of an uploaded file is not longer than a backup's, read from the end record before `ZipFile` loads the list. The record
    is found by zipfile's own function, so both see the same list; it goes by the bytes of the list and not by the count, so the lines are
    counted there too."""
    try:
        end = zipfile._EndRecData(f)  # type: ignore[attr-defined]
    except (OSError, struct.error):
        end = None
    if not end:
        raise ValueError("not a zip file")
    size, start = end[zipfile._ECD_SIZE], end[zipfile._ECD_LOCATION] - end[zipfile._ECD_SIZE]  # type: ignore[attr-defined]
    if end[zipfile._ECD_SIGNATURE] == zipfile.stringEndArchive64:  # type: ignore[attr-defined]
        start -= zipfile.sizeEndCentDir64 + zipfile.sizeEndCentDir64Locator  # type: ignore[attr-defined]
    if start < 0:
        raise ValueError("not a zip file")
    lines = end[zipfile._ECD_ENTRIES_TOTAL]  # type: ignore[attr-defined]
    if size <= DIRECTORY_MAX_BYTES:
        f.seek(start)
        lines = max(lines, f.read(size).count(zipfile.stringCentralDir))  # type: ignore[attr-defined]
    f.seek(0)
    if size > DIRECTORY_MAX_BYTES or lines > MEMBERS_MAX:
        raise ValueError(f"the contents list of the archive is too long (at most {MEMBERS_MAX} files)")


def entry(path: Path) -> dict[str, Any]:
    st = path.stat()
    try:
        m = read_manifest(path)
    except Exception:  # noqa: BLE001 - one file that cannot be read is shown as such and never takes the list down
        m = {}
    kind = _of(m, "kind", str)
    if not kind or len(kind) > WORD_MAX:
        kind = "upload" if path.name.startswith("upload-") else "manual"
    tables = _of(m, "tables", dict) or {}
    return {
        "name": path.name,
        "bytes": st.st_size,
        "created_at": _date(m.get("created_at")) or dt.datetime.fromtimestamp(st.st_mtime, dt.timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z"),
        "kind": kind,
        "note": (_of(m, "note", str) or "")[:NOTE_MAX],
        "app_version": (_of(m, "app_version", str) or "")[:WORD_MAX] or None,
        "schema_version": _of(m, "schema_version", int),
        "tables": {t: n for t, n in tables.items() if type(n) is int and _sendable(t)},
        "files": _of(m, "files", int) or 0,
        "missing_files": _of(m, "missing_files_count", int) or len(_of(m, "missing_files", list) or []),  # before 2.83 the names alone, 50 at most
        "valid": bool(m),
        "without_files": m.get("without_files") is True,
        "missing_parts": [p for p in ("energy", "water") if (_of(m, p, dict) or {}).get("error") is True],
        "not_included": backup_left_out.said(m),
        "sensitive": _sensitive_summary(m),
    }


def not_included_now(conn: sqlite3.Connection) -> list[str]:
    """What a backup made now would leave out (backup_left_out)."""
    return backup_left_out.topics(conn, energy_history=_energy_backup.include_history(conn), water_history=_water_backup.include_history(conn))


def _sensitive_summary(m: dict[str, Any]) -> dict[str, Any] | None:
    """What the list shows about the encrypted section: `encrypted` (a password is needed to bring it back), `omitted` (written
    without a password: local account passwords are not in this archive), `legacy` (an archive from before BACKUP-HASH-ENC that
    may hold the hashes in the clear). Counts only - never a value."""
    if not m:
        return None
    h = m.get("sensitive")
    if h is None:
        return {"state": "legacy"}
    if not isinstance(h, dict) or h.get("state") not in ("encrypted", "omitted"):
        return {"state": "invalid"}
    c = h.get("counts") if isinstance(h.get("counts"), dict) else {}
    return {"state": h["state"], "counts": {k: int(c.get(k) or 0) for k in ("password_hashes", "settings") if isinstance(c.get(k, 0), int)}}


def list_backups(settings: Settings) -> list[dict[str, Any]]:
    items = [entry(p) for p in backups_dir(settings).glob("*.zip")]
    items.sort(key=lambda e: e["created_at"], reverse=True)
    return items


def complete(backups: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """The backups of the list (`list_backups`) that bring everything back. What asks "is there a backup, and how old is it" counts these alone: a
    copy of the tables that was made before an upgrade on a full disk (`without_files`) is the way back from that upgrade and nothing more."""
    return [b for b in backups if b.get("valid", True) and not b.get("without_files")]


def own(backups: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """The complete backups that were made here. A file somebody uploaded may be of another installation or of another year: it says nothing about
    whether this one is backed up. One that is dated ahead of the clock was written before the clock went back, and says nothing either."""
    now = time.time() + CLOCK_SLACK_S
    return [b for b in complete(backups) if not b["name"].startswith("upload-") and (_iso_epoch(b["created_at"]) or 0) <= now]


def latest(settings: Settings) -> Path | None:
    """The archive the monthly drill and the off-box copy take by themselves: the newest complete one made here, or an uploaded one when there is no other."""
    backups = list_backups(settings)
    e = next(iter(own(backups) or complete(backups)), None)
    return backups_dir(settings) / e["name"] if e else None


def prune(settings: Settings, held: Collection[str] = ()) -> list[str]:
    """Keep the newest N automatic backups per kind; manual and uploaded ones are never removed here. PRE-UPGRADE-COPY-2800: one that is
    dated ahead of the clock was written before the clock went back, so it is older than all the others: the copy just made stays.
    PRE-UPGRADE-COPY-KEEP-2810: the files named in `held` count among the N before all the others (`_way_back`).
    BACKUP-HONEST-2820: the copies of the tables alone are counted by themselves (N of them too), so they never push out one that has its files. And
    beyond every count stay the newest one with everything in it and the newest one with measurements of each kind, however many without them came
    after it: they are what the measurements are brought back from. So do the ones of `backup_measured.held` for a while."""
    removed: list[str] = []
    ahead = time.time() + CLOCK_SLACK_S
    before = {backups_dir(settings) / n for n in backup_measured.held(settings)}
    for kind, keep in KEEP.items():
        age = {p: ((m := p.stat().st_mtime) <= ahead, m) for p in backups_dir(settings).glob(f"{kind}-*.zip")}
        rows = sorted(age, key=lambda p: (p.name in held, *age[p]), reverse=True)
        if len(rows) <= keep:
            continue
        made = {p: entry(p) for p in rows}
        light = [p for p in rows if made[p]["without_files"]]
        full = [p for p in rows if not made[p]["without_files"]]
        newest = sorted(full, key=age.__getitem__, reverse=True)
        stay = {next((p for p in newest if made[p]["valid"] and not made[p]["missing_parts"]), None)}
        stay |= {next((p for p in newest if backup_measured.has_days(p, part)), None) for part in backup_measured.PARTS} | before
        for p in [p for p in full[keep:] if p not in stay] + light[keep:]:
            try:
                p.unlink()
                removed.append(p.name)
            except OSError:
                pass
    return removed


def create(settings: Settings, conn: sqlite3.Connection, kind: str = "manual", note: str = "", include_access: bool = True, include_audit: bool = False, include_events: bool = False,
           backup_password: str | None = None) -> dict[str, Any]:
    """The archive in one go, on `conn` (the restore's safety archive: written under the restore's own write lock)."""
    return write_prepared(settings, prepare(conn, kind, note, include_access, include_audit, include_events, backup_password))


def prepare(conn: sqlite3.Connection, kind: str = "manual", note: str = "", include_access: bool = True, include_audit: bool = False, include_events: bool = False,
            backup_password: str | None = None, start_here: bool = False) -> dict[str, Any]:
    """CORE-RELIABILITY-2540 (deep review CORE-05): everything an archive needs from the database, read on `conn` - one consistent
    snapshot. Writes nothing. `write_prepared` then writes the archive WITHOUT the database (the slow part: deflating the plan files,
    the energy / water copies), so a caller can give the write lock up in between."""
    from . import energy_backup, water_backup

    min_chars = sens.min_chars(conn)
    if backup_password is not None:
        sens.password_bytes(backup_password, min_chars)  # refuse a weak / oversized password before the snapshot is taken
    data = snapshot(conn, include_access, include_audit, include_events)
    energy_history, water_history = energy_backup.include_history(conn), water_backup.include_history(conn)
    return {"data": data, "kind": kind, "schema": schema_version(conn), "note": note,
            "access_rules": backup_access_rules.chosen(conn) if include_access else None,
            "sign_in": backup_access_rules.differs(conn) if include_access else None,
            "energy_history": energy_history, "water_history": water_history,
            "not_included": backup_left_out.topics(conn, data, energy_history=energy_history, water_history=water_history),
            "backup_password": backup_password, "min_chars": min_chars, "split": energy_backup.split_days(conn), "start_here": start_here}


def write_prepared(settings: Settings, prepared: dict[str, Any]) -> dict[str, Any]:
    """CORE-05: the archive of a `prepare` snapshot - no database connection is used here."""
    p = prepared
    out = write_zip(settings, p["data"], p["kind"], p["schema"], p["note"], energy_history=p["energy_history"], water_history=p["water_history"],
                    backup_password=p["backup_password"], min_chars=p["min_chars"], split=p["split"], not_included=p["not_included"],
                    start_here=p["start_here"], access_rules=p["access_rules"], sign_in=p["sign_in"])
    return entry(out)


def create_standalone(settings: Settings, db: Database, kind: str, note: str = "") -> dict[str, Any]:
    """The daily (and any background) backup. CORE-05: the snapshot is read in a WAL read transaction - the same consistent view,
    and it blocks no writer - and the archive is written after that transaction has ended. It used to run inside a write
    transaction: the single write lock was held for the whole compression, and past 10 s every waiting writer failed."""
    with db.connection(mode="read", label="backup.snapshot") as conn:
        prepared = prepare(conn, kind, note)
    return write_prepared(settings, prepared)


def _actor_rows(conn: sqlite3.Connection, user_id: str | None) -> dict[str, list[dict[str, Any]]]:
    """The acting administrator's own identity rows, kept across an access restore so nobody locks themselves out."""
    if not user_id:
        return {}
    out: dict[str, list[dict[str, Any]]] = {}
    existing = _tables(conn)
    if "users" in existing:
        out["users"] = [dict(r) for r in conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchall()]
    if "bindings" in existing:
        out["bindings"] = [dict(r) for r in conn.execute("SELECT * FROM bindings WHERE subject_kind = 'user' AND subject_id = ?", (user_id,)).fetchall()]
    if sens.HASH_TABLE in existing:  # BACKUP-HASH-ENC: a local administrator restoring access keeps their own password too
        out[sens.HASH_TABLE] = [{k: v for k, v in dict(r).items() if k not in NEVER_EXPORTED_COLUMNS.get(sens.HASH_TABLE, frozenset())}
                                for r in conn.execute(f"SELECT * FROM {sens.HASH_TABLE} WHERE user_id = ?", (user_id,)).fetchall()]
    if "group_members" in existing:
        col = next((c for c in _columns(conn, "group_members") if c in ("user_id", "member_id", "subject_id")), None)
        if col:
            out["group_members"] = [dict(r) for r in conn.execute(f"SELECT * FROM group_members WHERE {col} = ?", (user_id,)).fetchall()]
    return out


# ---- CORE-01 (DEEP-REVIEW-2520-BACKEND-CORE): the foreign keys of the rows a `replace` restore does not own

def _fk_edges(conn: sqlite3.Connection) -> list[tuple[str, str, str]]:
    """Every foreign key of the schema as (child table, parent table, ON DELETE action), read from SQLite itself."""
    out: list[tuple[str, str, str]] = []
    for t in sorted(_tables(conn)):
        if t.startswith("sqlite_"):
            continue
        for fk in conn.execute(f'PRAGMA foreign_key_list("{t}")').fetchall():
            out.append((t, fk[2], str(fk[6] or "NO ACTION").upper()))
    return out


def restore_dependents(conn: sqlite3.Connection, tables: list[str]) -> list[str]:
    """The tables OUTSIDE the restore's own list whose rows point - directly, or through another such table - at a table the
    restore empties (today `maint_files` -> `maint_tasks`, `doc_extractions` -> `maint_files`). Derived from the schema, never a
    hand-kept list: a new module's table that references a project table is covered the day its migration lands."""
    scope = set(tables)
    edges = _fk_edges(conn)
    out: list[str] = []
    reach = set(scope)
    changed = True
    while changed:
        changed = False
        for child, parent, _action in edges:
            if parent in reach and child not in scope and child not in out:
                out.append(child)
                reach.add(child)
                changed = True
    return out


def _set_aside(conn: sqlite3.Connection, kept: list[str], tables: list[str]) -> dict[str, list[dict[str, Any]]]:
    """METER-RESTORE-KEEP-2790: the current rows of the kept tables (KEEP_WHEN_ABSENT, not in the archive) that hang off a table a `replace` restore
    empties. Not emptying them is not enough: deleting the parents takes their rows along (ON DELETE CASCADE). They are put back once the
    archive's rows are in, and a row whose parent did not come back is settled like a dependent's (`_settle_dependents`)."""
    edges = [(child, parent) for child, parent, action in _fk_edges(conn) if action == "CASCADE" and child in kept]
    lost = set(tables) - set(kept)
    while more := {child for child, parent in edges if parent in lost} - lost:
        lost |= more
    return {t: [dict(r) for r in conn.execute(f"SELECT * FROM {t}").fetchall()] for t in kept if t in lost}


def _fk_violations(conn: sqlite3.Connection, tables: list[str]) -> set[tuple[Any, ...]]:
    out: set[tuple[Any, ...]] = set()
    for t in tables:
        out.update(tuple(r) for r in conn.execute(f'PRAGMA foreign_key_check("{t}")').fetchall())
    return out


def _settle_dependents(conn: sqlite3.Connection, check: list[str], dependents: set[str], baseline: set[tuple[Any, ...]]) -> dict[str, int]:
    """After a `replace` restore wrote its rows (foreign keys deferred): a row of a table the restore does not own whose parent
    did not come back is removed (a certificate file of a task the archive does not have - like the door history whose block is
    gone); a dependent of such a row follows in the next round. A restored row of the archive itself that points at a missing
    parent refuses the restore (ValueError, rolled back by the caller) - exactly what the immediate check did before. Violations
    the database already had before the restore are not this restore's and are left alone. Returns {table: rows removed}."""
    dropped: dict[str, int] = {}
    for _ in range(len(dependents) + 2):
        new = _fk_violations(conn, check) - baseline
        if not new:
            return dropped
        own = sorted({(v[0], v[2]) for v in new if v[0] not in dependents})
        if own:
            raise ValueError(f"the archive's {own[0][0]} rows point at {own[0][1]} rows it does not have")
        for table, rowid, _parent, _fkid in sorted(new, key=lambda v: (v[0], v[1] if v[1] is not None else -1)):
            if rowid is None:
                raise ValueError(f"rows of {table} would point at restored rows that are gone")
            n = conn.execute(f'DELETE FROM "{table}" WHERE rowid = ?', (rowid,)).rowcount
            if n:
                dropped[table] = dropped.get(table, 0) + n
    raise ValueError("the restore could not settle the rows that point at the restored tables")


def _insert_rows(conn: sqlite3.Connection, table: str, rows: list[dict[str, Any]], replace: bool) -> int:
    """Write the archive's rows of one table; returns how many rows were written (what the restore answer reports)."""
    cols_now = set(_columns(conn, table)) - NEVER_EXPORTED_COLUMNS.get(table, frozenset())
    n = 0
    verb = "INSERT OR REPLACE" if replace else "INSERT OR IGNORE"
    for row in rows:
        if table == "settings" and _kept_setting(row.get("key")):
            continue
        keys = [k for k in row.keys() if k in cols_now]
        if not keys:
            continue
        cur = conn.execute(f"{verb} INTO {table}({', '.join(keys)}) VALUES ({', '.join('?' * len(keys))})", [row[k] for k in keys])
        n += max(cur.rowcount, 0)  # rows written: a merge's INSERT OR IGNORE of a row that exists writes nothing
    return n


def _rooms_to_the_sub_areas_here(conn: sqlite3.Connection, data: dict[str, list[dict[str, Any]]]) -> None:
    """FLOOR-SUBAREAS-2850, a merge: a sub-area of the archive whose floor has one of that name already is not written (the name is unique on
    a floor), so its rooms go to the one that is here. A room that is in a sub-area here stays in it (INSERT OR IGNORE).
    SCHEDULE-AREA-TARGET-2850: so does a schedule on a sub-area that is not here any more, when the merge writes it. One that is here already keeps
    its places: a second row would make it wider."""
    here = {(r[0], r[1]): r[2] for r in conn.execute("SELECT ha_floor_id, name, id FROM floor_sub_areas").fetchall()}
    moved = {str(r.get("id")): here[key] for r in data.get("floor_sub_areas", []) if (key := (str(r.get("ha_floor_id")), str(r.get("name")))) in here}
    for r in data.get("area_sub_areas", []):
        r["sub_area_id"] = moved.get(str(r.get("sub_area_id")), r.get("sub_area_id"))
    known, held = set(here.values()), {r[0] for r in conn.execute("SELECT id FROM schedule_targets").fetchall()}
    for r in data.get("schedule_target_places", []):
        if r.get("kind") == "sub_area" and r.get("place_id") not in known and r.get("target_id") not in held:
            r["place_id"] = moved.get(str(r.get("place_id")), r.get("place_id"))


# CR-PATH-CONFINE-2438 (code review 2026-11-13, 05:P3-06): the restored ids that name a folder besides the floors' (`skins/<floor
# id>/`): `cases/<case id>/`, `plans/<asset id>/`, `thumbs/frames/<camera id>/`. {table: the column other tables point at it with}.
FOLDER_ID_TABLES = {"cases": "case_id", "plan_assets": "asset_id", "cameras": "camera_id"}

# Never restored from an archive (CR-006 2a): the skins' control images and render records are rebuilt / kept locally;
# 2c's export of skins will add them here and must pass _unsafe_rows' path rule.
NEVER_RESTORED = ("plan_skin_controls", "plan_skin_renders")


def _unsafe_rows(settings: Settings, data: dict[str, list[dict[str, Any]]]) -> dict[str, int]:
    """Re-review 2a: drop, in place, archive rows that could steer a file path - a floor whose id is not a plain id
    (db.ID_RE; the id names `skins/<floor id>/`), every row of another table pointing at such a floor, and a
    `plan_skin*` row whose `path` does not confine to the skins root. Skipped, counted and logged (count only); the
    rest of the restore goes on. A `case_items.file_path` or `sites` / `buildings` `image_path` of a shape the product never
    writes (services/safe_paths) is set to NULL instead and counted as `"<table>.<column>"`. Returns {table: rows skipped}."""
    from ..db import ID_RE
    from ..rbac import LOCAL_ID_PREFIX
    from .skins import store as skins_store

    skipped: dict[str, int] = {}
    def plain(v: Any) -> bool:
        return isinstance(v, str) and ID_RE.fullmatch(v) is not None

    bad_floors = {str(r.get("id")) for r in data.get("floors", []) if isinstance(r, dict) and not plain(r.get("id")) and r.get("id") is not None}
    # CR-PATH-CONFINE-2438 (05:P3-06): the floors' rule for every id that names a folder - such a row is skipped, and so is every
    # row pointing at one
    bad_refs = {ref: {str(r.get("id")) for r in data.get(t, []) if isinstance(r, dict) and r.get("id") is not None and not plain(r.get("id"))}
                for t, ref in FOLDER_ID_TABLES.items()}
    for table, rows in data.items():
        keep: list[dict[str, Any]] = []
        for r in rows:
            fid = r.get("floor_id") if isinstance(r, dict) else None
            unsafe = not isinstance(r, dict) or (table == "floors" and not plain(r.get("id"))) or (fid is not None and (not isinstance(fid, str) or fid in bad_floors))
            if not unsafe and ((table in FOLDER_ID_TABLES and not plain(r.get("id")))
                               or any(isinstance(r.get(ref), str) and r[ref] in bad for ref, bad in bad_refs.items())):
                unsafe = True
            if not unsafe and ((table == "users" and r.get("source") == "local" and not str(r.get("id")).startswith(LOCAL_ID_PREFIX))
                               or (table == sens.HASH_TABLE and not str(r.get("user_id")).startswith(LOCAL_ID_PREFIX))):
                unsafe = True  # ARX-SYSTEM-ADMIN-2860: only an Arx-only user signs in with a password of Arx
            if not unsafe and table in FILE_COLUMNS:  # review F1: a file column outside the restorable set could steer a later read
                for c in FILE_COLUMNS[table]:
                    v = r.get(c)
                    if v is not None and (not isinstance(v, str) or not restorable(_rel(settings, v))):
                        unsafe = True
                    elif v is not None and safe_paths.column_file(settings.data_dir, table, c, r) is None:
                        unsafe = True  # CR-PATH-CONFINE-2438 (05:P2-13): only the column's own folder (safe_paths.COLUMN_ROOTS)
            if not unsafe and table.startswith("plan_skin") and r.get("path") is not None:
                try:
                    skins_store.confine_stored(settings, r["path"])
                except skins_store.SkinStoreError:
                    unsafe = True
            if unsafe:
                skipped[table] = skipped.get(table, 0) + 1
            else:
                for (t, c) in safe_paths.RESTORE_SHAPES:  # BACKEND-SAFETY-2435 (P1-06): a stored path the product could not have written
                    if t == table and not safe_paths.restore_path_ok(settings.data_dir, t, c, r.get(c)):
                        r[c] = None  # neutralised: the row (a site, a building, a case item) is kept, only its file reference dropped
                        skipped[f"{t}.{c}"] = skipped.get(f"{t}.{c}", 0) + 1
                keep.append(r)
        rows[:] = keep
    return skipped


def _open_sensitive(manifest: dict[str, Any], z: zipfile.ZipFile, names: set[str], backup_password: str | None,
                    skip_sensitive: bool) -> tuple[str, dict[str, Any] | None, str | None]:
    """BACKUP-HASH-ENC: (state, decrypted payload or None, why it was skipped or None). Runs before anything is written.
    An inconsistent archive (a section without its header, a malformed header, key-derivation settings out of range) is refused
    whatever the operator chose. An encrypted section that cannot be opened (no / wrong password, changed or truncated archive)
    is refused unless the operator explicitly chose to restore without it (`skip_sensitive`)."""
    state = sens.state_of(manifest, names)
    if state != "encrypted":
        return state, None, None
    sens.check_header(manifest["sensitive"])  # never a silent downgrade: a malformed header is refused even with skip
    if skip_sensitive and not backup_password:
        return state, None, "operator_skipped"
    try:
        payload = sens.unseal(manifest["sensitive"], sens.read_member(z), backup_password, sens.binding_of(manifest))
    except sens.SensitiveError as exc:
        if skip_sensitive and exc.code != "backup_password_too_long":
            return state, None, exc.code
        raise
    return state, payload, None


def _current_hashes(conn: sqlite3.Connection) -> dict[str, dict[str, Any]]:
    if sens.HASH_TABLE not in _tables(conn):
        return {}
    cols = [c for c in (sens.HASH_COLUMN, *sens.HASH_COMPANIONS) if c in _columns(conn, sens.HASH_TABLE)]
    sql = f"SELECT user_id, {', '.join(cols)} FROM {sens.HASH_TABLE} WHERE {sens.HASH_COLUMN} IS NOT NULL"
    return {r["user_id"]: {c: r[c] for c in cols} for r in conn.execute(sql).fetchall()}


def _fill_missing_hashes(data: dict[str, list[dict[str, Any]]], current: dict[str, dict[str, Any]], restored: int, legacy: bool) -> dict[str, Any]:
    """A credential row of the archive that comes without its hash (section omitted or skipped) takes the CURRENT hash of the same
    user id on this installation when there is one (whoever can sign in here today still can - including the acting administrator,
    and a rollback on the same host loses nothing); otherwise its hash is NULL: that account needs an administrator's link
    (the reset). Returns the restore answer's `passwords` block (user ids, never a hash)."""
    kept, need = 0, []
    for r in data.get(sens.HASH_TABLE) or []:
        if not isinstance(r, dict) or r.get(sens.HASH_COLUMN):
            continue
        uid = r.get("user_id")
        cur = current.get(uid) if isinstance(uid, str) else None
        if cur:
            r.update(cur)
            kept += 1
        else:
            r.update({sens.HASH_COLUMN: None, "set_at": None, "set_by": None})
            if isinstance(uid, str):
                need.append(uid)
    return {"restored": restored, "kept_current": kept, "need_reset": need[:500], "need_reset_count": len(need), "legacy_plaintext": legacy}


def payments_a_restore_deletes(conn: sqlite3.Connection, path: Path) -> dict[str, Any]:
    """BILL-RESTORE-COUNT-2830: what a `replace` restore of this archive would say in `payments_lost`. Reads only; a `merge` deletes none."""
    from . import bill_payments

    now = bill_payments.money(conn)
    said: dict[str, list[dict[str, Any]]] = {}
    if now:
        with zipfile.ZipFile(path) as z:
            names = set(z.namelist())
            for t in ("bill_payments", *bill_payments.BILL_TABLES.values()):
                if f"data/{t}.json" in names:
                    said[t] = json.loads(read_member_capped(z, f"data/{t}.json", TABLE_MEMBER_MAX_BYTES).decode("utf-8"))
    return bill_payments.lost(now, bill_payments.stays(now, said))


def restore(settings: Settings, conn: sqlite3.Connection, path: Path, mode: str = "replace", scope: str = "project", actor_user_id: str | None = None,
            backup_password: str | None = None, skip_sensitive: bool = False, process_hooks: bool = True, safety: str | None = None, elsewhere: bool = False) -> dict[str, Any]:
    """`_restore`, with everything it changes outside the caller's transaction tied to that transaction (RESTORE-SAFE-2820, restore_files.py).
    After `restore_files.RestoreFailed` the files are back and the caller rolls its rows back. `safety`: the name of the safety archive, for the words. `elsewhere`: the
    caller knows that another installation made the archive."""
    if mode not in ("replace", "merge"):
        raise ValueError("mode must be replace | merge")
    if scope not in ("project", "project+access"):
        raise ValueError("scope must be project | project+access")
    with restore_files.swap(settings, conn, path.name, mode, safety) as files:
        out = _restore(settings, conn, path, files, mode, scope, actor_user_id, backup_password, skip_sensitive, process_hooks,
                       elsewhere or path.name.startswith("upload-"))
        files.done(conn)
        return out


def _restore(settings: Settings, conn: sqlite3.Connection, path: Path, swap: restore_files.Swap, mode: str, scope: str, actor_user_id: str | None,
             backup_password: str | None, skip_sensitive: bool, process_hooks: bool, elsewhere: bool) -> dict[str, Any]:
    """Load a backup into the current database inside the caller's transaction. `process_hooks=False` (DATASTORE-295, the
    restore drill into a scratch directory): the process-wide capture-lease revocation and stream reset are NOT triggered - the
    live installation's database was not touched, so its live leases stay valid. `replace` empties every table of
    the scope first, also one the archive does not have (a backup older than the table): the restored project equals
    the backup, and no row is left pointing at a parent row being replaced (R-T7-1) - except KEEP_WHEN_ABSENT (CR-019's
    switch protection): an archive without them keeps the current rows (`kept_current` in the answer). Identity rows of
    the acting user are kept. `merge` only adds missing rows. Files change before the commit, through `swap`.
    BACKUP-HASH-ENC: an encrypted sensitive section needs `backup_password` (sens.SensitiveError otherwise, raised before anything
    is written) unless `skip_sensitive` - then the section is not restored (`_fill_missing_hashes`; the current values of
    SENSITIVE_SETTINGS are kept)."""
    manifest = read_manifest(path)
    current_schema = schema_version(conn)
    if int(manifest.get("schema_version") or 0) > current_schema:
        raise ValueError(f"backup schema {manifest.get('schema_version')} is newer than this installation ({current_schema}); update the add-on first")
    existing = _tables(conn)
    incidents_were_on = _incidents_on(conn)  # ALARM-STATS-2670 review L4: before the settings move
    billing_was = _billing_settings(conn)  # PAY-DETAILS-CONFIRM-2800: where the customers pay, before the settings move
    # EXPORT_ONLY_TABLES (the recording evidence, N1): in the archive, never read from it, never emptied - the live rows stay
    tables = [t for t in PROJECT_TABLES + (ACCESS_TABLES if scope == "project+access" else [])
              if t in existing and t not in NEVER_EXPORTED_TABLES and t not in EXPORT_ONLY_TABLES]
    data: dict[str, list[dict[str, Any]]] = {}
    with zipfile.ZipFile(path) as z:
        names = set(z.namelist())
        check_member_sizes(z)  # LOWS-BACKEND-2550 (CORE-09): before any row is deleted
        backup_space.require(settings.data_dir, _restore_bytes(settings, z))  # BACKUP-SIZE-2820
        for t in tables:
            member = f"data/{t}.json"
            if member in names:
                data[t] = json.loads(read_member_capped(z, member, TABLE_MEMBER_MAX_BYTES).decode("utf-8"))
        from . import local_privacy

        purged = local_privacy.purged(conn)  # RESTORE-KEEPS-REMOVED-2810: whose personal data was deleted; nobody needs a password for them
        if sens.HASH_TABLE in data:
            data[sens.HASH_TABLE] = [r for r in data[sens.HASH_TABLE] if not (isinstance(r, dict) and r.get("user_id") in purged)]
        # BACKUP-HASH-ENC: decided before any row is deleted
        sens_state, payload, sens_skipped = _open_sensitive(manifest, z, names, backup_password, skip_sensitive)
        plaintext_ignored = sens.strip_plaintext(data) if sens_state != "legacy" else 0
        if plaintext_ignored:
            log.warning("restore ignored %s plaintext sensitive value(s) in an archive with an encrypted-section header", plaintext_ignored)
        legacy_hashes = sum(1 for r in data.get(sens.HASH_TABLE) or [] if isinstance(r, dict) and r.get(sens.HASH_COLUMN)) if sens_state == "legacy" else 0
        if legacy_hashes:
            log.warning("restore of an archive from before encrypted backups: %s local password hash(es) were stored in the clear", legacy_hashes)
        restored_hashes = sens.merge_into(data, payload) if payload else legacy_hashes
        passwords = _fill_missing_hashes(data, _current_hashes(conn), restored_hashes, legacy_hashes > 0) if sens.HASH_TABLE in data else None
        # a sensitive setting the archive does not bring (omitted / skipped section) keeps its current value
        brought = {r.get("key") for r in data.get("settings") or [] if isinstance(r, dict)}
        keep_sensitive = sorted(sens.SENSITIVE_SETTINGS - brought)
        keep = _actor_rows(conn, actor_user_id) if scope == "project+access" else {}
        from . import arx_admins

        arx_admins_now = arx_admins.today(conn) if scope == "project+access" else arx_admins.NOBODY  # ARX-SYSTEM-ADMIN-2860: before the roles are replaced
        arx_admins.keep_people(keep, arx_admins_now)
        update_switch = _update_switch(conn, data)
        set_here = {r[0] for r in conn.execute("SELECT key FROM settings").fetchall()} & SETTINGS_KEEP_WHEN_SET
        if "settings" in data:
            data["settings"] = [r for r in data["settings"] if not (isinstance(r, dict) and r.get("key") in set_here)]
        settings_invalid = _drop_invalid_settings(data)  # CORE-04: before anything is deleted
        _tenants_backup.rekey_cards(settings.data_dir, data)  # TENANTS-CORE-2690: the residents' number hashes under THIS box's key
        kept_current = [t for t in tables if t in KEEP_WHEN_ABSENT and t not in data]
        aside = _set_aside(conn, kept_current, tables) if mode == "replace" else {}
        _energy_backup.keep_what_is_not_said(conn, data, aside, merge=mode == "merge")
        door_history = _keep_door_history(conn) if mode == "replace" and "door_automations" in tables else None
        passkeys_now = _keep_passkeys(conn) if "users" in tables else None  # MFA-SECFIX-2500 SR-6
        from . import bill_payments, customer_left_over, customer_restore, notify_mail_restore

        # RESTORE-KEEPS-REMOVED-2810: whose the addresses of the outgoing mail are and were, before the rows are replaced
        mail_today = notify_mail_restore.remember(conn, data["users"] if "users" in data else _users_of(z, names), purged) if "notify_settings" in tables else None
        from .tenants import gate_bills_store

        asked_now = customer_left_over.remember(conn)  # CUSTOMER-ERASE-NUMBER-2800
        paid_now = bill_payments.money(conn) if "bill_payments" in tables else {}  # BILL-RESTORE-COUNT-2830
        customers_now = customer_restore.remember(conn, kept_current)  # CUSTOMER-CARD-2780: their details, before the billing customers are replaced
        people_now = customer_restore.today(conn) if mode == "replace" and "customer_contacts" in tables else None  # RESIDENT-BILLS-2790
        numbers_now = gate_bills_store.new_numbers(conn) if "tenant_cards" in tables else {}  # RESIDENT-BILLS-PHONE-OK-2800
        customers_left_out = customer_restore.leave_out(conn, data) if mode == "merge" else {}
        if mode == "merge" and (erased := _tenants_backup.leave_out_erased(conn, data)):
            customers_left_out["residents"] = erased
        shifts_damaged, shifts_left_out = _shift_backup.take_in(conn, data, merge=mode == "merge")  # SHIFT-ROSTER-2820
        fk_check: list[str] = []
        fk_dependents: set[str] = set()
        fk_baseline: set[tuple[Any, ...]] = set()
        if mode == "replace":
            # CORE-01: rows outside the archive's tables may point at a table emptied here (maint_files -> maint_tasks has no ON DELETE
            # rule, so the DELETE was refused and the whole restore answered 500). The foreign keys are checked at the end of the
            # restore instead of on every statement, and the rows that still point nowhere are settled (_settle_dependents).
            fk_dependents = set(restore_dependents(conn, tables))
            fk_check = [*tables, *sorted(fk_dependents)]
            fk_dependents |= set(aside)
            fk_baseline = _fk_violations(conn, fk_check)
            conn.execute("PRAGMA defer_foreign_keys = ON")  # this transaction only: SQLite switches it off at COMMIT / ROLLBACK
            for t in reversed(tables):  # children before parents; a table missing from the archive is emptied too
                if t in kept_current:
                    continue  # CR-019: never emptied by an archive that does not have it
                if t in KEPT_AS_THEY_ARE:
                    continue
                if t in _tenants_backup.APPEND_ONLY:
                    continue  # TENANTS-CORE-2690: the residents' activity log is merged, never emptied (its triggers refuse DELETE)
                if t == "settings":
                    # one rule for what stays (_kept_setting: the keep list, its prefixes and the fail-closed policy families) plus the
                    # sensitive settings the archive does not bring
                    sensitive_kept = set(keep_sensitive) | set(settings_invalid) | set_here  # CORE-04: an invalid archive value keeps the current one
                    sensitive_kept |= {"energy.viewer_names"} - brought  # OPERATOR-CUSTOMER-NAMES-2820: an archive that does not say it keeps today's choice
                    with_customers = customer_restore.KEPT_SETTINGS if customers_now is not None else ()  # CUSTOMERS-2790
                    with_teams = _shift_backup.KEPT_SETTINGS if "shift_teams" in kept_current else ()  # SHIFT-ROSTER-2820
                    gone = [r[0] for r in conn.execute("SELECT key FROM settings").fetchall()
                            if not _kept_setting(r[0]) and r[0] not in sensitive_kept and not r[0].startswith(with_customers) and r[0] not in with_teams]
                    for i in range(0, len(gone), 400):
                        part = gone[i:i + 400]
                        conn.execute(f"DELETE FROM settings WHERE key IN ({', '.join('?' * len(part))})", part)
                else:
                    conn.execute(f"DELETE FROM {t}")
        skipped = _unsafe_rows(settings, data)
        skipped.update({t: skipped.get(t, 0) + n for t, n in shifts_damaged.items()})
        if settings_invalid:  # counted with the unsafe rows (the drill's row count subtracts them) and named in the answer
            skipped["settings"] = skipped.get("settings", 0) + len(settings_invalid)
            log.warning("restore skipped %s setting(s) whose archive value a settings write would refuse", len(settings_invalid))
        door_blocks_dropped, door_blocks_sanitised = _sanitise_door_blocks(data)
        if mode == "merge":
            _rooms_to_the_sub_areas_here(conn, data)
        counts: dict[str, int] = {}
        kept_pictures = _pictures_here(settings, conn, data) if mode == "merge" else set()
        from .tenants import unit_types

        untyped = unit_types.without_types(conn, data.get("tenant_units") or [])
        for t in tables:
            if t in data:
                counts[t] = _insert_rows(conn, t, data[t], replace=(mode == "replace" and t not in _tenants_backup.APPEND_ONLY and t not in KEPT_AS_THEY_ARE))
            elif t in aside:
                _insert_rows(conn, t, aside[t], replace=False)
        if "place_names" in tables:
            from . import place_names

            place_names.settle(conn)  # RENAME-PLACES-2860: the lists of the platform stay as they are here, under the names of the archive
        door_blocks_disarmed = door_blocks_sanitised + (_disarm_restored_blocks(conn) if "door_automations" in tables else 0)
        if door_history is not None:
            _put_back_door_history(conn, *door_history)
        if "notify_settings" in tables:  # CR-018: an archive without the table must not leave the notification settings without their one row
            from .notify_settings import ensure_row

            ensure_row(conn)
        for t, rows in keep.items():
            if rows:
                _insert_rows(conn, t, rows, replace=False)
        if passkeys_now is not None:
            _put_back_passkeys(conn, passkeys_now)
            kept_current.append("auth_webauthn_credentials")  # the restore answer says the passkeys stayed as they are now
        roles_pruned = _prune_role_permissions(conn) if "custom_roles" in data else []
        dependents_dropped = _settle_dependents(conn, fk_check, fk_dependents, fk_baseline) if mode == "replace" else {}
        if dependents_dropped:
            log.warning("restore removed %s row(s) that pointed at rows the archive does not have", sum(dependents_dropped.values()))
        backgrounds_rejected: list[dict[str, str]] = []  # SEC246 I2
        files = 0
        files_skipped = 0
        # review F1: only the files the archive's own (kept) rows reference, each inside the restorable set
        wanted = {rel for rel in (_rel(settings, ref) for ref in _file_refs(data)) if rel is not None and restorable(rel)} - kept_pictures
        rels: list[str] = []
        for member in sorted(names):
            if not member.startswith("files/") or member.endswith("/"):
                continue
            rel = member[len("files/"):]
            if rel not in wanted or not restorable(rel):
                files_skipped += 1
            elif safe_paths.inside(settings.data_dir, settings.data_dir / rel) is not None:  # re-review 2a: never outside the data dir, whatever the name
                rels.append(rel)
        differing = swap.differing(z, rels)
        rejected: list[Path] = []
        for rel in rels:
            if rel not in differing:
                files += 1
                continue
            member = f"files/{rel}"
            if rel.startswith(BACKGROUND_ROOT):
                # SEC246 I2: an archive is unsigned - a background picture gets the upload's content guarantee again (pixel budget,
                # re-encoded as a fresh JPEG); one that fails it is not written and the slot's old file is removed
                from ..errors import ApiError
                from ..routers import ui_background

                with z.open(member) as src:
                    raw = src.read(ui_background.IMAGE_MAX_BYTES + 1)
                try:
                    clean = ui_background.reencode(raw)
                except ApiError as exc:
                    rejected.append(settings.data_dir / rel)
                    backgrounds_rejected.append({"file": rel, "code": exc.code})
                    files_skipped += 1
                    continue
                swap.stage(rel, io.BytesIO(clean))
                files += 1
                continue
            with z.open(member) as src:
                if rel.startswith(JPEG_ROOTS):
                    head = src.read(3)
                    if head != b"\xff\xd8\xff":
                        files_skipped += 1
                        continue
                    src.seek(0)
                swap.stage(rel, src)
            files += 1
        swap.apply(conn)
        for old in rejected:
            swap.remove(old)
        swap.keep_stores(names if {"energy_meters", "water_meters"} & set(tables) else set())
        energy: dict[str, Any] = {}
        if "energy_meters" in tables:  # CR-023: the allow-listed energy.db part, only for meters the restored project has
            from . import energy_backup

            allowed = {r[0] for r in conn.execute("SELECT id FROM energy_meters").fetchall()}
            energy = energy_backup.restore_from_zip(settings, z, names, allowed_meters=allowed, replace=(mode == "replace"))
        water: dict[str, Any] = {}
        if "water_meters" in tables:  # CR-WATER78: the allow-listed water.db part, only for meters the restored project has
            from . import water_backup

            allowed_w = {r[0] for r in conn.execute("SELECT id FROM water_meters").fetchall()}
            water = water_backup.restore_from_zip(settings, z, names, allowed_meters=allowed_w, replace=(mode == "replace"))
    local_privacy.purge_again(conn, purged)
    rules_back: list[str] = []
    sign_in: list[str] | None = []
    held_admins = 0
    if scope == "project+access":
        # ARX-SYSTEM-ADMIN-2860: also in a drill. Who is a system administrator is decided here, never by an archive
        held_admins = arx_admins.after_restore(conn, arx_admins_now, _RestoreActor(actor_user_id) if actor_user_id else None)
        # BACKUP-KEEPS-RULES-2850: before the reach of anybody is asked; never in a drill, which compares the policy before and after
        if process_hooks and mode == "replace" and (rules_back := backup_access_rules.put_back(conn, manifest)):
            log.info("restore brought %s choice(s) about access that were never made here", len(rules_back))
            if UPDATE_SWITCH_KEY in rules_back:  # UPDATE-SWITCH-RESTORE-2850: only "off" comes back
                update_switch = {"kept": False, "archive": False, "differed": False}
        if process_hooks and mode == "replace":
            sign_in = backup_access_rules.to_choose(conn, manifest, elsewhere=elsewhere)  # RESTORE-SIGNIN-NOTICE-2870: said, never changed
        if process_hooks:
            from . import support_windows

            support_windows.after_restore(conn)  # SUPPORT-WINDOW-2670: no window outlives a replacement of the users and their roles
            bump_permission_revision(conn)
        else:  # the drill's scratch database: the same revision move, without the process-wide lease / grant hooks
            from ..db import permission_revision

            set_setting(conn, "permission_revision", str(permission_revision(conn) + 1))
        if process_hooks:
            arx_admins.keep_one(conn, arx_admins_now)
    # CR-WISKEY-LEASE-REVOCATION-EVENT 2.3: a restored database gets a fresh revocation stream (never the archive's counter - the
    # lease tables are not backup tables) and no capture lease survives a restore
    from . import capture_lease, lease_events

    if process_hooks:
        capture_lease.on_authority_change("restore", all=True)
        lease_events.WORKER.request_reset("restore")
        # CR-WISKEY-HMAC-ROTATION-295 section 9: the key tables are not in any archive (the live keys stay); a rotation in flight is
        # resolved by the engine's next round as a restore (rolled back before its switch)
        from . import bridge_rotation

        bridge_rotation.on_restore()
    if "bill_payments" in tables and (mode == "merge" or "bill_payments" in kept_current):  # otherwise the bills and their payments are of one moment
        if (gone := bill_payments.after_restore(conn)) and process_hooks:  # a drill works on a copy
            log.warning("restore dropped %s payment(s) of bills that the restored project does not have", gone)
    if mode == "merge" and (left := bill_payments.not_added(conn, data.get("bill_payments"), paid_now)):
        customers_left_out["payments"] = left
    customer_left_over.put_back(conn, asked_now)  # before whoever was erased is erased again: what the office decided holds
    # TENANTS-PRIVACY-2690: no phone pairing outlives a restore (every phone pairs again, T19); whoever was erased after the archive
    # was made is erased again (the log is merged, never replaced); the counts go into the answer
    tenants = _tenants_backup.after_restore(conn, settings.data_dir, people_now, numbers_now)
    if ended := tenants.pop("bill_marks_ended", 0):
        customers_left_out["marks"] = ended  # who does not receive bills any more is told with what did not come back
    for more in (customer_restore.settle(conn, customers_now), customer_restore.forget_again(conn, data) if mode == "merge" else {}):
        customers_left_out = {k: customers_left_out.get(k, 0) + more.get(k, 0) for k in {**customers_left_out, **more}}
    unit_types.after_restore(conn, untyped)  # CUSTOMER-REVIEW-2790: "unit 5" of a commercial building stays "unit 5"
    shifts = _shift_backup.after_restore(conn, shifts_left_out, _RestoreActor(actor_user_id) if actor_user_id else None, tell=process_hooks)  # SHIFT-ROSTER-2820
    lease_settings = _lease_settings_report(conn, data)
    _akuvox_writes_off(conn, actor_user_id, process_hooks)  # never in the answer: the wire model is closed
    _incidents_switch_audit(conn, incidents_were_on, actor_user_id)
    mail_recipients = notify_mail_restore.settle(conn, mail_today, tell=process_hooks) if mail_today is not None else {"left": 0, "waiting": 0}
    if process_hooks:
        _pay_details_restored(conn, billing_was, actor_user_id)
        if held_admins:
            from . import notify_sources

            notify_sources.arx_admin_held(conn, held_admins)
    # CR-006 2a review: a replaced project may no longer have a floor whose skin control images are stored
    from .skins import store as skins_store

    swept = skins_store.sweep_orphans(settings, conn, swap.remove) if "plan_skin_controls" in existing else 0
    from . import plan_bakes

    bakes_swept = plan_bakes.sweep_orphans(settings, conn, swap.remove)  # CR-029 S3: bakes of floors the restored project no longer has
    if process_hooks and scope == "project+access":
        from . import upgrade_origin

        upgrade_origin.restored(conn, int(manifest.get("schema_version") or 0), dev_mode=bool(settings.dev_user))  # UPGRADE-NOTICE-2850: the people came with it
    if skipped:
        log.warning("restore skipped %s row(s) with an unsafe id or path", sum(skipped.values()))
    if files_skipped:
        log.warning("restore skipped %s archive file(s) outside the restorable set", files_skipped)
    return {"mode": mode, "scope": scope, "tables": counts, "files": files, "files_skipped": files_skipped, "skin_controls_swept": swept, "bakes_swept": bakes_swept, "skipped_unsafe": skipped,
            "kept_current": kept_current, "not_included": backup_left_out.said(manifest), "roles_pruned": roles_pruned, "door_automations": {"disarmed": door_blocks_disarmed, "dropped": door_blocks_dropped}, "energy": energy, "water": water, "app_version": _of(manifest, "app_version", str), "created_at": _of(manifest, "created_at", str),
            "access_rules_taken": sorted(rules_back),  # REVIEW-FIXES-2850: the names, for the record of the restore; the routes take them out of the answer
            "sign_in_to_choose": sign_in,
            "update_apply_enabled": update_switch, "backgrounds_rejected": backgrounds_rejected, "capture_lease_settings": lease_settings,
            "settings_invalid": settings_invalid[:100], "dependents_dropped": dependents_dropped,
            "sensitive": {"state": sens_state, "restored": payload is not None or legacy_hashes > 0, "skipped": sens_skipped,
                          "plaintext_ignored": plaintext_ignored, "settings_kept_current": keep_sensitive},
            "passwords": passwords, "tenants": tenants, "customers_left_out": customers_left_out, "mail_recipients": mail_recipients, "shifts": shifts,
            "held_admins": held_admins,  # ARX-SYSTEM-ADMIN-2860: how many wait for a decision about the system administrator role
            "payments_lost": bill_payments.lost(paid_now, bill_payments.money(conn) if paid_now else {})}


def _akuvox_writes_off(conn: sqlite3.Connection, actor_user_id: str | None, process_hooks: bool) -> str:
    """AKUVOX-READONLY-2610 review round 2 (H3, the lead's decision): a restore NEVER turns writes to Akuvox stations on. The switch is not
    in any archive (SETTINGS_KEEP); after every restore it is written `off` in the restore's own transaction, the change audited (allowed,
    `{from, to: "off", via: "restore"}`) when it was on, and this process stops trusting its cached value at once
    (akuvox_readonly.switch_changing). Returns the value now stored: always "off"."""
    from ..audit import audit
    from . import akuvox_readonly

    key = akuvox_readonly.AKUVOX_WRITES_KEY
    before = get_setting(conn, key, akuvox_readonly.AKUVOX_WRITES_DEFAULT) or akuvox_readonly.AKUVOX_WRITES_DEFAULT
    if before != "off":  # an absent row is the default (off): nothing to write
        set_setting(conn, key, "off")
    if process_hooks:
        akuvox_readonly.switch_changing(conn, "off")
    if before != "off":
        audit(conn, actor=_RestoreActor(actor_user_id) if actor_user_id else None, action=key, decision="allowed", resource_type="installation",
              resource_id="*", details={"from": before, "to": "off", "via": "restore"})
    return "off"


def _incidents_on(conn: sqlite3.Connection) -> bool:
    from .incidents import module_on

    return module_on(conn)


def _incidents_switch_audit(conn: sqlite3.Connection, were_on: bool, actor_user_id: str | None) -> None:
    """ALARM-STATS-2670 review L4: the live incidents' switch (`incident.enabled`) travels with the project's settings, so a restore can
    turn the module on or off. Such a change is audited as the settings page audits it (`incident.module.enable` / `.disable`, plus
    `via: restore`): the incident statistics read the windows the module was off from exactly these rows."""
    from ..audit import audit

    now_on = _incidents_on(conn)
    if now_on != were_on:
        audit(conn, actor=_RestoreActor(actor_user_id) if actor_user_id else None, action="incident.module.enable" if now_on else "incident.module.disable",
              decision="allowed", resource_type="installation", resource_id="incidents", details={"from": were_on, "to": now_on, "via": "restore"})


def _users_of(z: zipfile.ZipFile, names: set[str]) -> list[Any]:
    """The people of an archive whose users are not restored: only read. An archive that does not have them, or not in order, says nothing."""
    try:
        rows = json.loads(read_member_capped(z, "data/users.json", TABLE_MEMBER_MAX_BYTES)) if "data/users.json" in names else []
    except ValueError:
        return []
    return rows if isinstance(rows, list) else []


def _billing_settings(conn: sqlite3.Connection) -> dict[str, Any]:
    from .energy_billing import read_settings

    return read_settings(conn)


def _pay_details_restored(conn: sqlite3.Connection, before: dict[str, Any], actor_user_id: str | None) -> None:
    """PAY-DETAILS-CONFIRM-2800: the billing settings travel with the project's settings, so a restore can bring another bank account or payment
    link, or another answer to who is told of it. The restore has its own confirmation; what it changed there is logged, and told by the setting
    that was there before it, as a save on the settings page is (plus `via: restore`)."""
    from .energy_notify import pay_details_saved

    row = conn.execute("SELECT COALESCE(NULLIF(display_name, ''), username) FROM users WHERE id = ?", (actor_user_id,)).fetchone()
    pay_details_saved(conn, before, _billing_settings(conn), str(row[0]) if row else "-", _RestoreActor(actor_user_id) if actor_user_id else None, restored=True)


class _RestoreActor:
    """The user who ran the restore, for the switch's audit row (audit reads `user_id`)."""

    def __init__(self, user_id: str) -> None:
        self.user_id = user_id


def _sanitise_door_blocks(data: dict[str, list[dict[str, Any]]]) -> tuple[int, int]:
    """DOORHARD-295 / CR-AUTODOORS-295 12.3: an archive is unsigned. Its door-automation rows come in as `disarmed` (reason `restored`) whatever
    they say, and a row whose policy does not pass the block's own validation (or whose state is unknown) is dropped. Returns (dropped, disarmed)."""
    rows = data.get("door_automations")
    if not rows:
        return 0, 0
    from . import door_automation

    at = door_automation.iso(door_automation.now())
    disarmed = 0
    kept: list[dict[str, Any]] = []
    for r in rows:
        try:
            if not isinstance(r, dict) or r.get("state") not in ("draft", "armed", "disarmed") or not isinstance(r.get("id"), str):
                raise ValueError("row")
            door_automation.validate_policy(json.loads(r.get("policy_json") or ""))
        except Exception:  # noqa: BLE001 - ApiError, ValueError, TypeError: all the same verdict
            continue
        if r["state"] == "armed":
            r = {**r, "state": "disarmed", "disarm_reason": "restored", "disarmed_at": at, "disarmed_by": "system", "armed_until": None, "corroborated_trigger": None}
            disarmed += 1
        kept.append(r)
    data["door_automations"] = kept
    return len(rows) - len(kept), disarmed


def _keep_passkeys(conn: sqlite3.Connection) -> list[dict[str, Any]] | None:
    """MFA-SECFIX-2500 SR-6: the installation's passkeys as they are NOW, set aside before the archive's users replace the current ones
    (the table cascades from `users`). The archive never carries passkeys, so a removed passkey cannot come back."""
    try:
        return [dict(r) for r in conn.execute("SELECT * FROM auth_webauthn_credentials").fetchall()]
    except sqlite3.OperationalError:  # a database before the migration
        return None


def _put_back_passkeys(conn: sqlite3.Connection, rows: list[dict[str, Any]]) -> int:
    """Put the current passkeys back for the users the restored directory still has (a user the archive does not have loses theirs
    with the user row, as before). Returns how many."""
    users = {r[0] for r in conn.execute("SELECT id FROM users").fetchall()}
    n = 0
    for r in rows:
        if r.get("user_id") not in users:
            continue
        cols = ", ".join(r)
        n += conn.execute(f"INSERT OR IGNORE INTO auth_webauthn_credentials({cols}) VALUES ({', '.join('?' * len(r))})", list(r.values())).rowcount
    return n


def _keep_door_history(conn: sqlite3.Connection) -> tuple[list[dict[str, Any]], list[dict[str, Any]]] | None:
    """Owner decision 2026-10-21 ("not hard to manage"): a replace restore does NOT wipe the door automations' fire history. Deleting the
    blocks would cascade to `door_automation_fires` - the record an administrator reads and the counters the per-door cap and the cooldown
    count - so the installation's own rows are kept aside here and put back after the archive's rows are in (`_put_back_door_history`)."""
    try:
        blocks = [dict(r) for r in conn.execute("SELECT * FROM door_automations").fetchall()]
        fires = [dict(r) for r in conn.execute("SELECT * FROM door_automation_fires").fetchall()]
    except sqlite3.OperationalError:  # a database before the migration
        return None
    return blocks, fires


def _put_back_door_history(conn: sqlite3.Connection, blocks: list[dict[str, Any]], fires: list[dict[str, Any]]) -> None:
    """Put the installation's fire rows back. A fire whose block is not in the restored set keeps its block as a deleted, disarmed record
    (the soft-delete the screens already know), so the history and the per-door cap still see it; nothing is armed by this."""
    if not fires:
        return
    from . import door_automation

    at = door_automation.iso(door_automation.now())
    present = {r[0] for r in conn.execute("SELECT id FROM door_automations").fetchall()}
    needed = {f["automation_id"] for f in fires}
    for b in blocks:
        if b["id"] in needed and b["id"] not in present:
            tomb = {**b, "state": "disarmed", "disarm_reason": b.get("disarm_reason") or "restored", "armed_until": None, "deleted_at": b.get("deleted_at") or at, "updated_at": at}
            cols = ", ".join(tomb)
            conn.execute(f"INSERT OR IGNORE INTO door_automations({cols}) VALUES ({', '.join('?' * len(tomb))})", list(tomb.values()))
    for f in fires:
        cols = ", ".join(f)
        conn.execute(f"INSERT OR IGNORE INTO door_automation_fires({cols}) VALUES ({', '.join('?' * len(f))})", list(f.values()))


def _disarm_restored_blocks(conn: sqlite3.Connection) -> int:
    """DOORHARD-295 / CR-AUTODOORS-295 12.3: after a restore no door-opening block is armed. Covers the archive's rows, the rows a `merge` keeps and the
    rows an older archive (without the table) leaves in place: a person arms each block again (the arming checks run again)."""
    from . import door_automation

    at = door_automation.iso(door_automation.now())
    cur = conn.execute("""UPDATE door_automations SET state = 'disarmed', disarm_reason = 'restored', disarmed_at = ?, disarmed_by = 'system', armed_until = NULL,
                          corroborated_trigger = NULL, updated_at = ? WHERE state = 'armed'""", (at, at))
    return max(cur.rowcount, 0)


def _lease_settings_report(conn: sqlite3.Connection, data: dict[str, list[dict[str, Any]]]) -> dict[str, Any]:
    """CR-WISKEY-LEASE-REVOCATION-EVENT 5 / 7.3 (the CR-033 section 9 rule): `access.capture_lease`, `access.capture_lease_seconds`
    and `access.lookup_scope` are never taken from an archive (SETTINGS_KEEP) - a restore never loosens them. The answer lists
    the archive values that were dropped (`dropped`: key -> archive value) next to the values kept."""
    from . import capture_lease

    archive = {r.get("key"): r.get("value") for r in data.get("settings") or [] if isinstance(r, dict) and r.get("key") in capture_lease.KEYS}
    kept = {k: get_setting(conn, k) or capture_lease.DEFAULTS[k] for k in capture_lease.KEYS}
    dropped = {k: v for k, v in archive.items() if isinstance(v, str) and v != kept[k]}
    return {"kept": kept, "dropped": dropped}


def _update_switch(conn: sqlite3.Connection, data: dict[str, list[dict[str, Any]]]) -> dict[str, Any]:
    """SEC246 L4: the self-update switch a restore keeps (the current value, never a row of the archive) and what the archive held
    (None when the archive has no row - every archive written since this rule, and every one from before 2.4.4)."""
    from .self_update import apply_enabled

    kept = apply_enabled(conn)
    archived: bool | None = None
    for row in data.get("settings", []):
        if row.get("key") == UPDATE_SWITCH_KEY:
            archived = (row.get("value") or "true") != "false"
    return {"kept": kept, "archive": archived, "differed": archived is not None and archived != kept}


def _prune_role_permissions(conn: sqlite3.Connection) -> list[dict[str, Any]]:
    """CR-020 S2 review L6: a restored archive from an older version can carry custom roles naming a permission this version
    no longer has (nvr.config.stream, removed by migration 0050) or one that only built-in roles may hold. Such a role would
    grant nothing for it and its next edit would fail (422 permission_unknown), so the permission is dropped here - the same
    rule migration 0050 applied - and the role's revision moves. Returns [{role_id, removed}] for the answer and the audit row."""
    from .rbac_admin import PERMISSION_LABELS, SYSTEM_PERMISSIONS  # local import: the permission catalogue (services/rbac_admin.py)

    def keep(p: Any) -> bool:
        return isinstance(p, str) and p in PERMISSION_LABELS and p not in SYSTEM_PERMISSIONS

    out: list[dict[str, Any]] = []
    for r in conn.execute("SELECT id, permissions_json, sensitive_json FROM custom_roles").fetchall():
        try:
            perms = json.loads(r["permissions_json"] or "[]")
            sens = json.loads(r["sensitive_json"] or "[]")
        except ValueError:
            continue
        if not isinstance(perms, list) or not isinstance(sens, list):
            continue
        removed = sorted({str(p)[:64] for p in perms + sens if not keep(p)})
        if not removed:
            continue
        conn.execute("UPDATE custom_roles SET permissions_json = ?, sensitive_json = ?, revision = revision + 1 WHERE id = ?",
                     (json.dumps([p for p in perms if keep(p)]), json.dumps([p for p in sens if keep(p)]), r["id"]))
        out.append({"role_id": r["id"], "removed": removed})
    return out


def check_upload(source: Any) -> None:
    """An uploaded file (a path or a file object) is an Arx backup, or ValueError. Only its contents list and its manifest are read."""
    with open(source, "rb") if isinstance(source, Path) else contextlib.nullcontext(source) as f:
        check_directory(f)
        try:
            m = _uploaded_manifest(f)
        except ValueError:
            raise
        except (zipfile.BadZipFile, zlib.error, struct.error, EOFError, KeyError, RuntimeError) as exc:  # RuntimeError: locked, or nested too deep
            raise ValueError(f"not a zip file ({type(exc).__name__})") from None
    _check_manifest(m)


def _uploaded_manifest(f: Any) -> Any:
    with zipfile.ZipFile(f) as z:
        if "manifest.json" not in z.namelist():
            raise ValueError("not a SMPLWISE backup (manifest.json missing)")
        if any(i.compress_type not in (zipfile.ZIP_STORED, zipfile.ZIP_DEFLATED) for i in z.infolist()):
            raise ValueError("a member of the archive is packed in a way Arx does not use")
        check_member_sizes(z)  # LOWS-BACKEND-2550 (CORE-09): an archive with an over-size member is refused at upload
        return json.loads(read_member_capped(z, "manifest.json", MANIFEST_MAX_BYTES).decode("utf-8"))


def save_upload(settings: Settings, content: bytes) -> dict[str, Any]:
    if len(content) > MAX_UPLOAD:
        raise ValueError("backup file too large")
    check_upload(io.BytesIO(content))
    stamp = dt.datetime.now(dt.timezone.utc).strftime("%Y%m%d-%H%M%S")
    with _named(settings, "upload", stamp, len(content), backup_space.RESERVE) as out, _whole(out) as tmp:
        tmp.write_bytes(content)
    return entry(out)


# ---- start-up safety and the daily copy ----


def pre_upgrade(settings: Settings) -> Path | None:
    """The file of `pre_upgrade_copy`, or None when nothing was needed or it could not be written."""
    return pre_upgrade_copy(settings)[0]


def pre_upgrade_copy(settings: Settings) -> tuple[Path | None, dict[str, Any] | None]:
    """Before migrations run: if the stored application version differs from this build, write a backup of the
    existing data so a bad upgrade can be undone (T036). Returns the file, or None when nothing was needed; and, when it was needed and
    could not be written, what `record_version` keeps of that (PRE-UPGRADE-COPY-2800). Nobody else writes archives yet: a part of one
    that is here was left by a process that was cut."""
    if not settings.db_path.exists():
        return None, None
    try:
        for part in backups_dir(settings).glob(f"*.zip{PART}"):
            with contextlib.suppress(OSError):
                part.unlink()
        conn = sqlite3.connect(settings.db_path, timeout=10)
        conn.row_factory = sqlite3.Row
        try:
            if "settings" not in _tables(conn):
                return None, None
            stored = get_setting(conn, "app.version")
            if stored == __version__:
                return None, None
            data, schema, split = snapshot(conn), schema_version(conn), _energy_backup.split_days(conn)
            left_out, rules, sign_in = backup_left_out.topics(conn, data), backup_access_rules.chosen(conn), backup_access_rules.differs(conn)
        finally:
            conn.close()
        note = f"before upgrade {stored or 'unknown'} -> {__version__}"
        try:
            out = write_zip(settings, data, "auto-pre-upgrade", schema, note=note, split=split, not_included=left_out, access_rules=rules, sign_in=sign_in)
        except (OSError, sqlite3.Error) as exc:
            if not backup_space.is_full(exc):
                raise
            # BACKUP-SIZE-2820: the tables alone are still the way back on this installation, whose files stay where they are. It is said like a
            # missing copy, and the older ones, which have their files, all stay
            out = write_zip(settings, data, "auto-pre-upgrade", schema, note=note, split=split, with_files=False, not_included=left_out, access_rules=rules, sign_in=sign_in)
            log.warning("pre-upgrade backup written without the stored files: %s", exc)
            return out, {"to": __version__, "at": now_iso(), "reason": "no_space", "without_files": True, **backup_space.numbers(exc)}
        with contextlib.suppress(OSError):  # the copy is there, whatever becomes of the older ones
            prune(settings, {out.name} | _way_back(settings, stored))
        return out, None
    except Exception as exc:  # noqa: BLE001 - never block start-up because of the safety copy
        log.warning("pre-upgrade backup skipped: %s", exc)
        return None, {"to": __version__, "at": now_iso(), "reason": _why(exc), **backup_space.numbers(exc)}


def _way_back(settings: Settings, stored: str | None) -> set[str]:
    """PRE-UPGRADE-COPY-KEEP-2810: the copies that the version of the data (`stored`) can go back with. While a new version does not start to
    its end, every start of it writes one more copy, and once the tables were migrated the older version refuses them on data of its own. So of
    the copies of upgrades from that version with the lowest schema the first and the last stay, whichever version they were to: the one that
    did not start may be followed by its correction, which finds the tables migrated already. The same for the version of this start, when it
    goes back. At most four, and the one just made: never more than are kept."""
    held: set[str] = set()
    for was in (stored or "unknown", __version__):
        found: list[tuple[int, float, str]] = []
        for p in backups_dir(settings).glob("auto-pre-upgrade-*.zip"):
            try:
                m = read_manifest(p)
                if str(m.get("note")).startswith(f"before upgrade {was} -> ") and isinstance(m.get("schema_version"), int):
                    found.append((m["schema_version"], p.stat().st_mtime, p.name))
            except Exception:  # noqa: BLE001 - a damaged file is not a way back, and the copy of this start was made whatever is found here
                continue
        low = sorted(f for f in found if f[0] == min(found)[0])
        held |= {f[2] for f in (*low[:1], *low[-1:])}
    return held


def _why(exc: Exception) -> str:
    """The kind of a failed write, for the texts `health.pre_upgrade.<kind>`; the error itself, with its paths, is only in the log."""
    if backup_space.is_full(exc):
        return "no_space"
    if getattr(exc, "errno", None) in (errno.EACCES, errno.EPERM, errno.EROFS):
        return "denied"
    return "unread" if isinstance(exc, sqlite3.Error) else "failed"


def record_version(db: Database, failed: dict[str, Any] | None = None) -> None:
    """The version that ran, and with it whether its upgrade had a safety copy (`failed` of `pre_upgrade_copy`): one write, so the start
    that did not get here asks for the copy again."""
    with db.connection() as conn:
        if get_setting(conn, "app.version") != __version__:
            set_setting(conn, "app.version", __version__)
            if failed:
                set_setting(conn, PRE_UPGRADE_KEY, json.dumps(failed, sort_keys=True))
            else:
                conn.execute("DELETE FROM settings WHERE key = ?", (PRE_UPGRADE_KEY,))


def no_pre_upgrade_copy(conn: sqlite3.Connection, backups: list[dict[str, Any]]) -> dict[str, str] | None:
    """The upgrade that has no safety copy, until a good backup was made here after it (`backups`: list_backups)."""
    try:
        r = json.loads(get_setting(conn, PRE_UPGRADE_KEY) or "null")
        if not r or any(b["created_at"] >= r["at"] for b in own(backups)):
            return None
        reason = r["reason"] if r["reason"] in ("no_space", "denied", "unread") else "failed"
        return {"to": str(r["to"]), "reason": "without_files" if r.get("without_files") is True else reason}
    except (ValueError, KeyError, TypeError):
        return None


def note_failure(conn: sqlite3.Connection, kind: str, exc: Exception) -> None:
    """BACKUP-SIZE-2820: the copy that was not written, for the list and for the words of the notification."""
    set_setting(conn, LAST_FAILED_KEY, json.dumps({"at": now_iso(), "kind": kind, "reason": _why(exc), **backup_space.numbers(exc)}, sort_keys=True))


def forget_failure(conn: sqlite3.Connection) -> None:
    conn.execute("DELETE FROM settings WHERE key = ?", (LAST_FAILED_KEY,))


def last_failure(conn: sqlite3.Connection, backups: list[dict[str, Any]]) -> dict[str, Any] | None:
    """The newest copy that is missing: of the daily and the manual ones, or the one before the upgrade (`backups`: list_backups)."""
    found = []
    for key, kind in ((LAST_FAILED_KEY, None), (PRE_UPGRADE_KEY, "auto-pre-upgrade" if no_pre_upgrade_copy(conn, backups) else "")):
        try:
            r = json.loads(get_setting(conn, key) or "null")
        except (ValueError, TypeError):
            continue
        if isinstance(r, dict) and kind != "" and isinstance(r.get("at"), str):
            sizes = {k: r[k] if isinstance(r.get(k), int) else None for k in ("needed_bytes", "free_bytes")}
            found.append({"at": r["at"], "kind": kind or str(r.get("kind")), "reason": r["reason"] if r.get("reason") in ("no_space", "denied", "unread") else "failed", **sizes,
                          "without_files": r.get("without_files") is True})
    return max(found, key=lambda r: r["at"], default=None)


DAILY_START_DELAY_S = 600  # CORE-02: the first look after start-up - a restart loop never writes a copy per start
DAILY_CHECK_S = 3600  # CORE-02: how often the loop looks whether the daily copy (or its off-box copy) is due
OFFBOX_RETRY_S = (3600, 2 * 3600, 5 * 3600)  # BACKUP-CHECKED-2830: the waits before an off-box copy that failed is sent again: 1, 3 and 8 hours after it


def _iso_epoch(value: Any) -> float | None:
    try:
        return dt.datetime.fromisoformat(str(value).replace("Z", "+00:00")).timestamp()
    except (TypeError, ValueError, OSError, OverflowError):  # a date the computer's calendar does not reach (Windows: before 1970)
        return None


def daily_state(db: Database, settings: Settings) -> dict[str, Any]:
    """CORE-02: {"last_at": epoch seconds of the last automatic daily backup or None, "archive": its name, "offbox_for": the archive
    last handed to the off-box copies}, and while a copy of it failed "offbox_retry": {"targets", "tries", "at"} (`_retry_later`). Read from the stored record; an installation that has none yet (written before 2.52) takes the
    newest `auto-daily` archive's own time, so an upgrade neither skips a day nor writes an extra copy."""
    with db.connection(mode="read", label="backup.daily_state") as conn:
        raw = get_setting(conn, DAILY_STATE_KEY)
    try:
        state = json.loads(raw) if raw else {}
    except ValueError:
        state = {}
    if not isinstance(state, dict):
        state = {}
    last = state.get("last_at")
    out = {"last_at": float(last) if isinstance(last, (int, float)) else None, "archive": state.get("archive") if isinstance(state.get("archive"), str) else None,
           "offbox_for": state.get("offbox_for") if isinstance(state.get("offbox_for"), str) else None}
    retry = state.get("offbox_retry")
    if isinstance(retry, dict) and isinstance(retry.get("targets"), list) and isinstance(retry.get("tries"), int) and isinstance(retry.get("at"), (int, float)):
        out["offbox_retry"] = retry
    if out["last_at"] is None:
        newest = max((e for e in list_backups(settings) if e.get("kind") == "auto-daily" and e.get("valid")),
                     key=lambda e: _iso_epoch(e.get("created_at")) or 0.0, default=None)
        if newest is not None:
            out["last_at"] = _iso_epoch(newest.get("created_at"))
            out["archive"] = out["archive"] or newest["name"]
            out["offbox_for"] = out["offbox_for"] or newest["name"]  # before the record existed, every daily copy was pushed at once
    return out


def _store_daily_state(db: Database, state: dict[str, Any], made: bool = False) -> None:
    with db.connection(label="backup.daily_state_write") as conn:
        set_setting(conn, DAILY_STATE_KEY, json.dumps({**{k: state.get(k) for k in ("last_at", "archive", "offbox_for")},
                                                      **({"offbox_retry": state["offbox_retry"]} if state.get("offbox_retry") else {})}, sort_keys=True))
        if made:
            forget_failure(conn)


def _retry_later(state: dict[str, Any], sent: list[dict[str, Any]], now: float, tries: int) -> None:
    """BACKUP-CHECKED-2830: which targets did not get the copy (`sent`: offbox_runtime.after_backup; one that arrived and whose older copies could not be
    deleted is there: the alert says it, and sending it again would not help), after `tries` further attempts, and when the
    next attempt is due; nothing when all of them have it or the attempts are over - the next daily copy then has attempts of its own."""
    left = [r["target"] for r in sent if not r.get("ok") and not r.get("verified")]
    state.pop("offbox_retry", None)
    if left and tries < len(OFFBOX_RETRY_S):
        state["offbox_retry"] = {"targets": left, "tries": tries, "at": now + OFFBOX_RETRY_S[tries]}


def daily_tick(db: Database, settings: Settings, now: float, interval_s: int = DAILY_SECONDS) -> dict[str, Any]:
    """CORE-02 (DEEP-REVIEW-2520-BACKEND-CORE): one look of the daily loop, decided by the CLOCK and the stored record - never by the
    process's uptime (the loop used to wait 24 h from every start, so an installation restarted daily never wrote a copy). Writes the
    daily backup when the last one is `interval_s` old (or there is none), then hands it to the off-box copies; hands the newest daily
    archive to the off-box copies when that did not happen (a restart between the two), and again to the targets it failed at (OFFBOX_RETRY_S). A failed backup notifies the administrators
    and is tried again at the next look; the record moves only on success. Returns what it did."""
    from . import backup_upload, notify_sources, offbox_runtime

    backup_upload.purge(settings)
    state = daily_state(db, settings)
    did: dict[str, Any] = {"backup": None, "offbox": None, "failed": False}
    if state["last_at"] is None or now - state["last_at"] >= interval_s or now < state["last_at"] - 3600:  # a clock set far back counts as due
        try:
            e = create_standalone(settings, db, "auto-daily", "daily")
            removed = prune(settings)
            log.info("daily backup %s (%d bytes); pruned %s", e["name"], e["bytes"], removed or "nothing")
        except Exception as exc:  # noqa: BLE001 - keep the loop alive
            log.warning("daily backup failed: %s", exc)
            did["failed"] = True
            with contextlib.suppress(sqlite3.Error), db.connection(label="backup.failed") as conn:
                note_failure(conn, "auto-daily", exc)
            notify_sources.backup_failed(db)  # CR-018: the administrators hear about a failed automatic backup (resolved by the next good one)
            return did
        state.update(last_at=now, archive=e["name"])
        _store_daily_state(db, state, made=True)
        did["backup"] = e["name"]
        if e.get("missing_parts"):  # there is a copy, and it has not everything: said like one that failed, until the next one that has
            notify_sources.backup_failed(db, e["missing_parts"])
    if state["archive"] and state["archive"] != state["offbox_for"] and (backups_dir(settings) / state["archive"]).is_file():
        did["offbox"] = offbox_runtime.after_backup(db, settings, state["archive"])  # DATASTORE-295 phase 2 (enabled targets only; never raises)
        state["offbox_for"] = state["archive"]
        _retry_later(state, did["offbox"], now, 0)
        _store_daily_state(db, state)
    elif (retry := state.get("offbox_retry")) and (now >= retry["at"] or now < retry["at"] - max(OFFBOX_RETRY_S)):  # a clock set back counts as due
        there = state["archive"] and (backups_dir(settings) / state["archive"]).is_file()
        did["offbox"] = offbox_runtime.after_backup(db, settings, state["archive"], only=retry["targets"]) if there else []
        _retry_later(state, did["offbox"], now, retry["tries"] + 1)
        _store_daily_state(db, state)
    return did


def next_daily_wait(state: dict[str, Any], now: float, interval_s: int = DAILY_SECONDS, check_s: int = DAILY_CHECK_S) -> float:
    """Seconds until the next look: when the next copy falls due, at most `check_s` (a changed clock or a failure is seen within the hour)."""
    if state.get("last_at") is None:
        return float(min(check_s, interval_s))
    return float(max(1.0, min(check_s, state["last_at"] + interval_s - now)))


async def daily_loop(db: Database, settings: Settings, interval_s: int = DAILY_SECONDS, *, start_delay_s: float = DAILY_START_DELAY_S,
                     check_s: float = DAILY_CHECK_S, clock: Any = None) -> None:
    """One automatic copy a day, by the clock (CORE-02): the first look DAILY_START_DELAY_S after start-up (an overdue copy is written
    then), afterwards when the next one falls due, at the latest every `check_s`."""
    import time

    from starlette.concurrency import run_in_threadpool

    now_fn = clock or time.time
    await asyncio.sleep(start_delay_s)
    while True:
        try:
            await run_in_threadpool(daily_tick, db, settings, now_fn(), interval_s)
            state = await run_in_threadpool(daily_state, db, settings)
            wait = next_daily_wait(state, now_fn(), interval_s, int(check_s))
        except Exception as exc:  # noqa: BLE001 - keep the loop alive (a locked database at this moment: look again later)
            log.warning("daily backup check failed: %s", exc)
            wait = float(check_s)
        await asyncio.sleep(wait)
