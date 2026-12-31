"""BACKUP-NOT-INCLUDED-2820: what a project backup does not have, said by name.

A project archive is a list of tables (services/backup.py). What is not on that list used to be missing in silence: a restore on a new computer
succeeded, and only later somebody looked for the service requests. So every table that is not carried is named here once, under what a person would
look for (LOST), what is set up again by hand (AGAIN), or as the product's own work (INNER: caches, queues, counters; nobody misses them).

A new table has to be listed in `backup.py` or here: tests/test_backup_left_out_2820.py fails until it is.

`topics` says which of these have something in them on this installation. It goes into the archive (the manifest and TEXT_MEMBER, for whoever opens the
file), into the list of the backups and into the answer of a restore, always as codes; the words of the screen are in frontend/src/i18n/backup-left-out.ts."""
from __future__ import annotations

import sqlite3
from collections.abc import Collection, Iterable
from typing import Any

# ---------------------------------------------------------------- what a person would look for
LOST: dict[str, tuple[str, ...]] = {
    # the requests with their photos, conversations, costs, quotes and visits; the departments and the suppliers they are given to
    "tickets": (
        "tickets", "ticket_events", "ticket_assignments", "ticket_attachments", "ticket_categories", "ticket_departments", "ticket_department_members",
        "ticket_device_context", "ticket_priorities", "ticket_saved_views", "ticket_sequence", "ticket_sla_rules", "ticket_templates", "ticket_contacts",
        "ticket_contact_departments", "ticket_links", "ticket_link_access", "ticket_inbound", "ticket_cost_claims", "ticket_cost_decisions", "ticket_cost_files",
        "ticket_cost_revisions", "ticket_cost_revision_files", "ticket_owner_changes", "ticket_quotes", "ticket_quote_decisions", "ticket_rfqs", "ticket_rfq_awards",
        "ticket_rfq_award_terms", "ticket_rfq_events", "ticket_rfq_links", "ticket_rfq_messages", "ticket_rfq_vendors", "ticket_rfq_attachments",
        "ticket_rfq_attachment_refs", "ticket_rfq_vendor_files", "ticket_rfq_vendor_file_refs", "ticket_rfq_instalment_demands", "ticket_rfq_postponements",
        "ticket_map_elements", "ticket_org_locations", "ticket_portal_tech_requests", "ticket_rule_fires", "ticket_acceptance", "ticket_acceptance_settings",
        "ticket_visits", "ticket_budgets", "ticket_intake_blocks", "ticket_intake_drafts", "ticket_intake_feedback", "ticket_intake_known", "ticket_intake_lexicon",
        "ticket_intake_unlisted", "report_sticker_reports", "offline_ops", "offline_day_acks", "offline_round_points", "outbound_documents"),
    # the files of the maintenance tasks (the tasks themselves are carried) and what was read from them
    "maintenance_files": ("maint_files", "doc_extractions"),
    "calendars": (
        "cal_calendars", "cal_members", "cal_events", "cal_event_rooms", "cal_occurrences", "cal_approvals", "cal_attendees", "cal_attendee_policy", "cal_guest_details",
        "cal_feeds", "cal_connections", "cal_sync_bindings", "cal_sync_map"),
    "notices": ("notices", "notice_boards", "notice_board_items", "notice_slides", "notice_board_slides", "notice_reads", "announcements"),
    "rules": ("rules", "rule_alerts", "scenario_rules", "scenario_versions", "scenario_runs", "scenario_flags"),
    # the schedules and the automations are kept by the home system; Arx keeps who made them, the folders, the earlier versions and the removed ones
    "schedules": (
        "schedule_meta", "schedule_folders", "schedule_trash", "schedule_runs", "schedule_target_runs", "automation_meta", "automation_prefs", "automation_runs", "automation_trash",
        "automation_versions"),
    "elevators": ("infra_elevators", "infra_elevator_sensors", "infra_elevator_states", "infra_elevator_alerts", "infra_elevator_alert_settings"),
    "generator": (
        "generator_devices", "generator_roles", "generator_alert_types", "generator_alert_policies", "generator_severity_routing", "generator_alerts", "generator_mutes",
        "generator_samples", "generator_samples_5m", "generator_runs", "generator_run_log", "generator_fuel_events"),
    "temperature": (
        "infra_temp_units", "infra_temp_settings", "infra_temp_alert_settings", "infra_temp_samples", "infra_temp_samples_5m", "infra_temp_doors", "infra_temp_events",
        "infra_temp_defrost_learned", "infra_temp_tickets", "infra_temp_report_schedules", "infra_temp_report_sends"),
    "door_windows": (
        "door_window_rules", "door_window_rule_versions", "door_window_rule_doors", "door_window_periods", "door_window_calendar", "door_window_door_flags",
        "door_window_exclusions", "door_window_triggers", "door_window_occurrences", "door_window_trigger_log", "door_emergency_incidents", "door_emergency_doors",
        "door_emergency_attestation", "door_automation_fires"),
    "visitors": (
        "access_grants", "access_grant_closures", "access_grant_notices", "access_person_links", "access_pending_contacts", "access_arrival_flags", "access_visitor_invites",
        "access_visitor_entries", "access_station_entrance", "access_station_visitor_entrance", "access_station_permissions", "access_bulk_jobs", "wiskey_visit_links"),
    "intercom": ("intercom_calls", "intercom_messages", "intercom_message_optout", "intercom_consent", "intercom_consent_requests", "intercom_held_messages"),
    "incidents": ("incidents", "incident_steps", "incident_log", "incident_checklist", "incident_procedures"),
    "shift_history": (
        "shift_events", "shift_handover_events", "shift_team_handovers", "shift_handovers", "shift_handover_reads", "shift_deliveries", "shift_alerts", "shift_alert_people"),
    "saved_videos": ("export_jobs", "manual_recordings", "evidence_links", "evidence_link_files", "evidence_link_transfers", "evidence_link_events"),
    "walls": (
        "wall_profiles", "media_devices", "media_device_endpoints", "media_layouts", "media_link_rules", "media_group_presets",
        "camera_image_refs", "transit_stops"),
    "preferences": ("user_prefs", "push_prefs"),
    "home_mapping": (
        "home_area_links", "home_floor_links", "home_area_buildings", "home_mapping_state", "home_mapping_versions", "presence_building_sensors", "zone_count_map",
        "device_bulk_safe", "camera_links"),
    "emergency_contacts": ("emergency_contacts",),
    "event_history": (
        "events", "event_window_groups", "event_window_members", "frigate_reviews", "wiskey_door_events", "wiskey_event_gaps", "device_activity", "device_activity_gaps",
        "device_bulk_actions", "device_bulk_members", "ha_state_history", "ha_state_history_gaps", "presence_building_history", "mobile_presence_events",
        "zone_count_samples", "self_heal_events", "readiness_history", "readiness_attestations", "emergency_readiness_history"),
    "alerts": (
        "notifications", "notification_events", "notification_recipients", "notification_deliveries", "water_alert_events", "quiet_windows", "insights_report_sends", "maint_reminder_log"),
    "audit": ("audit_log", "nvr_changes", "ha_actions", "media_commands", "update_runs"),
    "bill_numbers": ("energy_bill_numbers",),
}
# not a table: the readings themselves, when only the daily sums were carried (`topics`)
METER_READINGS = "meter_readings"

# ---------------------------------------------------------------- what is set up again
AGAIN: dict[str, tuple[str, ...]] = {
    # the recorders, the mail, the messages, the copies outside, other systems. Some of them are kept in files: see ALWAYS
    "connections": (
        "recorder_connections", "frigate_profile_auto_setting", "bridge_keys", "bridge_rotations", "camera_stream_sources", "app_secrets", "backup_offbox_targets", "backup_offbox_secrets", "partner_clients", "partner_tokens",
        "partner_endpoints", "partner_ticket_links"),
    "phones": (
        "push_subscriptions", "push_vapid", "mobile_devices", "app_refresh_families", "app_refresh_tokens", "app_refresh_nonces", "app_refresh_device_keys",
        "app_refresh_attestations", "app_access_tokens", "app_web_sessions", "app_session_codes", "offline_devices", "tenant_devices", "tenant_device_tokens",
        "tenant_app_seen", "tenant_building_links", "tenant_join_codes", "tenant_committee_devices"),
    "sign_in": (
        "auth_totp", "auth_totp_policy", "auth_factor_policy", "auth_factor_resets", "auth_mfa_seen", "auth_recovery_codes", "auth_webauthn_credentials", "auth_device_keys",
        "auth_local_sessions", "auth_local_links", "remote_access_users", "ha_managed_users", "arx_system_admins"),
    "alarm_codes": ("alarm_panel_codes", "alarm_user_policy"),
    "access_control": (
        "wiskey_station_credentials", "wiskey_station_people", "wiskey_relay_map", "wiskey_relay_map_stations", "wiskey_relay_map_exports",
        "wiskey_feature_registry", "wiskey_access_review_decisions", "wiskey_conflict_reviews"),
}
# Rows that Arx writes by itself (what every installation starts with, a policy, where a module stands): no sign that the thing is in use. Such a table is
# in its topic, and another table of the topic says whether there is something to miss.
NO_SIGN = (
    "ticket_departments", "ticket_priorities", "ticket_sequence", "ticket_sla_rules", "ticket_acceptance_settings", "ticket_requests",
    "ticket_intake_known", "ticket_intake_lexicon", "ticket_intake_unlisted", "wiskey_feature_registry", "home_mapping_state", "infra_temp_settings",
    "infra_temp_alert_settings", "infra_elevator_alert_settings", "generator_alert_types", "generator_alert_policies", "generator_severity_routing",
    "scenario_flags", "push_vapid", "auth_totp_policy", "auth_factor_policy", "auth_mfa_seen", "auth_local_sessions")
ALWAYS = ("connections",)  # the mail password and the message accounts are files, so no table tells whether they are there

# ---------------------------------------------------------------- the product's own work: read again, counted again, or finished
INNER: tuple[str, ...] = (
    "schema_migrations", "cache_versions", "block_counters", "events_facet_days", "schedule_cache", "transit_cache", "plan_bake_jobs",
    "plan_skin_controls", "plan_skin_renders",  # what a drawing of a plan was asked with; the finished pictures are carried
    # what the home system says, read again at the first connection
    "ha_areas", "ha_floors", "ha_devices", "ha_entities", "ha_labels", "ha_label_sync", "ha_area_labels", "ha_users", "ha_config_items",
    # requests that were being carried out, and answers kept for a repeated one
    "schedule_ops", "automation_ops", "intercom_write_ops", "ticket_requests", "tenant_gate_requests", "partner_idempotency", "door_path_conversions",
    "door_emergency_confirmations", "door_window_engine", "wiskey_fence_intents", "wiskey_feature_intents", "wiskey_schedule_reads", "wiskey_template_jobs",
    "wiskey_validation_runs", "wiskey_validation_results", "wiskey_capacity_samples", "wiskey_event_seen", "wiskey_event_cursors",
    # queues
    "notify_outbox", "ticket_outbox", "partner_outbox", "mobile_push_messages", "cal_notices", "cal_attendee_notices", "shift_delivery_sends", "messaging_send_ledger",
    "wa_pacing_counter", "wa_pacing_lease", "wa_pacing_state", "wa_pacing_wait", "access_code_sends",
    # links, codes and sessions that end by themselves within days
    "ticket_link_codes", "ticket_link_failures", "ticket_link_redeems", "ticket_link_sessions", "ticket_rfq_link_codes", "ticket_rfq_link_failures",
    "ticket_rfq_link_redeems", "ticket_rfq_link_sessions", "ticket_phone_verifications", "ticket_portal_codes", "ticket_portal_sessions", "tenant_pair_attempts",
    "notify_action_tokens", "notify_known_devices", "auth_local_failures", "auth_local_reset_codes", "auth_local_reset_sends", "auth_totp_failures", "alarm_lockouts",
    "remote_revoked_chains", "remote_sign_ins", "remote_token_uses", "csp_reports", "capture_leases", "capture_lease_stream", "cast_sessions", "support_windows",
    # where a watch stands now, and records of what was sent
    "scenario_leaf_state", "infra_temp_defrost_state", "infra_temp_insights", "generator_log_state", "water_alert_state", "self_heal_cameras", "frigate_sync_state",
    "frigate_first_write", "frigate_native_objects", "frigate_profile_auto", "report_sticker_rings", "tenant_activity_retention", "tenant_inquiry_photo_refusals",
    "fleet_report_log",
    "partner_deliveries", "backup_offbox_runs",
)

CODES: tuple[str, ...] = (*LOST, METER_READINGS, *AGAIN)
_TOPICS = {**LOST, **AGAIN}


def topics(conn: sqlite3.Connection, carried: Collection[str] = (), *, energy_history: bool = False, water_history: bool = False) -> list[str]:
    """The codes, in the order of CODES, that have something here which a backup leaves out. `carried`: tables this one archive has beyond the usual
    (the audit log and the events, when they were asked for)."""
    here = {r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type = 'table'").fetchall()}

    def any_row(tables: Iterable[str]) -> bool:
        return any(t in here and t not in NO_SIGN and t not in carried
                   and conn.execute(f"SELECT 1 FROM {t} LIMIT 1").fetchone() is not None for t in tables)

    readings = (() if energy_history else ("energy_meters",)) + (() if water_history else ("water_meters",))
    return [c for c in CODES if c in ALWAYS or any_row(readings if c == METER_READINGS else _TOPICS[c])]


def said(manifest: dict[str, Any]) -> list[str] | None:
    """The codes an archive says of itself; None for one that was made before they were written (or says something else)."""
    v = manifest.get("not_included")
    return [c for c in CODES if c in v] if isinstance(v, list) else None


# ---------------------------------------------------------------- the same in words, inside the archive
TEXT_MEMBER = "not-included.txt"
WORDS: dict[str, tuple[str, str]] = {
    "tickets": ("קריאות שירות, עם התמונות, העלויות והספקים", "Service requests, with their photos, costs and suppliers"),
    "maintenance_files": ("קבצים של משימות תחזוקה (המשימות עצמן נכללות)", "Files of maintenance tasks (the tasks themselves are included)"),
    "calendars": ("יומנים ופגישות", "Calendars and meetings"),
    "notices": ("הודעות ולוחות מודעות", "Notices and notice boards"),
    "rules": ("תרחישים וכללים", "Scenarios and rules"),
    "schedules": ("תיקיות, גרסאות קודמות והיסטוריה של לוחות זמנים ואוטומציות", "Folders, earlier versions and history of schedules and automations"),
    "elevators": ("מעליות וההיסטוריה שלהן", "Elevators and their history"),
    "generator": ("גנרטור וההיסטוריה שלו", "The generator and its history"),
    "temperature": ("יחידות טמפרטורה וההיסטוריה שלהן", "Temperature units and their history"),
    "door_windows": ("חלונות זמן לדלתות ופתיחות חירום", "Door time windows and emergency openings"),
    "visitors": ("מבקרים והרשאות כניסה זמניות", "Visitors and temporary entry permissions"),
    "intercom": ("שיחות והודעות של עמדות הכניסה, וגם מי שביקש לא לקבל הודעות", "Calls and messages of the entrance stations, and who asked not to receive messages"),
    "incidents": ("אירועי חירום ונהלים", "Incidents and procedures"),
    "shift_history": ("אירועי משמרת ומסירות משמרת (הצוותים והסידור נכללים)", "Shift events and handovers (the teams and the plan are included)"),
    "saved_videos": ("קטעי וידאו שנשמרו, גם של תיקי חקירה", "Saved video clips, those of investigation cases too"),
    "walls": ("מסכי קיר ונגנים", "Wall screens and players"),
    "preferences": ("העדפות אישיות של המשתמשים", "Personal preferences of the users"),
    "home_mapping": ("שיוך של חדרים וחיישנים לקומות", "Which rooms and sensors belong to which floor"),
    "emergency_contacts": ("אנשי קשר לחירום", "Emergency contacts"),
    "event_history": ("אירועים והיסטוריה של מצלמות, דלתות ומכשירים", "Events and history of cameras, doors and devices"),
    "alerts": ("התראות שכבר נשלחו", "Alerts that were already sent"),
    "audit": ("יומן הפעולות", "The activity log"),
    "bill_numbers": ("רשימת מספרי החשבון שכבר נוצלו (החשבונות עצמם נכללים)", "The list of bill numbers already used (the bills themselves are included)"),
    METER_READINGS: ("הקריאות המלאות של המונים (הסיכומים היומיים נכללים)", "The full meter readings (the daily sums are included)"),
    "connections": ("סיסמאות וחיבורים: מקליטים, דואר, וואטסאפ, עותקים מחוץ למכונה ומערכות אחרות",
                    "Passwords and connections: recorders, mail, WhatsApp, copies outside this machine and other systems"),
    "phones": ("צימוד של טלפונים, גם של דיירים", "Paired phones, the residents' too"),
    "sign_in": ("אישור כניסה נוסף וגישה מרחוק של משתמשים", "Users' second sign-in step and remote access"),
    "alarm_codes": ("קודים של מערכת האזעקה", "Alarm system codes"),
    "access_control": ("החיבור לבקרת הכניסה", "The connection to the access control"),
}
_TITLES = (("לא נכלל בגיבוי הזה:", "אחרי שחזור במחשב חדש מגדירים מחדש:"), ("Not included in this backup:", "After a restore on a new computer, set up again:"))


def text(codes: Collection[str], with_files: bool = True) -> str:
    """What stands in the archive for whoever opens it, in Hebrew and in English."""
    parts = []
    for lang, (lost, again) in enumerate(_TITLES):
        no_files = [] if with_files else [("הקבצים: תוכניות, תמונות ומסמכים", "The files: plans, pictures and documents")[lang]]
        first = no_files + [WORDS[c][lang] for c in CODES if c in codes and c not in AGAIN]
        then = [WORDS[c][lang] for c in AGAIN if c in codes]
        parts += [f"{title}\n" + "".join(f"- {line}\n" for line in lines) for title, lines in ((lost, first), (again, then)) if lines]
    return "\n".join(parts)
