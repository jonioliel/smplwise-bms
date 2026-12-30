#!/usr/bin/env python3
"""Write the TypeScript types of the modelled API answers (code review 07:F8 step 2, MASTER_PLAN 3.6).

    python scripts/gen_wire_types.py           # rewrite frontend/src/api/generated/*.ts
    python scripts/gen_wire_types.py --check   # exit 1 when a committed file is not what the backend models give

Every route of a FAMILY router that declares a response model (`smplwise/wire`, `@router.get(path, **wire(Model))`) contributes its
model; the JSON schema of the models (serialisation mode: a key with a default may be absent) is turned into `export interface`
declarations, plus one map `<Family>Routes` from `'METHOD /api/v1/path'` to the answer type. The frontend's API modules import these
types instead of writing the wire shapes by hand, so `tsc` fails when a response changes and the client was not adapted.

Step 1 of the finding (`frontend/scripts/api-client-check.mjs`) checks that every client PATH exists; this file checks the SHAPES.
The backend tests `tests/test_wire_consumption_2450.py`, `tests/test_wire_routers_b_2450.py`, `tests/test_wire_routers_c_2470.py`, `..._d_2470.py` and `..._e_2480.py` run `--check`, so a model change without the regenerated file fails the gate.
No application start, no database: the router modules are imported and their route tables read."""
from __future__ import annotations

import argparse
import importlib
import json
import re
import sys
import types
import typing
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
BACKEND = ROOT / "smplwise_vms" / "backend"
OUT_DIR = ROOT / "frontend" / "src" / "api" / "generated"
PREFIX = "/api/v1"

# family -> (output file, router modules). One file per family keeps a frontend module's import small and its diff readable.
FAMILIES: dict[str, tuple[str, tuple[str, ...]]] = {
    "Consumption": ("wire-consumption.ts", ("energy_control", "energy_virtual", "energy_connect", "energy_meters", "energy_billing", "water", "water_billing")),
    # CR-RESPONSE-MODELS-B-2450: the routers whose SQL moved in CR-ROUTER-SQL-2450, one file per router
    "Events": ("wire-events.ts", ("events",)),
    "Catalog": ("wire-catalog.ts", ("catalog",)),
    "HomeMapping": ("wire-home-mapping.ts", ("home_mapping",)),
    "FloorSubAreas": ("wire-floor-sub-areas.ts", ("floor_sub_areas",)),
    "PlaceNames": ("wire-place-names.ts", ("place_names",)),
    "HaUsers": ("wire-ha-users.ts", ("ha_users",)),
    "Cases": ("wire-cases.ts", ("cases",)),
    "LocalIdentity": ("wire-local-identity.ts", ("local_identity",)),
    "Temperature": ("wire-temperature.ts", ("temperature",)),
    "CalendarSync": ("wire-calendar-sync.ts", ("calendar_sync",)),
    "Wall": ("wire-wall.ts", ("wall",)),
    "Plans": ("wire-plans.ts", ("plans",)),
    "Alarm": ("wire-alarm.ts", ("alarm",)),
    "Anchors": ("wire-anchors.ts", ("anchors",)),
    "AccessGroups": ("wire-access-groups.ts", ("access_groups",)),
    "Elevators": ("wire-elevators.ts", ("elevators",)),
    "Zones": ("wire-zones.ts", ("zones",)),
    "Cameras": ("wire-cameras.ts", ("cameras",)),
    # CR-RESPONSE-MODELS-C-2470: the routers whose SQL moved in CR-ROUTER-SQL-B-2450, one file per router
    "CalendarFeeds": ("wire-calendar-feeds.ts", ("calendar_feeds",)),
    "DoorWindows": ("wire-door-windows.ts", ("door_windows",)),
    "Frigate": ("wire-frigate.ts", ("frigate",)),
    "Devices": ("wire-devices.ts", ("devices",)),
    "Generator": ("wire-generator.ts", ("generator",)),
    "Doors": ("wire-doors.ts", ("doors",)),
    "Rules": ("wire-rules.ts", ("rules",)),
    "Notices": ("wire-notices.ts", ("notices",)),
    "TicketsCosts": ("wire-tickets-costs.ts", ("tickets_costs",)),
    "Views": ("wire-views.ts", ("views",)),
    "AccessCustomRoles": ("wire-access-custom-roles.ts", ("access_custom_roles",)),
    "PageAccess": ("wire-page-access.ts", ("page_access",)),  # PAGE-ACCESS-2770
    "Recorders": ("wire-recorders.ts", ("recorders",)),
    "Calendar": ("wire-calendar.ts", ("calendar",)),
    "Notifications": ("wire-notifications.ts", ("notifications",)),
    "CameraDiscovery": ("wire-camera-discovery.ts", ("camera_discovery",)),  # ONVIF-API-2500
    # RFQ-FIX6-2580 (R6RA-01): only `GET /tickets/rfqs/counts` is modelled so far; the other routes stay on the ratchet
    "TicketsRfq": ("wire-tickets-rfq.ts", ("tickets_rfq",)),
    # DANGER-SETTINGS-2820: only `tickets/intake/urgent-types`; the other routes stay on the ratchet
    "TicketsIntake": ("wire-tickets-intake.ts", ("tickets_intake",)),
    # REPORT-STICKER-2820: only `maintenance/stickers`; the other routes stay on the ratchet
    "Maintenance": ("wire-maintenance.ts", ("maintenance",)),
    # MONTHLY-REPORT-EMAIL-2650: the building report's delivery card (GET/PUT delivery, the test send, the month retry); the other routes stay on the ratchet
    "Insights": ("wire-insights.ts", ("insights",)),
    # LOST-EDITS-REST-B-2830: only `PATCH presence/settings`; the other routes stay on the ratchet
    "Presence": ("wire-presence.ts", ("presence",)),
}

IDENT = re.compile(r"^[A-Za-z_$][A-Za-z0-9_$]*$")

# CR-RESPONSE-MODELS-D-2470: the small routers whose SQL moved in CR-ROUTER-SQL-C-2450, one file per router. Kept as its own block
# (merged into FAMILIES below) so the parallel batch-B row's block above merges without a conflict. A router listed here before its
# models exist writes no file (see main); tests/test_wire_routers_d_2470.py checks every listed router that has a wire module.
FAMILIES_D: dict[str, tuple[str, tuple[str, ...]]] = {
    "AccessAudit": ("wire-access-audit.ts", ("access_audit",)),
    "AccessBindings": ("wire-access-bindings.ts", ("access_bindings",)),
    "AccessControlCapture": ("wire-access-control-capture.ts", ("access_control_capture",)),
    "AccessControlDiag": ("wire-access-control-diag.ts", ("access_control_diag",)),
    "AccessControlDoor": ("wire-access-control-door.ts", ("access_control_door",)),
    "AccessControlDoorTech": ("wire-access-control-door-tech.ts", ("access_control_door_tech",)),
    "AccessControlOps": ("wire-access-control-ops.ts", ("access_control_ops",)),
    "AccessControlPeople": ("wire-access-control-people.ts", ("access_control_people",)),
    "AccessControlProfiles": ("wire-access-control-profiles.ts", ("access_control_profiles",)),
    "AccessControlScheduleReads": ("wire-access-control-schedule-reads.ts", ("access_control_schedule_reads",)),  # WISKEY-SCHED-READS-2520
    "AccessControlScheduleExecution": ("wire-access-control-schedule-execution.ts", ("access_control_schedule_execution",)),  # WISKEY-A2-EXEC-2530
    "AccessControlStationOps": ("wire-access-control-station-ops.ts", ("access_control_station_ops",)),
    "AccessControlStationPeople": ("wire-access-control-station-people.ts", ("access_control_station_people",)),
    "AccessControlSystemStatus": ("wire-access-control-system-status.ts", ("access_control_system_status",)),  # WISKEY-RESYNC-2520
    "AccessControlStationCaps": ("wire-access-control-station-caps.ts", ("access_control_station_caps",)),  # STATION-CAPS-2600
    "AccessControlTriage": ("wire-access-control-triage.ts", ("access_control_triage",)),
    "AccessControlWaQueue": ("wire-access-control-wa-queue.ts", ("access_control_wa_queue",)),
    "AccessDirectory": ("wire-access-directory.ts", ("access_directory",)),
    "AccessGrants": ("wire-access-grants.ts", ("access_grants",)),
    "AccessRoles": ("wire-access-roles.ts", ("access_roles",)),
    "Announcements": ("wire-announcements.ts", ("announcements",)),
    "AppBrand": ("wire-app-brand.ts", ("app_brand",)),
    "AppRefresh": ("wire-app-refresh.ts", ("app_refresh",)),
    "AppSecrets": ("wire-app-secrets.ts", ("app_secrets",)),
    "AutomationBlueprints": ("wire-automation-blueprints.ts", ("automation_blueprints",)),
    "AutomationExt": ("wire-automation-ext.ts", ("automation_ext",)),
    "CalendarAttendees": ("wire-calendar-attendees.ts", ("calendar_attendees",)),
    "CameraImageHealth": ("wire-camera-image-health.ts", ("camera_image_health",)),
    "CameraSuggest": ("wire-camera-suggest.ts", ("camera_suggest",)),
    "RecordingProof": ("wire-recording-proof.ts", ("recording_proof", "recording_certificate")),  # RECORDING-PROOF-2640, RECORDING-CERT-2650
    "DeviceKeys": ("wire-device-keys.ts", ("device_keys",)),  # MFA-DEVICEKEY-2490
    "DeviceLayouts": ("wire-device-layouts.ts", ("device_layouts",)),
    "PushApproval": ("wire-push-approval.ts", ("push_approval",)),  # MFA-T095-REST-2530
    "DoorAutomations": ("wire-door-automations.ts", ("door_automations",)),
    "Exports": ("wire-exports.ts", ("exports",)),
    "Fleet": ("wire-fleet.ts", ("fleet",)),
    "FloorImages": ("wire-floor-images.ts", ("floor_images",)),
    "Frames": ("wire-frames.ts", ("frames",)),
    "FrigateControl": ("wire-frigate-control.ts", ("frigate_control",)),
    "Health": ("wire-health.ts", ("health",)),
    "HomeGaps": ("wire-home-gaps.ts", ("home_gaps",)),
    "Unmapped": ("wire-unmapped.ts", ("setup",)),  # UNMAPPED-2610: the found-but-not-mapped routes of routers/setup.py
    "SiteHandover": ("wire-site-handover.ts", ("site_handover",)),  # SITE-HANDOVER-2640: the handover report and the equipment register
    "HomeInterface": ("wire-home-interface.ts", ("home_interface",)),
    "HomeV3": ("wire-home-v3.ts", ("home_v3",)),
    "HomeWallEvents": ("wire-home-wall-events.ts", ("home_wall_events",)),
    "Incidents": ("wire-incidents.ts", ("incidents",)),
    "IncidentStats": ("wire-incident-stats.ts", ("incident_stats",)),  # ALARM-STATS-2670: the statistics of the live incidents
    "LocalPasskeys": ("wire-local-passkeys.ts", ("local_passkeys",)),
    "SupportWindow": ("wire-support-window.ts", ("support_window",)),  # SUPPORT-WINDOW-2670
    "Me": ("wire-me.ts", ("me",)),
    "Media": ("wire-media.ts", ("media",)),
    "MessagingAccounts": ("wire-messaging-accounts.ts", ("messaging_accounts",)),
    "NvrPrivacy": ("wire-nvr-privacy.ts", ("nvr_privacy",)),
    "NvrWrite": ("wire-nvr-write.ts", ("nvr_write",)),
    "RecorderReboot": ("wire-recorder-reboot.ts", ("recorder_reboot",)),  # BULK-REBOOT-2631: bulk camera reboot / recorder reboot
    "SelfHeal": ("wire-self-heal.ts", ("self_heal",)),  # SELF-HEAL-2660: self-healing cameras (policy, history, one camera)
    "Occupancy": ("wire-occupancy.ts", ("occupancy",)),
    "OfflineField": ("wire-offline-field.ts", ("offline_field",)),
    "Partner": ("wire-partner.ts", ("partner",)),
    "PlanAreaLinks": ("wire-plan-area-links.ts", ("plan_area_links",)),
    "PlanCatalog": ("wire-plan-catalog.ts", ("plan_catalog",)),
    "PlanGeometry": ("wire-plan-geometry.ts", ("plan_geometry",)),
    "PlanPackage": ("wire-plan-package.ts", ("plan_package",)),
    "Playback": ("wire-playback.ts", ("playback",)),
    "PlaybackGroups": ("wire-playback-groups.ts", ("playback_groups",)),
    "PopupLayout": ("wire-popup-layout.ts", ("popup_layout",)),
    "Push": ("wire-push.ts", ("push",)),
    "Recordings": ("wire-recordings.ts", ("recordings",)),
    "SecondFactor": ("wire-second-factor.ts", ("second_factor",)),
    "AccessTokens": ("wire-access-tokens.ts", ("access_tokens",)),  # MFA-TOKENS-2490: the user's own token list
    "FactorPolicy": ("wire-factor-policy.ts", ("factor_policy",)),  # MFA-POLICY-2490: the sign-in factor policy and its compliance view
    "UserFactors": ("wire-user-factors.ts", ("user_factors",)),  # MFA-SCREENS-2510: one user's factors (the user drawer)
    "Skins": ("wire-skins.ts", ("skins",)),
    "Storage": ("wire-storage.ts", ("storage",)),
    "TicketsAdminSettings": ("wire-tickets-admin-settings.ts", ("tickets_admin_settings",)),
    "Transit": ("wire-transit.ts", ("transit",)),
    "ViewingReport": ("wire-viewing-report.ts", ("viewing_report",)),  # VIEWING-REPORT-2640: the camera viewing report
}
FAMILIES.update(FAMILIES_D)

# ADR-019 Step 0 (item 1): models no route answers with, written as types only (no `<Family>Routes` map): output file -> (module, attribute
# holding the tuple of models, in their order). The error envelope is built as a dict by the handlers; its models exist for these types.
NON_ROUTE: dict[str, tuple[str, str]] = {
    "wire-errors.ts": ("smplwise.wire.errors", "MODELS"),
    # TENANTS-GATE-2690: the residents' gate answers (its own inner app, no operator router) - the residents' page and app read them
    "wire-tenants-resident.ts": ("smplwise.wire.tenants_resident", "MODELS"),
}
# RESPONSE-MODELS-E-2480: every other router module, one generated file each (tests/test_wire_routers_e_2480.py checks the block; the
# ratchet scripts/wire_ratchet.py counts what is still unmodelled across the whole application). Kept as its own block like FAMILIES_D.
FAMILIES_E: dict[str, tuple[str, tuple[str, ...]]] = {
    "AccessControlMessaging": ("wire-access-control-messaging.ts", ("access_control_messaging",)),
    "AccessControlReads": ("wire-access-control-reads.ts", ("access_control_reads",)),
    "AccessControlWrites": ("wire-access-control-writes.ts", ("access_control_writes",)),
    "AccessStationPermissions": ("wire-access-station-permissions.ts", ("access_station_permissions",)),
    "AccessWiskeyVisits": ("wire-access-wiskey-visits.ts", ("access_wiskey_visits",)),
    "Automations": ("wire-automations.ts", ("automations",)),
    "ScheduleTargets": ("wire-schedule-targets.ts", ("schedule_targets",)),  # SCHEDULE-AREA-TARGET-2850
    "Backup": ("wire-backup.ts", ("backup", "backup_uploads")),
    "Brand": ("wire-brand.ts", ("brand",)),
    "BridgeKey": ("wire-bridge-key.ts", ("bridge_key",)),
    "BuildingPresence": ("wire-building-presence.ts", ("building_presence",)),
    "BulkPeople": ("wire-bulk-people.ts", ("bulk_people",)),
    "CameraSources": ("wire-camera-sources.ts", ("camera_sources",)),
    "CaptureLease": ("wire-capture-lease.ts", ("capture_lease",)),
    "Cast": ("wire-cast.ts", ("cast",)),
    "EvidenceLinks": ("wire-evidence-links.ts", ("evidence_links",)),  # EVIDENCE-LINK-2680: the sender's side
    "Ha": ("wire-ha.ts", ("ha",)),
    "IntercomCalls": ("wire-intercom-calls.ts", ("intercom_calls",)),
    "IntercomListen": ("wire-intercom-listen.ts", ("intercom_listen",)),
    "IntercomMedia": ("wire-intercom-media.ts", ("intercom_media",)),
    "Quiet": ("wire-quiet.ts", ("quiet",)),
    "Settings": ("wire-settings.ts", ("settings",)),
    "ShiftEvents": ("wire-shift-events.ts", ("shift_events",)),  # SHIFT-ROSTER-2820: the events and the end of a shift
    "ShiftHandover": ("wire-shift-handover.ts", ("shift_handover",)),  # SHIFT-HANDOVER-2640: write, acknowledge, history, settings
    "ShiftAlert": ("wire-shift-alert.ts", ("shift_alerts",)),  # SHIFT-ALERT-2820: an alert to the whole shift
    "ShiftRoster": ("wire-shift-roster.ts", ("shift_roster",)),  # SHIFT-ROSTER-2820: the shift area
    "ShiftTasks": ("wire-shift-tasks.ts", ("shift_tasks",)),  # SHIFT-MAINTENANCE-2820: the person on shift does the tasks of the team
    "ShiftSummary": ("wire-shift-summary.ts", ("shift_summary",)),  # SHIFT-HANDOVER-2640: the CR-SHIFT114 summary, now read by a screen
    "CustomerParts": ("wire-customer-parts.ts", ("customer_parts",)),  # CUSTOMER-CARD-2780: what other modules keep about a customer
    "CustomerResidentView": ("wire-customer-resident-view.ts", ("customer_resident_view",)),  # CUSTOMER-CARD-RESIDENT-VIEW-2810: what the app shows his people
    "CustomerDoors": ("wire-customer-doors.ts", ("customer_doors",)),  # CUSTOMER-TWO-DOORS-2780: what the creation form shows before it saves
    "Customers": ("wire-customers.ts", ("customers",)),  # CUSTOMER-CARD-2780: one customer behind the bills, the units and the residents
    "CustomerTurnover": ("wire-customer-turnover.ts", ("customer_turnover",)),  # CUSTOMER-TURNOVER-2780: a unit passes to the next customer
    "Tenants": ("wire-tenants.ts", ("tenants",)),  # TENANTS-CORE-2690: Tenant Relations - settings, summary, building picture, resident cards
    "TenantsStructure": ("wire-tenants-structure.ts", ("tenants_structure",)),  # TENANTS-STRUCT-2690: the structure editor and the file import
    "TenantsUnitTypes": ("wire-tenants-unit-types.ts", ("tenants_unit_types",)),  # UNIT-TYPES-2780: the unit types, the change of many units
    "TenantsResidents": ("wire-tenants-residents.ts", ("tenants_residents",)),  # TENANTS-RESIDENTS-2690: the residents screen's reads
    "ResidentBills": ("wire-resident-bills.ts", ("resident_bills",)),  # RESIDENT-BILLS-2790: the reports residents sent, for whoever keeps the bills
    "TenantsGate": ("wire-tenants-gate.ts", ("tenants_devices",)),  # TENANTS-GATE-2690: residents' paired phones, pairing state, residents' link
    "TenantsMessages": ("wire-tenants-messages.ts", ("tenants_messages",)),  # TENANTS-MSG-2690: messages to residents
    "TenantsDocuments": ("wire-tenants-documents.ts", ("tenants_documents",)),  # TENANT-DOCUMENTS-2820: documents for the residents
    "TenantsLink": ("wire-tenants-link.ts", ("tenants_link",)),  # TENANTS-LINK-2690: the app link, the release offer, sending the link
    "TenantsInquiries": ("wire-tenants-inquiries.ts", ("tenants_inquiries",)),  # TENANTS-INBOX-2690: residents' inquiries, conversation, canned replies
    "TenantsPayments": ("wire-tenants-payments.ts", ("tenants_payments",)),  # TENANTS-PAY-2690: payment demands, unit rows, the building picture
    "TenantsFile": ("wire-tenants-file.ts", ("tenants_file",)),  # TENANTS-FILE-2690: the resident file and the apartment file
    "TenantsPrivacy": ("wire-tenants-privacy.ts", ("tenants_privacy",)),  # TENANTS-PRIVACY-2690: privacy requests, erasure, the retention view
    "TenantsCommittee": ("wire-tenants-committee.ts", ("tenants_committee",)),  # TENANTS-COMMITTEE-SCREEN-2740: committee membership and phones
    "TenantsCommitteeItems": ("wire-tenants-committee-items.ts", ("tenants_committee_items",)),  # TENANTS-COMMITTEE-SCHEDULES-2740: exposed values
    "VideoServices": ("wire-video-services.ts", ("video_services",)),  # RELEASE-2590-ALL: the WEBRTC-REACH-2590 route
    "WiskeyInstallerClock": ("wire-wiskey-installer-clock.ts", ("wiskey_installer_clock",)),
    "WiskeyInstallerLifecycle": ("wire-wiskey-installer-lifecycle.ts", ("wiskey_installer_lifecycle",)),
    "WiskeyInstallerPlatform": ("wire-wiskey-installer-platform.ts", ("wiskey_installer_platform",)),
    "WiskeyInstallerTechnical": ("wire-wiskey-installer-technical.ts", ("wiskey_installer_technical",)),
    "WiskeyLineage": ("wire-wiskey-lineage.ts", ("wiskey_lineage",)),
    "WiskeyManaged": ("wire-wiskey-managed.ts", ("wiskey_managed",)),
    "WiskeyPackage": ("wire-wiskey-package.ts", ("wiskey_package",)),  # WISKEY-PKG-2590
    "WiskeyPairing": ("wire-wiskey-pairing.ts", ("wiskey_pairing",)),
    "WiskeyRelayMap": ("wire-wiskey-relay-map.ts", ("wiskey_relay_map",)),
    "WiskeySwitches": ("wire-wiskey-switches.ts", ("wiskey_switches",)),
    "WiskeyValidation": ("wire-wiskey-validation.ts", ("wiskey_validation",)),
}
FAMILIES.update(FAMILIES_E)


def wire_models(response_model: Any) -> tuple[type, ...]:
    """The WireModel classes of a route's response model: the model, or the members of a union of models; () for anything else."""
    from smplwise.wire import WireModel

    if typing.get_origin(response_model) is typing.Annotated:  # wire.tagged(): a union discriminated on a literal field
        response_model = typing.get_args(response_model)[0]
    union = isinstance(response_model, types.UnionType) or typing.get_origin(response_model) is typing.Union
    members = typing.get_args(response_model) if union else (response_model,)
    if members and all(isinstance(m, type) and issubclass(m, WireModel) for m in members):
        return tuple(members)
    return ()


# CR-RESPONSE-MODELS-C-2470: a router module's second APIRouter whose routes are part of the same family (routers/calendar.py answers its
# module state and settings on `open_router`, outside the module gate). Read after `router`, in this order.
EXTRA_ROUTERS = ("open_router",)


def module_routes(mod: Any) -> list[Any]:
    """The routes of a router module: `router`, then the extra routers it has (EXTRA_ROUTERS)."""
    out = list(mod.router.routes)
    for attr in EXTRA_ROUTERS:
        extra = getattr(mod, attr, None)
        if extra is not None:
            out += list(extra.routes)
    return out


def _routes(modules: tuple[str, ...]) -> list[tuple[str, str, tuple[type, ...]]]:
    from fastapi.routing import APIRoute

    out: list[tuple[str, str, tuple[type, ...]]] = []
    for name in modules:
        mod = importlib.import_module(f"smplwise.routers.{name}")
        for r in module_routes(mod):
            if not isinstance(r, APIRoute):
                continue
            models = wire_models(r.response_model)
            for extra in (r.responses or {}).values():  # other answers of the route (a JSONResponse it returns itself), documented with `responses=`
                models += tuple(m for m in wire_models((extra or {}).get("model")) if m not in models)
            if models:
                for m in sorted(r.methods - {"HEAD", "OPTIONS"}):
                    out.append((m, PREFIX + r.path, models))
    return out


def _lit(v: Any) -> str:
    return json.dumps(v, ensure_ascii=False)


def _key(k: str) -> str:
    return k if IDENT.match(k) else _lit(k)


def _union(parts: list[str]) -> str:
    seen: list[str] = []
    for p in parts:
        if p not in seen:
            seen.append(p)
    if "unknown" in seen:
        return "unknown"
    return " | ".join(seen)


def _ts(s: dict[str, Any] | bool, indent: str) -> str:
    """A TypeScript type for one JSON schema node."""
    if s is True or s == {}:
        return "unknown"
    assert isinstance(s, dict)
    if "$ref" in s:
        return s["$ref"].rsplit("/", 1)[-1]
    if "const" in s:
        return _lit(s["const"])
    if "enum" in s:
        # RESPONSE-MODELS-E-2480: sorted - typing caches Literal[...] by its (unordered) set of values, so Literal["auto", "manual"]
        # can come back as an earlier module's Literal["manual", "auto"]: the order depended on what the process imported first
        return _union(sorted(_lit(v) for v in s["enum"]))
    for key in ("anyOf", "oneOf"):
        if key in s:
            return _union([_ts(x, indent) for x in s[key]])
    if "allOf" in s and len(s["allOf"]) == 1:
        return _ts(s["allOf"][0], indent)
    t = s.get("type")
    if isinstance(t, list):
        return _union([_ts({**s, "type": x}, indent) for x in t])
    if t == "string":
        return "string"
    if t in ("integer", "number"):
        return "number"
    if t == "boolean":
        return "boolean"
    if t == "null":
        return "null"
    if t == "array":
        if "prefixItems" in s:
            return "[" + ", ".join(_ts(x, indent) for x in s["prefixItems"]) + "]"
        inner = _ts(s.get("items", {}), indent)
        return f"({inner})[]" if " | " in inner else f"{inner}[]"
    if t == "object":
        props = s.get("properties")
        extra = s.get("additionalProperties")
        if props:
            return _object(s, indent)
        if isinstance(extra, dict):
            return f"Record<string, {_ts(extra, indent)}>"
        return "Record<string, unknown>"
    return "unknown"


def _doc(text: str | None, indent: str) -> list[str]:
    if not text:
        return []
    lines = [ln.rstrip() for ln in text.strip().splitlines()]
    if len(lines) == 1:
        return [f"{indent}/** {lines[0]} */"]
    return [f"{indent}/**", *[f"{indent} * {ln}".rstrip() for ln in lines], f"{indent} */"]


def _fields(s: dict[str, Any], indent: str) -> list[str]:
    req = set(s.get("required", []))
    out: list[str] = []
    for k, v in s.get("properties", {}).items():
        out += _doc(v.get("description") if isinstance(v, dict) else None, indent)
        out.append(f"{indent}{_key(k)}{'' if k in req else '?'}: {_ts(v, indent)};")
    return out


def _object(s: dict[str, Any], indent: str) -> str:
    inner = indent + "  "
    return "{\n" + "\n".join(_fields(s, inner)) + f"\n{indent}}}"


def _declarations(models: list[type]) -> list[str]:
    """The header and one `export interface` / `export type` per model (and per model they reach), sorted by name."""
    from pydantic.json_schema import models_json_schema

    _, top = models_json_schema([(m, "serialization") for m in models], ref_template="#/$defs/{model}")
    defs: dict[str, Any] = top.get("$defs", {})
    lines = [
        "// GENERATED by scripts/gen_wire_types.py from the backend response models (smplwise_vms/backend/smplwise/wire). Do not edit:",
        "// change the model, then run `python scripts/gen_wire_types.py` (the backend's environment). A key marked `?` may be absent from the answer (it is never",
        "// sent as null instead); `unknown` is a value the backend passes through as stored. Code review 07:F8 step 2.",
        "/* eslint-disable */",
        "",
    ]
    for name in sorted(defs):
        d = defs[name]
        lines += _doc(d.get("description"), "")
        if d.get("type") == "object" and "properties" in d:
            lines.append(f"export interface {name} {{")
            lines += _fields(d, "  ")
            lines.append("}")
        else:
            lines.append(f"export type {name} = {_ts(d, '')};")
        lines.append("")
    return lines


def render(family: str, modules: tuple[str, ...]) -> str:
    routes = _routes(modules)
    models: list[type] = []
    for _m, _p, members in routes:
        for model in members:
            if model not in models:
                models.append(model)
    lines = _declarations(models)
    lines.append("/** The answer of every modelled route of this family: `'METHOD path'` -> type. */")
    lines.append(f"export interface {family}Routes {{")
    for method, path, members in routes:
        lines.append(f"  {_lit(f'{method} {path}')}: {' | '.join(m.__name__ for m in members)};")
    lines.append("}")
    return "\n".join(lines) + "\n"


def render_models(module: str, attr: str) -> str:
    """A NON_ROUTE file: the declarations of the module's models, no route map."""
    lines = _declarations(list(getattr(importlib.import_module(module), attr)))
    while lines and lines[-1] == "":
        lines.pop()
    return "\n".join(lines) + "\n"


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--check", action="store_true", help="compare with the committed files; exit 1 on a difference")
    args = ap.parse_args(argv)
    sys.path.insert(0, str(BACKEND))
    stale: list[str] = []
    jobs: list[tuple[str, Any]] = [(fname, (family, modules)) for family, (fname, modules) in FAMILIES.items()]
    jobs += [(fname, spec) for fname, spec in NON_ROUTE.items()]
    for fname, spec in jobs:
        path = OUT_DIR / fname
        if fname in NON_ROUTE:
            text = render_models(*spec)
        else:
            family, modules = spec
            if not _routes(modules):  # a family without a modelled route has no file (yet)
                if path.exists():
                    stale.append(str(path.relative_to(ROOT)) + " (no modelled route)")
                continue
            text = render(family, modules)
        current = path.read_text(encoding="utf-8") if path.exists() else None
        if args.check:
            if current != text:
                stale.append(str(path.relative_to(ROOT)))
            continue
        if current != text:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(text, encoding="utf-8", newline="\n")
            print(f"wrote {path.relative_to(ROOT)}")
    if stale:
        print("stale generated types (run `python scripts/gen_wire_types.py` in the backend's environment): " + ", ".join(stale))
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
