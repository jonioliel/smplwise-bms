"""Constants for the SMPLWISE bridge."""
DOMAIN = "smplwise_bridge"
VERSION = "0.11.0"
# 0.11.0 (SCHEDULE-AREA-TARGET-2850): a schedule on a whole floor, sub-area or room. The new service `run_target` is the one action of a slot of
# such a schedule: it takes the id of the target kept in Arx and fires `smplwise_arx_schedule_target` with it. It names no device and calls no
# service - Arx checks that the target is in use and due, opens the place, and sends each call signed through `execute` as before. schedule_policy
# accepts it as the only action of its slot, with nothing but the id. Needs one Home Assistant restart (by the owner) to load.
# 0.10.13 (DASH-CARD-WAKE-2810): the Lovelace card (www/smplwise-card.js) after the device slept. Its timer does not run meanwhile, so the
# ingress session was over when the person came back and the view stayed refused for up to four minutes, or until the dashboard was
# loaded again. The card now checks at once when the page is visible again, when the network is back and when Home Assistant's
# connection is back, opens a view that was refused again, and answers a refused frame once per keep-alive period.
# Card only: no Python behaviour changes. The new card is served at once; the dashboard resource URL (?v=) moves at the next restart.
# 0.10.12 (AUTOMATION-HA2612-2590, Home Assistant 2026.12: ZHA / Zigbee buttons report triple, quadruple and "release after hold"):
# config_policy.button_trigger_authorable types those presses too, any other press word a device reports and a named button
# (`turn_on`), as the add-on's services/wall_buttons.py does (the drift test compares both). Triggers only: no effect is widened.
# 0.10.11 (HA2612-COMPAT-2580): Home Assistant 2026.12 made the websocket command supervisor/api admin-only, so the Lovelace card
# (www/smplwise-card.js) failed for non-admin users. The card now finds the add-on and opens and keeps its ingress session through the
# dedicated commands supervisor/ingress/info, supervisor/ingress/session and supervisor/ingress/validate_session (allowed for a
# non-admin when the add-on panel is not admin-only), and falls back to supervisor/api on an older Home Assistant (unknown_command).
# Card only: no Python behaviour changes. The new card is served at once; the dashboard resource URL (?v=) moves at the next restart.
# 0.10.10 (LOWS-BRIDGE-GATE-2550, deep review 2.52 WB-06): keyset.Persister.control holds the saver's lock for the whole rotation step
# (snapshot, op, save) - a second control during a failing save no longer answers "ok" for a change the rollback reverts - and a
# rolled-back step leaves the key set dirty, so a high-water mark whose delayed save was pending is saved by the next persist. No answer,
# refusal code or signature byte changes. Needs one Home Assistant restart (by the owner) to load - the same one 0.10.9 still waits for.
# 0.10.9 (WISKEY-BRIDGE-KEYSET-2520, WisKey adoption plan 2.52): new module native_keyset.py - the key-set binding WisKey rc19's direct
# transport v2 imports (`verify` -> a binding with `check()` / `sign_reply()`, `Unavailable`, `legacy_allowed`, `source_fingerprint`,
# `attach`). It verifies a kid-signed frame with this setup's own KeySet (v2 only, never the kid-less recipe; `g0-legacy` refused on v2;
# unknown, retired or ambiguous kids refused), saves the high-water mark before admitting it, and signs WisKey's v2 reply with the Arx
# recipe HMAC(material, "wiskey-direct-reply.v2." + canonical({connection_ref, frame, kid})). keyset.Persister: one save at a time
# (a lock), `saved_through`, and `control` (the rotation service's write-ahead step, moved from __init__ unchanged). No other answer,
# refusal code or signature byte changes. Needs one Home Assistant restart (by the owner) to load.
# 0.10.8 (CR-BRIDGE-BUMP-RATCHETS-2460, owner decision N38 of 19.11): the version label of what already shipped after 0.10.7 without
# a bump - CR-BRIDGE-GAPS-2438 (indexed entity lookup, the announced cast origin ages out after 600 s, `no_signing_key` push reason,
# `sync_directory` coalesced to one trailing push per 2 s, named POST timeouts, a control message carrying `reply_to` / `ok` refused
# before the MAC, one config store per judgement) and CR-BRIDGE-COMMON-2440 (the duplicated helpers live once, in _common.py; no
# answer, refusal code or signature byte changed). No code change in this version; the bump makes the add-on report
# `update_pending` until Home Assistant has loaded these files. Needs one Home Assistant restart (by the owner) to load.
# 0.10.7 (CR-BRIDGE-RUNTIME-2436, code review 2026-11-13 report 05 P1-11 / P1-12): the import-time distribution digest is computed once and
# never stops the import (a stray symlink, a non-regular file or a missing manifest -> LOADED_DISTRIBUTION None, which WisKey's readiness
# reader reports as a digest mismatch); the directory pushes are the entry's background tasks (cancelled at unload); the unload saves a
# dirty key set (the high-water mark) through the saver kept in entry.runtime_data. Nothing else changes. Needs one Home Assistant restart
# (by the owner) to load.
# 0.10.6 (WXH4-EMERGENCY-REVOKE-2407, CR-034 section 8, owner decisions of 07.11): the manual re-pair - Settings > Devices & services >
# SMPLWISE Bridge > Reconfigure takes the add-on address and a NEW pairing code (after an emergency revocation of the bridge key in the
# add-on, when its automatic discovery cannot reach this entry). The code is applied only when the add-on accepts it (one signed ping, as
# the 0.10.3 discovery path); the entry's own update listener reloads it once (0.10.4 rule, Home Assistant 2026.11 / 2026.12). A refused
# push now names Reconfigure as the fix (push_health.py). Nothing else changes. Needs one Home Assistant restart (by the owner) to load.
# 0.10.5 (DOOR-BRIDGE-BLOCK-2404, CR-033 slice D5a, owner decision 20): `execute` refuses `lock.*` / `button.press` on a WisKey door
# (wiskey_door_block.py) unless the options-flow field `wiskey_execute_policy` says `allowed`; default `blocked`. Every refusal is
# logged and fired as the event `smplwise_bridge_door_execute_refused` (names and fixed tokens only). The directory push reports the
# policy. WisKey's direct path and every other service are unchanged. Needs one Home Assistant restart (by the owner) to load.
# 0.10.4 (BRIDGE-UPDATE-LISTENER-2401): Home Assistant 2026.12 refuses a config flow that reloads an entry which has an update listener
# (deprecated since 2026.6, logged at every lab start). The discovery re-pair path now updates the entry without a flow reload and the
# entry's own update listener schedules the one reload (a new pairing only); options and the code wipe still reload nothing.
# Needs one Home Assistant restart (by the owner) to load.
# 0.10.3 (BRIDGE-STALE-DISCOVERY-2383): a Supervisor discovery for an EXISTING entry applies its pairing code only when the add-on accepts it
# (one signed ping with that code, config_flow._discovered_for_existing); a refused or unreachable code leaves the entry unchanged. Home
# Assistant replays every discovery message at each start, and an old message used to put an old code back into the entry after a re-pair.
# Needs one Home Assistant restart (by the owner) to load.
# 0.10.2 (WisKey M12 policy B, slice S4 - pilot/WISKEY-S4-OBSERVER): the READ-ONLY WebSocket command `smplwise_bridge/core_runtime_v1`
# (core_runtime_observation.py, adopted byte-identical from WisKey contribution M12-POLICY-B.20261102.01, MIT notice in
# LICENSE-WISKEY-core-runtime-observation.txt). HA administrators only; no grant, service, signature or write. Nothing else changes.
# Needs one Home Assistant restart (by the owner) to load; until then the add-on's Core gate reads `unknown_command` and refuses.
# 0.10.1 (WISKEY-ADOPT-2272 review M6): the native intercom setup only for an automatic-install entry, started as a task (review H4) -
# bumped so an existing installation's copy is refreshed (bridge_install.install copies when the installed version differs).
# 0.9.6 (EXTID-295, Fable security review 4 of 2026-10-21): V-01 - the impact check refuses a step that carries more than one type key
# (runnable.ACTION_TYPE_KEYS: a device action with a decoy `action` key was judged as the decoy). Needs one Home Assistant restart (by the owner).
# also 0.9.6 (LEASEBR-295, combined with EXTID-295 in release 2.12.0 into ONE bridge 0.9.6, slice L4 of the capture lease, docs/contracts/wiskey-capture-lease/): two NEW signed services, `lease_event` and `lease_request`
# (lease_contract.py, lease_answers.py, lease_service.py). They verify the contract's stages 1-7 with the key set (KeySet.verify: rotation and key id
# keep working) and relay an immutable DTO to the WisKey consumer that registers itself (lease_service.async_register_consumer); with no consumer they
# fail and answer nothing. Nothing else changes, and nothing on the Arx side switches on by itself (the capture-lease route stays off until the owner's
# separate permit). The v1 wire is exactly the closed lease.schema.json (no kid); a lease signed by a rotated key still verifies. Needs one Home Assistant restart (by the owner) - the same single restart that loads 0.9.5 when 0.9.5 has not been loaded yet.
# 0.9.5 (HMACACT-295, the activation slice of CR-WISKEY-HMAC-ROTATION-295): the bridge holds a key set (keyset.py) instead of the bare pairing secret
# and answers the add-on's key-rotation control messages (the `rotate` service; signature v2 with a key id). Until the add-on starts a rotation
# everything is byte-identical to 0.9.4 (kid-less, the pairing secret), so an add-on updated before or after this bridge keeps working. Needs one
# Home Assistant restart (by the owner) - the same single restart that loads 0.9.4 when 0.9.4 has not been loaded yet.
# 0.9.4 (EXTID-295, CR-USR2 12.4 item 4 / 12.3 item 3): the runnable allowlist is picked in the options flow (a multi-entity picker of
# scripts / scenes / automations) instead of typed; the stored list and every check are unchanged. The options-flow text states the
# entity-policy residual risk. 0.9.3 stays reserved for the key-rotation branch (WXROT). Needs one Home Assistant restart (by the owner).
# 0.9.2 (SVCIDENT3, the 2.7.0 security review S1 / S2): the options-flow allowlist `local_identity_runnable` (empty by default) of the scripts /
# scenes / automations an Arx-only person may run, the impact check of each run (runnable.py) and the service user's entity policy on every
# entity of a message screened on behalf of an Arx-only person. Nothing changes for a Home Assistant user's own message.
# 0.9.1 (SVCIDENT2, owner decisions 2026-10-17): the options-flow switch `local_identity_extended` (off by default) - with it on, Arx-only users
# may open doors, run scripts / scenes, bypass alarm zones and read a camera stream source through the service identity (service_identity.py).
# 0.9.0 (USR2 phase 3): the service identity - an Arx-only (local) user acts through ONE configured non-administrator HA user (options flow),
# named with `on_behalf_of` and judged by service_identity.py (per-feature allow-list; automations never; admin ids refused).
# 0.8.0: no new service; the allow-list gained valve.open_valve, valve.close_valve, vacuum.pause, water_heater.turn_on / turn_off (equipment cards, add-on 2.4.0).
CONF_ADDON_URL = "addon_url"
CONF_PAIRING_CODE = "pairing_code"
# WISKEY-ADOPT-2272 review H4: written into the entry ONLY by the add-on's automatic-install discovery; without it the bridge never sets
# up the native intercom component itself
CONF_WISKEY_AUTO_INSTALL = "wiskey_auto_install"
DEFAULT_ADDON_URL = "http://0b8c26d5-smplwise-vms:8099"
SERVICE_EXECUTE = "execute"
SERVICE_SYNC = "sync_directory"
# 0.9.5 (HMACACT-295): the add-on's signed key-rotation control messages (keyset.py).
SERVICE_ROTATE = "rotate"
# 0.9.6 (LEASEBR-295): the capture lease's two services. The names are FINAL (WisKey, 2026-10-21); this is the one place that spells them (plus the two
# keys of services.yaml / strings.json, which a test pins to these constants).
SERVICE_LEASE_EVENT = "lease_event"
SERVICE_LEASE_REQUEST = "lease_request"
# 0.9.6 (LEASELIFE-295): the key of hass.data under which the bridge keeps its native lease capability (lease_service.LeaseCapability); WisKey's
# consumer registers through lease_service.async_register_consumer, never by writing this key. A foreign object found here is never trusted.
LEASE_CAPABILITY_KEY = f"{DOMAIN}_lease_capability"
# 0.2.5 (CR-007 slice 4): the one registry (config) write this product ever makes - move an entity to an HA area.
SERVICE_SET_AREA = "set_entity_area"
# 0.3.0 (CR-014): signed writes to the Scheduler component (docs/architecture/SCHEDULER_API.md section 8).
SERVICE_SCHEDULE = "schedule"
# 0.11.0 (SCHEDULE-AREA-TARGET-2850): called by the Scheduler component, not by the add-on: unsigned, and it only says "this target is due".
SERVICE_RUN_TARGET = "run_target"
EVENT_SCHEDULE_TARGET = "smplwise_arx_schedule_target"
# 0.3.1: a signed READ-ONLY question - the stream source of ONE camera entity the owner chose to show live (stream_source_service.py).
SERVICE_STREAM_SOURCE = "stream_source"
# 0.5.0 (CR-016): a signed READ-ONLY question about the music layer of a speaker - its queue, or the library (media_query_service.py).
SERVICE_MEDIA_QUERY = "media_query"
# 0.6.0 (CR-017): signed writes to the automations, scripts and scenes of the installation (config_policy.py, config_store.py, config_service.py) and the runtime ops on them.
SERVICE_CONFIG_ITEM = "config_item"
# 0.6.0: the owner-approved delegation switch (CR-017 section 8.3), in the options flow: off by default; an HA administrator turns it on inside Home Assistant.
# 0.6.1 (schedules: more actions): the schedule allow-list (schedule_policy.ACTION_ARGS) gains scripts with their variables, scenes, helpers,
# humidifiers, vacuums, cover tilt and climate swing / humidity - each still checked by shape and range here, by capability in the add-on.
# 0.6.2 (0.1.163; 0.6.1 shipped in 0.1.162 without them), owner decisions of 2026-10-04: sirens (sensitive), media players (on / off,
# play / pause / stop, volume, source) and number / select values join the schedule allow-list.
# 0.7.0 (CR-028 phase 1, "שדר למסך"): ONE narrow service that plays the add-on's cast-relay URL on a Google Cast media_player (and stops /
# switches it off), re-checked by cast_policy.py: the URL's origin must be the one the paired add-on announced (signed) and an address of
# this host. The CR-015 refusal of every other `play_media` URL on `execute` is unchanged.
SERVICE_CAST_STREAM = "cast_stream"
CONF_DELEGATED_AUTHORING = "delegated_authoring"
CONF_DELEGATED_CHANGED_AT = "delegated_changed_at"
# 0.9.0 (USR2 phase 3): the service identity's HA user id (32 hex), set by an HA administrator in the options flow; never an administrator.
CONF_SERVICE_USER_ID = "service_user_id"
# 0.9.1 (SVCIDENT2): the extended mode of the service identity, set by an HA administrator in the options flow; off by default.
CONF_LOCAL_IDENTITY_EXTENDED = "local_identity_extended"
# 0.9.2 (SVCIDENT3): the scripts / scenes / automations Arx-only users may run (entity ids), set by an HA administrator in the options flow; empty by default.
CONF_LOCAL_IDENTITY_RUNNABLE = "local_identity_runnable"
# 0.10.5 (DOOR-BRIDGE-BLOCK-2404): the administrator setting of the WisKey door block (`blocked` | `allowed`, default `blocked`); the
# rule lives in wiskey_door_block.py
CONF_WISKEY_EXECUTE_POLICY = "wiskey_execute_policy"
DIRECTORY_INTERVAL_S = 60
# CR-BRIDGE-GAPS-2436 (review 05 P3-07): the timeout of the bridge's POSTs to the add-on (directory push, pairing ping), named instead of a
# bare `timeout=10`. (The unused SIGNATURE_WINDOW_S that stood here is gone: signing.py holds the window it uses.)
ADDON_POST_TIMEOUT_S = 10
