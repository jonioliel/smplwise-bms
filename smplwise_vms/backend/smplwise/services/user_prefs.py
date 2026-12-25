"""A user's own interface preferences (CR-013, migration 0037): a closed list of keys, each with its own validator, stored
per user so the preference follows the user to every device. Nothing here is a permission: the navigation a user may
see is decided by their bindings; `nav.order` only orders the tabs the shell already decided to show."""
from __future__ import annotations

import json
import re
import sqlite3
from typing import Any, Callable

from ..db import now_iso
from . import area_row, dd_style, home_config, look, media_layout, nav_size, tabs_mode
from .tickets import table_prefs as tickets_table_prefs  # CR-038 S6b (D24): the `tickets.board` validator

# The navigation tabs of the app shell in their default order (frontend/src/shell/nav.ts, NAV_A): ראשי (the device
# overview), אבטחה, מפה, WisKey. The user avatar is always last and is not a tab. A new tab is appended to every stored
# order at its default place by normalize_nav_order, so an older stored order never hides it.
# SHIFT-NAV-2820: "shift" stands after "security", also in an order stored before it (the client does the same: nav.ts withShiftArea)
# CR-038: "tickets" (the optional tickets module, offered only while it is on) is appended last, so no stored order moves
NAV_TAB_IDS: tuple[str, ...] = ("devices", "security", "shift", "explore", "multimedia", "wiskey", "infra", "tickets")  # CR-023: "infra" = תשתיות (מוני חשמל), after WisKey
MAX_LIST = 32
MAX_ID = 32


def normalize_nav_order(value: Any) -> list[str]:
    """Known ids in the stored order (unknown ids and duplicates dropped), then the missing ones in the default order."""
    if not isinstance(value, list) or len(value) > MAX_LIST:
        raise ValueError("nav.order must be a list of tab ids")
    seen: list[str] = []
    for item in value:
        if not isinstance(item, str) or len(item) > MAX_ID:
            raise ValueError("nav.order items must be short strings")
        if item in NAV_TAB_IDS and item not in seen:
            seen.append(item)
    if "shift" not in seen and "security" in seen:
        seen.insert(seen.index("security") + 1, "shift")
    return seen + [t for t in NAV_TAB_IDS if t not in seen]


# `ui.nav_size` (UI round 1): the size of the rail / bottom bar for this user; when unset (not in `stored`) the installation's
# `ui.nav_size` setting applies (services/nav_size.py holds the shape and ranges)
VALIDATORS: dict[str, Callable[[Any], Any]] = {"nav.order": normalize_nav_order, "ui.nav_size": nav_size.normalize}
DEFAULTS: dict[str, Any] = {"nav.order": list(NAV_TAB_IDS), "ui.nav_size": dict(nav_size.DEFAULT)}
# `ui.look` (Bubble foundation, owner 2026-10-02): the user's own look dials - a PARTIAL object, only the dials they set; each
# follows the installation's `ui.look` otherwise (services/look.py). No stored value (null) = follow it entirely. Presentation only.
VALIDATORS["ui.look"] = look.normalize_own  # every dial except the palette (the installation's system administrator chooses it for all)
DEFAULTS["ui.look"] = None


def _choice(name: str, allowed: tuple[str, ...]) -> Callable[[Any], str]:
    """A validator for a small closed set of values, given as a string or a whole number ("12" and 12 are the same)."""

    def validate(value: Any) -> str:
        if isinstance(value, bool) or not isinstance(value, (int, str)):
            raise ValueError(f"{name} must be one of {', '.join(allowed)}")
        text = str(value).strip()
        if text not in allowed:
            raise ValueError(f"{name} must be one of {', '.join(allowed)}")
        return text

    return validate


# WisKey (the embedded intercom panel) start choices, WisKey rc.37: the overview's card count and the camera wall's stream
# budget. They only become the `density` / `wall` query parameters of the panel's address (frontend/src/wiskey/), so
# WisKey stores nothing itself. No stored value (null) = follow the installation's default (`ui.wiskey_density` /
# `ui.wiskey_wall`); "auto" for the density is an explicit "let WisKey size the overview by itself".
WISKEY_DENSITIES: tuple[str, ...] = ("auto", "4", "6", "8", "9", "12")
WISKEY_WALLS: tuple[str, ...] = ("4", "9", "12")
# CRY (2026-10-10): the user's own background behind the glass - builtin | none | custom (the installation's uploads); no stored value
# (null) = follow the installation's `ui.background`. Presentation only (frontend/src/design/background.ts).
BACKGROUND_MODES: tuple[str, ...] = ("builtin", "none", "custom")
VALIDATORS["ui.background"] = _choice("ui.background", BACKGROUND_MODES)
DEFAULTS["ui.background"] = None

VALIDATORS["wiskey.density"] = _choice("wiskey.density", WISKEY_DENSITIES)
VALIDATORS["wiskey.wall"] = _choice("wiskey.wall", WISKEY_WALLS)
DEFAULTS["wiskey.density"] = None
DEFAULTS["wiskey.wall"] = None

# `home.personal` (home redesign, owner 2026-09-30): the user's own home-screen direction and widget on / off / size / order
# (services/home_config.py). The keys are stored for everyone who sends them past the permission check, but the value only
# EXISTS for a holder of `screen.personalize`: routers/me.py refuses a write without it and hides the stored value on a read,
# and services/home_screen.py ignores it when the tree is built (a user who lost the permission gets the installation's screen).
# `ui.tabs_mode` / `ui.tabs_mode_groups` (release 0.1.153): how the user wants the tab groups presented (tabs | hybrid | dropdown,
# globally and per group; services/tabs_mode.py). No stored value (null) = follow the installation's settings of the same names.
# Presentation only: not a personal-screen key, no permission needed.
VALIDATORS["ui.tabs_mode"] = tabs_mode.normalize_mode
VALIDATORS["ui.tabs_mode_groups"] = tabs_mode.normalize_groups
DEFAULTS["ui.tabs_mode"] = None
DEFAULTS["ui.tabs_mode_groups"] = None
# `ui.dd_style` / `ui.dd_style_groups` (release 0.1.157): the look of a dropdown, globally and per tab group (services/dd_style.py); null = follow the installation.
VALIDATORS["ui.dd_style"] = dd_style.normalize_style
VALIDATORS["ui.dd_style_groups"] = dd_style.normalize_groups
DEFAULTS["ui.dd_style"] = None
DEFAULTS["ui.dd_style_groups"] = None
# `ui.dd_size` / `ui.dd_size_groups` (Unreleased): the size of a dropdown, sm | md | lg, globally and per tab group (services/dd_style.py); null = follow the installation.
VALIDATORS["ui.dd_size"] = dd_style.normalize_size
VALIDATORS["ui.dd_size_groups"] = dd_style.normalize_size_groups
DEFAULTS["ui.dd_size"] = None
DEFAULTS["ui.dd_size_groups"] = None
# `ui.dd_ring*` / `ui.dd_panel*` (Unreleased): capsule-style ring thickness and open-panel width, globally and per tab group (services/dd_style.py); null = follow the installation.
VALIDATORS["ui.dd_ring"] = dd_style.normalize_ring
VALIDATORS["ui.dd_ring_groups"] = dd_style.normalize_ring_groups
VALIDATORS["ui.dd_panel"] = dd_style.normalize_panel
VALIDATORS["ui.dd_panel_groups"] = dd_style.normalize_panel_groups
for _k in ("ui.dd_ring", "ui.dd_ring_groups", "ui.dd_panel", "ui.dd_panel_groups"):
    DEFAULTS[_k] = None
# `ui.dd_phone` (owner 2026-10-03): how a dropdown opens on a phone, sheet | list; null = follow the installation.
VALIDATORS["ui.dd_phone"] = dd_style.normalize_phone
DEFAULTS["ui.dd_phone"] = None
# `ui.dd_search` / `ui.dd_picker` (2.0.2, owner 2026-10-05): the multi-select search threshold (always | 4 | 8 | never) and the camera
# comparison picker's look (dropdown | chips); null = follow the installation.
VALIDATORS["ui.dd_search"] = dd_style.normalize_search
VALIDATORS["ui.dd_picker"] = dd_style.normalize_picker
DEFAULTS["ui.dd_search"] = None
DEFAULTS["ui.dd_picker"] = None
# `ui.dd_place` (owner 2026-10-17): where the header dropdown sits on a wide screen (1 | 2 | 3 | 4); null = follow the installation.
VALIDATORS["ui.dd_place"] = dd_style.normalize_place
DEFAULTS["ui.dd_place"] = None

# `ui.dd_settings_nav` (PHONENAV-295, owner 2026-10-21): how the Settings sub-pages are navigated on a phone, tabs (the scrolling row, the
# default) | dropdown (one select); personal only, presentation only (no permission); null = tabs.
SETTINGS_NAV_MODES: tuple[str, ...] = ("tabs", "dropdown")
VALIDATORS["ui.dd_settings_nav"] = _choice("ui.dd_settings_nav", SETTINGS_NAV_MODES)
DEFAULTS["ui.dd_settings_nav"] = None

# `ui.lang` (I18N-EN-SWITCH-2438, owner round 32 Q-SYS-7 b): the user's interface language, he | en; personal only, presentation
# only (no permission); null = Hebrew, the product's language. Arabic and Russian columns exist in some catalogues but are not
# offered yet, so they are refused here until the owner opens them.
UI_LANGS: tuple[str, ...] = ("he", "en")
VALIDATORS["ui.lang"] = _choice("ui.lang", UI_LANGS)
DEFAULTS["ui.lang"] = None

# `generator.view_mode` (CR-031, owner 2026-10-05): the generator live screen shows ONE of dials (gauges) or charts, the user's choice; default gauges.
VALIDATORS["generator.view_mode"] = _choice("generator.view_mode", ("gauges", "charts"))
DEFAULTS["generator.view_mode"] = "gauges"

# `plan.quality` (owner bug 2026-10-10): the user's own 3D view mode over the installation's `plan.quality` setting - auto (full,
# dropping to schematic after a sustained low frame rate) | 2 (full, never downgraded on its own) | 1 (schematic); null = follow
# the installation. Presentation only: no permission needed (the 3D toolbar writes it on every explicit choice).
# Integration 2.4.7 (Plan Studio 6): the personal choice also names the realistic rungs - "realistic" | "lite" (level 3), as
# sticky as the others; the installation's `plan.quality` setting keeps auto | 1 | 2.
PLAN_QUALITY_MODES: tuple[str, ...] = ("auto", "1", "2", "realistic", "lite")
VALIDATORS["plan.quality"] = _choice("plan.quality", PLAN_QUALITY_MODES)
DEFAULTS["plan.quality"] = None

# `video.transport` (VIDEO-TRANSPORT-2400, owner 2026-11-04): the viewer's own live-video transport - auto | webrtc | mse - over the
# installation's `media.transport_default`, on every channel and surface (services/video_transport.py); null = follow the installation.
# It replaces the per-browser `localStorage sw.transport` (read once by the frontend to seed this key, then removed). Presentation of
# the viewer's own streams only: no permission needed.
VALIDATORS["video.transport"] = _choice("video.transport", ("auto", "webrtc", "mse"))
DEFAULTS["video.transport"] = None

# `tickets.board` (CR-038 S6b, D24): the tickets board's view / table columns / sort / density / page size / default saved view - a partial
# object (services/tickets/table_prefs.py); null = the defaults. Presentation only: no permission needed.
VALIDATORS["tickets.board"] = tickets_table_prefs.normalize
DEFAULTS["tickets.board"] = None
# `tickets.board.tree_hidden` (CR-038 D30): the user hid the manager board's side area tree (null = shown). Presentation only.
VALIDATORS["tickets.board.tree_hidden"] = _choice("tickets.board.tree_hidden", ("hidden", "shown"))
DEFAULTS["tickets.board.tree_hidden"] = None

# `setup.hint` (2.6.0 TKWIZHINT): the user dismissed the shell's "complete the installation" hint. {"dismissed": true, "failed": [step ids]}
# - `failed` is the set of REQUIRED steps that were failing when it was dismissed; a newly failed required step shows the hint again.
# null = not dismissed. Presentation only: no permission needed.
SETUP_HINT_STEPS: tuple[str, ...] = ("install", "nvr", "ha", "go2rtc", "floor", "camera")


def _setup_hint(value: Any) -> dict[str, Any]:
    if not isinstance(value, dict) or set(value) - {"dismissed", "failed"} or value.get("dismissed") is not True:
        raise ValueError('setup.hint must be {"dismissed": true, "failed": [step ids]}')
    failed = value.get("failed", [])
    if not isinstance(failed, list) or any(not isinstance(s, str) or s not in SETUP_HINT_STEPS for s in failed):
        raise ValueError("setup.hint failed must list known setup step ids")
    return {"dismissed": True, "failed": sorted(set(failed))}


VALIDATORS["setup.hint"] = _setup_hint
DEFAULTS["setup.hint"] = None


# `health.banner_hidden` (HEALTH-WARN-2620, owner 10.12): the user pressed "הסתר" on the top banner of a blocking health problem.
# {"sig": "<the problems shown>", "at": "<ISO instant>"} - the shell hides the banner while the problems are the same `sig` and for at most
# 24 hours after `at` (frontend shell/health-banner.ts); a changed problem shows it again. null = not hidden. Presentation only: no
# permission needed, never a change of the health state itself.
BANNER_SIG_MAX = 400
_BANNER_SIG = re.compile(r"^[A-Za-z0-9_.:,|=-]{1,400}$")


def _banner_hidden(value: Any) -> dict[str, str]:
    import datetime as _dt

    if not isinstance(value, dict) or set(value) - {"sig", "at"} or not isinstance(value.get("sig"), str) or not _BANNER_SIG.match(value["sig"]):
        raise ValueError('health.banner_hidden must be {"sig": "<problem ids>", "at": "<ISO instant>"}')
    at = value.get("at")
    if not isinstance(at, str) or len(at) > 40:
        raise ValueError("health.banner_hidden at must be an ISO instant")
    try:
        when = _dt.datetime.fromisoformat(at.replace("Z", "+00:00"))
    except ValueError as exc:
        raise ValueError("health.banner_hidden at must be an ISO instant") from exc
    if when.tzinfo is None:
        raise ValueError("health.banner_hidden at must carry its zone")
    return {"sig": value["sig"], "at": at}


VALIDATORS["health.banner_hidden"] = _banner_hidden
DEFAULTS["health.banner_hidden"] = None


# `onboarding.dismissed` (DOCS-ONBOARDING-2530, T071): the user hid the first-run "getting started" checklist (its row under the tab row
# and the first landing on it). true, or null = not hidden. Presentation only: no permission needed; the installation-wide switch is the
# setting `onboarding.enabled` (system.configure).
def _onboarding_dismissed(value: Any) -> bool:
    if value is not True:
        raise ValueError("onboarding.dismissed must be true (null shows the checklist again)")
    return True


VALIDATORS["onboarding.dismissed"] = _onboarding_dismissed
DEFAULTS["onboarding.dismissed"] = None

# `plan.wizard` (PLAN3D-R28-WIZARD-2433, round 28 questions 10-11): the user's own choices for the guided "new plan from a picture"
# wizard (frontend/src/plan-wizard/) - what goes in without review (auto_accept, percent), the floor under which a detected item never
# goes in without approval (review_min), what an unreviewed item in between becomes (as_detected | reject), the style kit chosen first,
# whether starter furniture is placed and whether devices are placed by their area. A partial object; null = the recommended defaults.
# Presentation of the wizard only: every write it leads to is still authorized by its own endpoint.
# PLAN3D-R32-ANSWERS-2438 (owner round 32, Q-MAP-10 a): the six kits of the mockup - apartment, office, lobby, technical / parking,
# commercial, empty (frontend plan-wizard/wizard-model.ts KITS, the same ids)
PLAN_WIZARD_KITS: tuple[str, ...] = ("apartment", "office", "lobby", "technical", "commercial", "empty")


def _plan_wizard(value: Any) -> dict[str, Any]:
    if not isinstance(value, dict):
        raise ValueError("plan.wizard must be an object")
    known = {"auto_accept", "review_min", "unreviewed", "kit", "furniture", "auto_place"}
    if set(value) - known:
        raise ValueError("plan.wizard has unknown keys: " + ", ".join(sorted(set(value) - known)))
    out: dict[str, Any] = {}
    for key in ("auto_accept", "review_min"):
        if key in value:
            v = value[key]
            if isinstance(v, bool) or not isinstance(v, int) or not 5 <= v <= 99:
                raise ValueError(f"plan.wizard {key} must be a whole percent 5..99")
            out[key] = v
    if out.get("review_min", 0) >= out.get("auto_accept", 100):
        raise ValueError("plan.wizard review_min must be below auto_accept")
    if "unreviewed" in value:
        out["unreviewed"] = _choice("plan.wizard unreviewed", ("as_detected", "reject"))(value["unreviewed"])
    if "kit" in value:
        out["kit"] = _choice("plan.wizard kit", PLAN_WIZARD_KITS)(value["kit"])
    for key in ("furniture", "auto_place"):
        if key in value:
            if not isinstance(value[key], bool):
                raise ValueError(f"plan.wizard {key} must be true or false")
            out[key] = value[key]
    return out


VALIDATORS["plan.wizard"] = _plan_wizard
DEFAULTS["plan.wizard"] = None

# `logs.searches` (LIVE-LOGS-2610): the administrator's saved searches of the live log screen - at most 12, each a name (1-40
# characters), a search text (up to 200), the lowest level shown and a component (a logger name or a prefix of it, up to 120). Presentation
# only: the screen's route itself is for system administrators (routers/health.py), whatever a preference holds.
LOG_SEARCH_LEVELS: tuple[str, ...] = ("DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL")
LOG_SEARCHES_MAX = 12


def _log_searches(value: Any) -> list[dict[str, str]]:
    if not isinstance(value, list):
        raise ValueError("logs.searches must be a list")
    if len(value) > LOG_SEARCHES_MAX:
        raise ValueError(f"logs.searches holds at most {LOG_SEARCHES_MAX} searches")
    out: list[dict[str, str]] = []
    for item in value:
        if not isinstance(item, dict) or set(item) - {"name", "q", "level", "component"}:
            raise ValueError("a saved search is an object of name, q, level and component")
        name, q, comp = item.get("name"), item.get("q", ""), item.get("component", "")
        if not isinstance(name, str) or not 1 <= len(name.strip()) <= 40:
            raise ValueError("a saved search needs a name of 1 to 40 characters")
        if not isinstance(q, str) or len(q) > 200 or not isinstance(comp, str) or len(comp) > 120:
            raise ValueError("a saved search's text is up to 200 characters and its component up to 120")
        out.append({"name": name.strip(), "q": q, "level": _choice("logs.searches level", LOG_SEARCH_LEVELS)(item.get("level")),
                    "component": comp})
    return out


VALIDATORS["logs.searches"] = _log_searches
DEFAULTS["logs.searches"] = []

PERSONAL_HOME_KEY = "home.personal"
VALIDATORS[PERSONAL_HOME_KEY] = home_config.normalise_personal
DEFAULTS[PERSONAL_HOME_KEY] = None

# `devices.area_row` (release 0.1.149): what the user wants next to an area's name and in a floor's header, over the installation's
# `devices.area_row` / `devices.floor_row` (services/area_row.py). Same rule as `home.personal`: the value exists only for a holder of
# `screen.personalize`.
PERSONAL_AREA_ROW_KEY = "devices.area_row"
VALIDATORS[PERSONAL_AREA_ROW_KEY] = area_row.normalise_personal
DEFAULTS[PERSONAL_AREA_ROW_KEY] = None
# `multimedia.personal` (CR-015, MEDIA_API.md 3.15): the same rule for the screens page - the user's own group / order / per card on and
# size, only for a holder of `screen.personalize` (403 personalize_required on a write without it, hidden on a read; services/media_layout.py).
PERSONAL_MEDIA_KEY = "multimedia.personal"
VALIDATORS[PERSONAL_MEDIA_KEY] = media_layout.normalise_personal
DEFAULTS[PERSONAL_MEDIA_KEY] = None
# every personal key: hidden on a read and refused on a write without screen.personalize (routers/me.py)
PERSONAL_KEYS: tuple[str, ...] = (PERSONAL_HOME_KEY, PERSONAL_AREA_ROW_KEY, PERSONAL_MEDIA_KEY)


def get_prefs(conn: sqlite3.Connection, user_id: str, hide: tuple[str, ...] = ()) -> dict[str, Any]:
    """Every known key, the stored value (re-normalized: the known ids may have grown since) or the default. A key in `hide` is
    read as if it were not stored at all - neither its value, nor `stored`, nor `updated_at` shows it (a personal value the caller
    may no longer have: routers/me.py)."""
    rows = {r["key"]: r for r in conn.execute("SELECT key, value_json, updated_at FROM user_prefs WHERE user_id = ?", (user_id,)).fetchall()}
    prefs: dict[str, Any] = {}
    stored: list[str] = []
    updated: str | None = None
    for key, default in DEFAULTS.items():
        row = None if key in hide else rows.get(key)
        value = default
        if row is not None:
            try:
                value = VALIDATORS[key](json.loads(row["value_json"]))
                stored.append(key)
                updated = max(updated or "", row["updated_at"])
            except (ValueError, TypeError, json.JSONDecodeError):
                value = default  # an unreadable row is the default, never an error for the shell
        prefs[key] = value
    return {"prefs": prefs, "stored": stored, "updated_at": updated}


def set_prefs(conn: sqlite3.Connection, user_id: str, patch: dict[str, Any]) -> dict[str, Any]:
    """Apply a partial update: a validated value replaces the key, null deletes it (back to the default)."""
    now = now_iso()
    # every value is validated BEFORE anything is written: one bad key refuses the whole update and nothing of it commits
    values = {key: (None if raw is None else VALIDATORS[key](raw)) for key, raw in patch.items()}
    for key, value in values.items():
        if key == "ui.look" and value is not None:
            # nothing is ever deleted: an old personal palette value stays in the stored row (it is ignored on every read, look.normalize_own)
            old = conn.execute("SELECT value_json FROM user_prefs WHERE user_id = ? AND key = 'ui.look'", (user_id,)).fetchone()
            try:
                kept = json.loads(old["value_json"]).get("palette") if old else None
            except (ValueError, TypeError, AttributeError):
                kept = None
            if isinstance(kept, str):
                value = {**value, "palette": kept}
        if value is None:
            conn.execute("DELETE FROM user_prefs WHERE user_id = ? AND key = ?", (user_id, key))
            continue
        conn.execute(
            "INSERT INTO user_prefs(user_id, key, value_json, updated_at) VALUES (?,?,?,?) "
            "ON CONFLICT(user_id, key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at",
            (user_id, key, json.dumps(value, ensure_ascii=False), now),
        )
    return get_prefs(conn, user_id)
