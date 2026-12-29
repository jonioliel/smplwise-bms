"""The start-up steps of `create_app` (CR-MAIN-ROUTERS-TABLE-2440, review 05:P2-05).

Two ordered lists that used to be inline in `main.create_app`, moved here word for word:

* `AFTER_MIGRATE`: what runs once right after the migrations and before the stored connection settings are overlaid - schema
  guards for development databases, one-time repairs, the settling of what the previous process left unfinished. Each step
  guards itself ("never block the start") exactly as it did inline; the two that never were guarded (`record_version`,
  `settle_update_run`) still are not.
* `WIRING`: the service wiring that sits BETWEEN router includes. `routers.ROUTERS` names each one as a `Step` at the place it
  always ran, so the order of imports and of registrations at import (messaging uses, notification channels) is unchanged.

Nothing here decides anything: the order is the order of the tuples, and `main.create_app` runs them.
"""
from __future__ import annotations

import logging
import os
from typing import Callable

from fastapi import FastAPI

from .config import Settings

log = logging.getLogger("smplwise")  # the application logger: these lines always were `smplwise` lines


# ---------------------------------------------------------------------------------------------- after the migrations

def keep_home_interface_defaults(app: FastAPI, settings: Settings, applied: list[int] | None) -> None:
    if 212 in (applied or []):  # HOME-SIMPLE-2421: people who arrived under 2.42.0 keep the interface default they had
        try:
            from .services import home_interface as _hi

            with app.state.db.connection(label="home_interface.freeze_legacy_defaults") as conn:
                frozen = _hi.freeze_legacy_defaults(conn)
            if frozen:
                log.info("home interface: kept the 2.42.0 default of %s person(s)", frozen)
        except Exception:  # noqa: BLE001 - never block the start; such a person then gets the new default (full)
            log.exception("could not keep the 2.42.0 home interface defaults")


def move_classic_skin_once(app: FastAPI, settings: Settings, applied: list[int] | None) -> None:
    try:  # DOMUS-DEFAULT-2439 (owner Q-DES-20): a saved "classic" look moves to Domus once; a later choice of classic stays
        from .services import skin_switch as _skin_switch

        with app.state.db.connection(label="skin_switch.run_once") as conn:
            moved = _skin_switch.run_once(conn)  # the connection's own exit commits (the write gate: no commit by hand)
        if moved == "moved":
            log.info("look: the saved classic skin was moved to domus (once; classic stays selectable)")
    except Exception:  # noqa: BLE001 - never block the start; the step has written no marker and runs again at the next start
        log.exception("could not run the one-time move of the classic skin to domus")


def load_mic_mode(app: FastAPI, settings: Settings, applied: list[int] | None) -> None:
    try:  # LAZYMIC-295: the remote channel's microphone policy follows this installation's settings from the first response
        from . import remote_channel as _rc

        with app.state.db.connection(mode="read", label="mic mode") as conn:
            _rc.load_mic_mode_from(conn)
    except Exception:  # noqa: BLE001 - never block the start; the default allows the microphone
        log.warning("could not read the microphone policy settings", exc_info=True)


def ensure_migration_objects(app: FastAPI, settings: Settings, applied: list[int] | None) -> None:
    from .db import SchemaIncomplete

    try:  # review M2: objects of 0036 (alarm) and 0037 (user_prefs) exist whatever schema_migrations recorded
        guarded = app.state.db.ensure_migration_objects()
        if guarded:
            log.warning("schema guard created objects missing despite the recorded migrations: %s", guarded)
    except SchemaIncomplete:  # ALARM-PROCEDURE-2660 review H2: fail loud, never a 500 on every read of the missing tables
        log.critical("the schema is incomplete after the start-up repair; the start stops here")
        raise
    except Exception:  # noqa: BLE001 - never block the start
        log.exception("could not check the alarm / user_prefs schema")


def ensure_shared_spaces_schema(app: FastAPI, settings: Settings, applied: list[int] | None) -> None:
    try:  # CR-009 re-review: a dev database that ran an earlier shape of the shared-spaces migration gets what it lacks
        from .services import shared_spaces as shared_spaces_svc

        with app.state.db.connection(label="shared_spaces.ensure_schema") as conn:
            fixed = shared_spaces_svc.ensure_schema(conn)
        if fixed:
            log.warning("shared spaces schema completed: %s", fixed)
    except Exception:  # noqa: BLE001 - never block the start
        log.exception("could not check the shared spaces schema")


def ensure_tenants_privacy_schema(app: FastAPI, settings: Settings, applied: list[int] | None) -> None:
    """TENANTS-PRIVACY-BEHALF-HARDEN-2720 (R3 review L3): a database that ran an earlier text of migration 0253 (a pilot build) gets the
    current privacy requests table (services/tenants/privacy_schema.py). Read only on every other database."""
    try:
        from .services.tenants import privacy_schema

        with app.state.db.connection(mode="read", label="tenants.privacy_schema.check") as conn:
            if not privacy_schema.needs_rebuild(conn):
                return
        with app.state.db.connection(label="tenants.privacy_schema.rebuild") as conn:
            fixed = privacy_schema.ensure_schema(conn)
        app.state.db.invalidate_pool()  # nothing parsed before the rebuild is reused
        if fixed:
            log.warning("tenants privacy schema: %s", fixed)
    except Exception:  # noqa: BLE001 - never block the start; records on a resident's behalf fail as before and the next start tries again
        log.exception("could not check the tenants privacy requests schema")


def fill_tenants_number_watch(app: FastAPI, settings: Settings, applied: list[int] | None) -> None:
    """TENANTS-PRIVACY-DEPARTED-FOLLOWUPS-2730 (review of 19.12, finding 7): a card whose number the management changed shortly before the
    upgrade to the watch week (migration 0255) came with empty watch columns, so its week never ran. Every start fills them from the
    activity log for a change of the last 7 days that wrote the card's current number (services/tenants/privacy.fill_watch_from_log;
    a watch already set is never moved, so a later start finds nothing). Read only when there is nothing to fill (the usual start)."""
    try:
        from .services.tenants import privacy

        with app.state.db.connection(mode="read", label="tenants.number_watch.check") as conn:
            if not privacy.watch_to_fill(conn):
                return
        with app.state.db.connection(label="tenants.number_watch.fill") as conn:
            filled = privacy.fill_watch_from_log(conn)
        if filled:
            log.info("tenants: the watch week of %s recent number change(s) was filled from the activity log", filled)
    except Exception:  # noqa: BLE001 - never block the start (a database before the module's migrations: nothing to fill); next start again
        log.warning("could not fill the watch week of recent number changes", exc_info=True)


def mark_uptime_rules(app: FastAPI, settings: Settings, applied: list[int] | None) -> None:
    """REPORT-UPTIME-2650 (review R1-1): stores once when the site first ran the recorder alerts of 2.64.1 (building_report_extra.mark_upgrade);
    the monthly report does not count a quiet notice or a short silence of a recorder that began before that moment for its cameras. Runs
    BEFORE `record_version`, while `app.version` still names the version of the previous start. A developer / test backend (SW_DEV_USER)
    is left alone: no marker, every row counted, unless a test stores one."""
    if settings.dev_user:
        return
    try:
        from .services import backup as backup_svc
        from .services import building_report_extra

        with app.state.db.connection(label="building_report.mark_upgrade") as conn:
            stored = building_report_extra.mark_upgrade(conn, backup_svc.backups_dir(settings))
        if stored:
            log.info("monthly report: recorder alerts of 2.64.1 counted from %s (%s)", stored["at"], stored["how"])
    except Exception:  # noqa: BLE001 - never block the start; nothing is stored and the next start tries again (until then no row is spared)
        log.exception("could not store when the recorder alerts of 2.64.1 began")


def remember_release(app: FastAPI, settings: Settings, applied: list[int] | None) -> None:
    """UPGRADE-NOTICE-2850: the release that ran before, kept before `record_version` writes this one (services/upgrade_origin). Read only at every
    later start."""
    try:
        from .services import upgrade_origin

        with app.state.db.connection(mode="read", label="access.upgraded_from.check") as conn:
            if not upgrade_origin.wanted(conn):
                return
        with app.state.db.connection(label="access.upgraded_from") as conn:
            upgrade_origin.remember(conn)
    except Exception:  # noqa: BLE001 - never block the start; the notices then go by the migrations of this start alone
        log.exception("could not keep the release that ran before")


def record_version(app: FastAPI, settings: Settings, applied: list[int] | None) -> None:
    from .services import backup as backup_svc

    backup_svc.record_version(app.state.db, getattr(app.state, "pre_upgrade_failed", None))


def settle_update_run(app: FastAPI, settings: Settings, applied: list[int] | None) -> None:
    from .services import update_runs

    update_runs.on_startup(app.state.db, settings)  # CR-021 S3: settle the open update run / resume a platform restart run (never raises)


def note_release_restart(app: FastAPI, settings: Settings, applied: list[int] | None) -> None:
    try:  # CR-021 S4: a release flagged `[platform-restart]` in its own notes adds the "restart required" reason once
        from .services import release_notes

        if os.environ.get("SW_RELEASE_MARKER", "1") != "0":  # tests switch the start-up read off (conftest)
            with app.state.db.connection(label="release_notes.note_release_restart") as conn:
                if release_notes.note_release_restart(conn):
                    log.info("this release asks for one platform restart (reason added)")
    except Exception:  # noqa: BLE001 - never block the start
        log.exception("could not read the release's platform-restart marker")


def ensure_notify_policies(app: FastAPI, settings: Settings, applied: list[int] | None) -> None:
    try:  # CR-018: the per-source notification policies are created from the catalogue the first time (an administrator's edit is never overwritten)
        from .services import notify_policy

        with app.state.db.connection(label="notify_policy.ensure_defaults") as conn:
            notify_policy.ensure_defaults(conn)
    except Exception:  # noqa: BLE001 - never block the start
        log.exception("could not create the notification policies")


def tell_mail_people(app: FastAPI, settings: Settings, applied: list[int] | None) -> None:
    """MAIL-BY-PERSON-2800: the first start of this version tells the administrators, once, how many addresses of the outgoing mail get less from
    now on, and how many are nobody's (services/notify_mail_people.tell_after_upgrade); without any, nothing. Read only at every later start."""
    try:
        from .db import get_setting
        from .services import notify_email, notify_mail_people

        with app.state.db.connection(mode="read", label="notify.mail_people.check") as conn:
            if get_setting(conn, notify_mail_people.TOLD):
                return
        with app.state.db.connection(label="notify.mail_people.tell") as conn:
            told = notify_mail_people.tell_after_upgrade(conn, notify_email.addresses_by_person(conn))
        if told:
            log.info("outgoing mail: the administrators were told about %s address(es)", told)
    except Exception:  # noqa: BLE001 - never block the start; without the mark the next start tries again
        log.exception("could not tell the administrators about the mail addresses")


def tell_alarm_pages(app: FastAPI, settings: Settings, applied: list[int] | None) -> None:
    """ALARM-PAGES-2830: the first start of this version tells the administrators, once, how many people the alarm left the screens of because both
    alarm pages are closed to them (services/page_access_alarm.tell_after_upgrade); without any, nothing. Read only at every later start."""
    try:
        from .db import get_setting
        from .services import page_access_alarm

        with app.state.db.connection(mode="read", label="page_access.alarm.check") as conn:
            if get_setting(conn, page_access_alarm.TOLD):
                return
        with app.state.db.connection(label="page_access.alarm.tell") as conn:
            told = page_access_alarm.tell_after_upgrade(conn)
        if told:
            log.info("page access: the administrators were told about %s person(s) without the alarm", told)
    except Exception:  # noqa: BLE001 - never block the start; without the mark the next start tries again
        log.exception("could not tell the administrators about the alarm pages")


def settle_bulk_device_actions(app: FastAPI, settings: Settings, applied: list[int] | None) -> None:
    try:  # CR-007 slice 3 review: a bulk device action cut off by the previous process gets its outcome now
        from .services import device_bulk

        swept = device_bulk.sweep_unfinished(app.state.db)
        if swept:
            log.warning("settled %s bulk device action(s) left unfinished by the previous process", swept)
    except Exception:  # noqa: BLE001 - never block the start
        log.exception("could not settle unfinished bulk device actions")


def reconcile_switch_protection(app: FastAPI, settings: Settings, applied: list[int] | None) -> None:
    try:  # CR-019: switch protection on the mirror the previous process left (renames, gone, switches not judged yet)
        from .services import switch_protection

        with app.state.db.connection(label="switch_protection.startup") as conn:
            switch_protection.reconcile(conn, switch_protection.present_from_mirror(conn))
    except Exception:  # noqa: BLE001 - never block the start; an unjudged switch stays out of group actions (fail-safe)
        log.exception("could not reconcile the switch protection")


def backfill_ha_event_cameras(app: FastAPI, settings: Settings, applied: list[int] | None) -> None:
    try:  # 0.1.74: HA Hikvision-integration events get their camera (one cheap pass; new events get it on insert)
        from .services.correlation import backfill_ha_event_cameras

        with app.state.db.connection() as _c:
            fixed = backfill_ha_event_cameras(_c)
        if fixed:
            log.info("attached %s Home Assistant NVR events to their cameras", fixed)
    except Exception:  # noqa: BLE001 - never block the start
        log.exception("HA event camera backfill failed")


def ensure_push_server_id(app: FastAPI, settings: Settings, applied: list[int] | None) -> None:
    try:  # CR-W2-FOLLOWUPS-2441: the installation's opaque push id exists before the first GET /presence/config, so that read never writes
        from .db import get_setting
        from .services import mobile_push

        with app.state.db.connection(mode="read", label="push.server_id") as conn:
            present = bool(get_setting(conn, "push.server_id"))
        if not present:
            with app.state.db.connection(label="push.server_id") as conn:
                mobile_push.server_id(conn)
    except Exception:  # noqa: BLE001 - never block the start; the first read that needs the id still creates it
        log.exception("could not create the installation's push id")


def mark_fresh_install_onboarding(app: FastAPI, settings: Settings, applied: list[int] | None) -> None:
    """DOCS-ONBOARDING-2530 (T071): a FRESH installation - this start created the database, so the very first migration ran now - gets
    the first-run "getting started" checklist (`onboarding.enabled` = "true", stored once and only when no value is stored yet). An
    existing installation never runs migration 1 again, so it keeps the default ("false", today's behaviour) until an administrator
    switches the checklist on in Settings › Support. A developer / test backend (SW_DEV_USER) is left alone, so a fresh test database
    behaves like an existing installation unless a test switches the checklist on itself."""
    if 1 not in (applied or []) or settings.dev_user:
        return
    try:
        with app.state.db.connection(label="onboarding.fresh_install") as conn:
            conn.execute("INSERT OR IGNORE INTO settings(key, value) VALUES('onboarding.enabled', 'true')")
        log.info("fresh installation: the getting-started checklist is on (Settings › Support turns it off)")
    except Exception:  # noqa: BLE001 - never block the start; the checklist then stays off (the default) and can be switched on by hand
        log.exception("could not switch the getting-started checklist on for a fresh installation")


AfterMigrate = Callable[[FastAPI, Settings, "list[int] | None"], None]


def tell_place_deny(app: FastAPI, settings: Settings, applied: list[int] | None) -> None:
    """PLACE-DENY-NOTICE-2830: the first start of this version tells the administrators, once, from how many people a denied place takes devices by
    their area too (services/place_deny_notice.tell_after_upgrade); without any, nothing. Read only at every later start."""
    try:
        from .db import get_setting
        from .services import place_deny_notice, upgrade_origin

        with app.state.db.connection(mode="read", label="access.place_deny.check") as conn:
            if get_setting(conn, place_deny_notice.TOLD):
                return
        with app.state.db.connection(label="access.place_deny.tell") as conn:
            told = place_deny_notice.tell_after_upgrade(conn, upgrade_origin.older(conn, applied), dev_mode=bool(settings.dev_user))
        if told:
            log.info("permissions: the administrators were told about %s person(s) with a denied place", told)
    except Exception:  # noqa: BLE001 - never block the start; without the mark the next start tries again
        log.exception("could not tell the administrators about the denied places")


def tell_area_rule(app: FastAPI, settings: Settings, applied: list[int] | None) -> None:
    """AREA-RULE-NOTICE-2830: the first start of this version tells the administrators, once, to how many people the mark on the map opens devices
    whose area is denied to them (services/area_rule_notice.tell_after_upgrade); without any, nothing. Read only at every later start."""
    try:
        from .db import get_setting
        from .services import area_rule_notice, upgrade_origin

        with app.state.db.connection(mode="read", label="access.area_rule.check") as conn:
            if get_setting(conn, area_rule_notice.TOLD):
                return
        with app.state.db.connection(label="access.area_rule.tell") as conn:
            told = area_rule_notice.tell_after_upgrade(conn, upgrade_origin.older(conn, applied), dev_mode=bool(settings.dev_user))
        if told:
            log.info("permissions: the administrators were told about %s person(s) and the rule of the map", told)
    except Exception:  # noqa: BLE001 - never block the start; without the mark the next start tries again
        log.exception("could not tell the administrators about the rule of the map")


AFTER_MIGRATE: tuple[AfterMigrate, ...] = (
    keep_home_interface_defaults,
    move_classic_skin_once,
    load_mic_mode,
    ensure_migration_objects,
    ensure_shared_spaces_schema,
    ensure_tenants_privacy_schema,
    fill_tenants_number_watch,
    mark_uptime_rules,
    remember_release,  # before record_version: it reads the version that this one writes
    record_version,
    settle_update_run,
    note_release_restart,
    ensure_notify_policies,
    tell_mail_people,
    tell_alarm_pages,
    tell_place_deny,
    tell_area_rule,
    settle_bulk_device_actions,
    reconcile_switch_protection,
    backfill_ha_event_cameras,
    ensure_push_server_id,
    mark_fresh_install_onboarding,
)


def after_migrate(app: FastAPI, settings: Settings, applied: list[int] | None) -> None:
    """Every `AFTER_MIGRATE` step, in order, with the settings as they are at that moment (before the stored overlays)."""
    for step in AFTER_MIGRATE:
        step(app, settings, applied)


# ---------------------------------------------------------------------------------------------- wiring between the router includes

def messaging_uses(app: FastAPI, settings: Settings) -> None:
    from .services import temperature_whatsapp as _temperature_whatsapp  # noqa: F401 - TEMPREG-295: joins the messaging use registry at startup (gated by the module state), not when a temperature route first runs
    from .services import insights_delivery as _insights_delivery  # noqa: F401 - CR-INSIGHT215: its WhatsApp use joins the account mapping at startup (shown only while the delivery is on)
    from .services import shift_delivery as _shift_delivery  # noqa: F401 - SHIFT-AUTO-2670: the same for the shift summary that sends itself
    from .services import access_grants as _access_grants  # noqa: F401 - REGSTART-295: the "access" messaging use joins at import; import it at startup, not via whichever router or worker ran first
    from .services import local_reset as _local_reset  # noqa: F401 - REGSTART-295: the "identity" messaging use joins at import; it was imported only by the housekeeping step and the identity router
    from .services.tenants import wa as _tenants_wa  # noqa: F401 - TENANTS-WA-2690: the two residents' WhatsApp uses join the account mapping at startup (shown while the module is on)


def assetlinks_route(app: FastAPI, settings: Settings) -> None:
    from .routers import local_passkeys

    # the Android app's Digital Asset Links statement for passkeys in its WebView (404 unless the feature is on and an app is named)
    app.add_api_route("/.well-known/assetlinks.json", local_passkeys.assetlinks, methods=["GET"], include_in_schema=False)


def cast_sessions(app: FastAPI, settings: Settings) -> None:
    from .services import cast_sessions as cast_svc
    cast_svc.attach(app.state.db, settings)  # the relay's callbacks and the live tokens of open casts (an add-on restart keeps them)


def announcements(app: FastAPI, settings: Settings) -> None:
    from .services import announcements as announcements_svc
    from .services import announce_channel  # noqa: F401  (registers the `announce` notification channel)
    announcements_svc.attach(app.state.db, settings)  # a rule's announce action writes its log through this


def wa_recipient_guard(app: FastAPI, settings: Settings) -> None:
    from .services import wa_policy as wa_policy_svc
    from .services.tickets import channel_whatsapp as _wa_channel
    _wa_channel.set_recipient_guard(wa_policy_svc.make_guard(app.state.db))  # WAPACE-295: the WhatsApp recipient allow-list, for every sender


def tickets_public(app: FastAPI, settings: Settings) -> None:
    from .services.tickets.public_runtime import RUNTIME as tickets_public  # CR-038 S4: the module key and the public listener's wiring
    tickets_public.configure(settings, app.state.db)


def ha_bridge(app: FastAPI, settings: Settings) -> None:
    from .services import ha_bridge as ha_bridge_svc
    ha_bridge_svc.configure(settings.data_dir)  # HMACACT-295: the key set needs the data directory for a connection that does not know its database


def calendar_runtime(app: FastAPI, settings: Settings) -> None:
    from .services.calendar_sync import credentials as calendar_credentials
    from .services.calendar_sync import registry as calendar_registry
    calendar_credentials.RUNTIME.configure(app.state.db, settings.data_dir)  # CALCONNECT-2330: the real adapters read sealed credentials through it
    calendar_registry.install_builtin()  # iCal IN, Google, Microsoft; they run only for an authorised connection while the module is on


def tickets_messaging(app: FastAPI, settings: Settings) -> None:
    from .services.tickets.messaging import RUNTIME as tickets_messaging  # CR-038 S5b: the ticket message channel (outbox, inbound)
    tickets_messaging.configure(settings, app.state.db)


WIRING: dict[str, Callable[[FastAPI, Settings], None]] = {
    "messaging_uses": messaging_uses,
    "assetlinks_route": assetlinks_route,
    "cast_sessions": cast_sessions,
    "announcements": announcements,
    "wa_recipient_guard": wa_recipient_guard,
    "tickets_public": tickets_public,
    "ha_bridge": ha_bridge,
    "calendar_runtime": calendar_runtime,
    "tickets_messaging": tickets_messaging,
}
