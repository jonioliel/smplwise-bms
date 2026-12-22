"""TENANTS-MSG-2690: how a message reaches each person of its audience - the channel plan behind the preview "who gets it and how"
(CR-TENANTS-2690 section 8.1 `AudiencePreview`, section 9 "WhatsApp", section 13 "Messages").

Per card:
* the app: the card's number has an active paired phone (the message waits in the residents' app; it is delivered on the next fetch);
* WhatsApp, decided by the building's setting `messages.whatsapp` and the message's own WhatsApp switch:
    - `unpaired_or_urgent` (the default): to the people without the app, and to everybody when the message is urgent;
    - `always`: to everybody; `never`: to nobody;
  and then only where services/tenants/wa.py `may_receive` allows (a number, the WhatsApp consent, the marketing consent for a
  publishing message on a commercial or mixed site), and only while a WhatsApp number is mapped to the residents' messages;
* nobody reached: a card with neither, with a closed reason - `no_phone`, `no_consent`, `marketing_consent`, `whatsapp_off`
  (the setting or the message's switch keeps WhatsApp off for a person without the app), `whatsapp_unavailable` (no number mapped);
  for a reminder also `whatsapp_pending` (the person's earlier WhatsApp request of this message is still on its way) and
  `whatsapp_limit` (the person already had the message and one reminder by WhatsApp) - the caller passes them in `whatsapp_blocked`.
* "who will not get it" is counts per reason (CR 8.1 `not_reached: [{reason, n}]`, owner decision on the review: the send preview
  names nobody); `not_reached_people(names=True)` adds the names for a reader who may see names (the reminder preview, and the send
  preview while the setting `messages.preview_names` is on - owner answer Q47 of 16.12).

The board: the building's enabled notice boards (`notice_boards.building_id`), only while the notice-board module is on.
The estimate: services/tenants/wa.py `estimate` (the share of the number's budget, or the whole budget for an urgent message). The
WhatsApp interface may still refuse a message when the residents' overall ceiling is reached; the preview says so honestly when the
estimate runs past a day (`late`) and the sent message's counts show every refusal. (The residents' overall ceiling is not on the
WhatsApp row's branch yet; that row's pending review fix puts it inside `wa.estimate` with the same signature, which `build` already
calls - the one place, so the preview follows the ceiling with no change here.)

The plan is the same function for the preview and for the send: the send recomputes it inside its write transaction and compares the
plan part of the token the sender confirmed - what is sent equals what was shown, or nothing is sent. The token the preview hands out
is `<plan hash>.<nonce>` (`issue_token`): the nonce makes every preview's token a one-time send key, so the same send request twice
answers the first message and sends nothing again, while a new preview of the same draft is a new send."""
from __future__ import annotations

import hashlib
import json
import re
import secrets
import sqlite3
from dataclasses import dataclass, field
from typing import Any

from . import settings_doc as sd
from . import wa

REACHES: tuple[str, ...] = ("app", "whatsapp", "app_whatsapp", "none")
REASONS: tuple[str, ...] = ("no_phone", "no_consent", "marketing_consent", "whatsapp_off", "whatsapp_unavailable", "whatsapp_pending",
                             "whatsapp_limit")
LATE_MINUTES = 24 * 60
NAMES_PER_REASON = 50
_TOKEN = re.compile(r"^([0-9a-f]{32})\.([0-9a-f]{16})$")


@dataclass
class Entry:
    card_id: str
    unit_id: str
    unit_label: str
    name: str
    role: str
    app: bool
    whatsapp: bool
    reason: str | None
    lang: str = "he"
    unit_name: dict[str, str] | None = None  # UNIT-TYPES-2780: the unit as the screens call it

    @property
    def reach(self) -> str:
        if self.app and self.whatsapp:
            return "app_whatsapp"
        if self.app:
            return "app"
        if self.whatsapp:
            return "whatsapp"
        return "none"


@dataclass
class Plan:
    building_id: str
    entries: list[Entry]
    boards: list[dict[str, Any]]
    mode: str
    mapped: bool
    estimate: dict[str, Any] = field(default_factory=dict)

    @property
    def people(self) -> int:
        return len(self.entries)

    @property
    def units(self) -> int:
        return len({e.unit_id for e in self.entries})

    @property
    def in_app(self) -> int:
        return sum(1 for e in self.entries if e.app)

    @property
    def by_whatsapp(self) -> int:
        return sum(1 for e in self.entries if e.whatsapp)

    @property
    def reached(self) -> int:
        return sum(1 for e in self.entries if e.app or e.whatsapp)

    def _groups(self) -> dict[str, list[Entry]]:
        groups: dict[str, list[Entry]] = {}
        for e in self.entries:
            if not e.app and not e.whatsapp:
                groups.setdefault(e.reason or "whatsapp_off", []).append(e)
        return groups

    def not_reached(self) -> list[dict[str, Any]]:
        """Who will not get it, counts per reason - no name, no card id."""
        groups = self._groups()
        return [{"reason": r, "n": len(groups[r])} for r in REASONS if r in groups]

    def not_reached_people(self, *, names: bool) -> list[dict[str, Any]]:
        """The same groups with the people of each (up to NAMES_PER_REASON) - only when `names` (a reader who may see names);
        otherwise every `people` list is empty."""
        groups = self._groups()
        return [{"reason": r, "n": len(groups[r]),
                 "people": [{"card_id": e.card_id, "name": e.name, "unit": e.unit_label, "unit_name": e.unit_name} for e in groups[r][:NAMES_PER_REASON]] if names else []}
                for r in REASONS if r in groups]


def one_building(conn: sqlite3.Connection) -> bool:
    """The site has exactly one live building (then a board of no building is that building's board too - owner answer Q21)."""
    return conn.execute("SELECT COUNT(*) FROM buildings b JOIN sites s ON s.id = b.site_id WHERE b.deleted_at IS NULL AND s.deleted_at IS NULL"
                        ).fetchone()[0] == 1


def general_boards(conn: sqlite3.Connection) -> list[dict[str, Any]]:
    """TENANTS-ANSWERS-B-2690 Q21: the enabled boards that belong to no building (a screen at the entrance of a complex), while the
    notice-board module is on."""
    from ..notices import store as nstore

    if not nstore.module_on(conn):
        return []
    rows = conn.execute("SELECT id, name FROM notice_boards WHERE (building_id IS NULL OR building_id = '') AND enabled = 1 "
                        "AND deleted_at IS NULL ORDER BY name, id").fetchall()
    return [{"id": r["id"], "name": r["name"]} for r in rows]


def boards_of_building(conn: sqlite3.Connection, building_id: str, *, site_boards: bool = False) -> list[dict[str, Any]]:
    """The building's enabled notice boards, while the notice-board module is on (else none: the board channel is unavailable).
    Owner answer Q21 of 16.12 (TENANTS-ANSWERS-B-2690): the boards of no building join them on a site with one building, and on any
    site when the message asks for the complex's boards (`site_boards`; the router checks who may)."""
    from ..notices import store as nstore

    if not nstore.module_on(conn):
        return []
    rows = conn.execute("SELECT id, name FROM notice_boards WHERE building_id = ? AND enabled = 1 AND deleted_at IS NULL ORDER BY name, id",
                        (building_id,)).fetchall()
    out = [{"id": r["id"], "name": r["name"]} for r in rows]
    if site_boards or one_building(conn):
        out += [b for b in general_boards(conn) if b["id"] not in {x["id"] for x in out}]
    return out


def whatsapp_mapped(conn: sqlite3.Connection) -> bool:
    return bool(wa.estimate(conn, 0)["mapped"])


def build(conn: sqlite3.Connection, building_id: str, cards: list[dict[str, Any]], *, urgent: bool, whatsapp: bool, board: bool,
          publishing: bool, whatsapp_blocked: dict[str, str] | None = None, site_boards: bool = False) -> Plan:
    """`whatsapp_blocked`: card id -> a closed reason (`whatsapp_pending`, `whatsapp_limit`) for which WhatsApp must not be used now
    (the reminder); the card keeps the app."""
    blocked = whatsapp_blocked or {}
    doc = sd.read(conn)
    mode = str(sd.effective(conn, "messages.whatsapp", building_id, doc=doc))
    mapped = whatsapp_mapped(conn)
    entries: list[Entry] = []
    for c in cards:
        app = int(c.get("devices") or 0) > 0
        wanted = whatsapp and mode != "never" and (mode == "always" or urgent or not app)
        ok, reason = False, None
        if wanted:
            why = wa.may_receive(conn, c, publishing=publishing)
            if why is None and not mapped:
                reason = "whatsapp_unavailable"
            elif why is None and c["id"] in blocked:
                reason = blocked[c["id"]]
            elif why is None:
                ok = True
            else:
                reason = why if why in REASONS else "no_phone"
        elif not app:
            reason = "whatsapp_off"
        entries.append(Entry(c["id"], c["unit_id"], c.get("unit_label") or "", c.get("name") or "", c.get("role") or "", app, ok,
                             None if (app or ok) else reason, c.get("lang") or "he", c.get("unit_name")))
    plan = Plan(building_id, entries, boards_of_building(conn, building_id, site_boards=site_boards) if board else [], mode, mapped)
    est = wa.estimate(conn, plan.by_whatsapp, urgent=urgent)
    minutes = est.get("minutes")
    share = int(doc["values"]["messages.whatsapp_share_pct"])
    plan.estimate = {"count": plan.by_whatsapp, "mapped": bool(est.get("mapped")), "minutes": minutes, "share_pct": share,
                     "urgent": bool(urgent), "late": plan.by_whatsapp > 0 and (minutes is None or minutes > LATE_MINUTES)}
    return plan


def plan_token(building_id: str, rule: dict[str, Any], content: dict[str, Any], plan: Plan) -> str:
    """The plan hash: the building, the rule, the exact text and switches, and the plan per card (who, by which channel) and the
    boards. The estimate's minutes are not in it (they move with the clock); a changed audience, consent, pairing or text changes it."""
    material = {"b": building_id, "r": rule, "c": content, "e": sorted((e.card_id, e.reach) for e in plan.entries),
                "boards": sorted(b["id"] for b in plan.boards)}
    return hashlib.sha256(json.dumps(material, sort_keys=True, ensure_ascii=True, separators=(",", ":")).encode()).hexdigest()[:32]


def issue_token(plan_hash: str) -> str:
    """The token a preview hands out: the plan hash and a fresh nonce. The send compares the plan part and keeps the whole token as the
    message's one-time send key."""
    return f"{plan_hash}.{secrets.token_hex(8)}"


def token_plan(token: str) -> str | None:
    """The plan part of a token the preview handed out; None for anything else."""
    m = _TOKEN.match(token or "")
    return m.group(1) if m else None
