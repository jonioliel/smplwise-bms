"""TENANT-DOCUMENTS-2820: the management's side of the residents' documents (docs/changes/TENANT-DOCUMENTS-2820.md).

A document is judged like a message to its building: whoever may send messages there manages it, whoever holds `tenants.receipts` there reads
it, and a committee member who does not manage the building sees only
what is for the whole building or for the committee, and what the committee published, and changes only the latter. The audience is not fixed: the people of
a document are today's audience, without whoever's first day has not come, and only they are counted. The message of a publication and the reminder are ordinary messages of the messages
module (messages.py, delivery.py); names and counts of who read follow `messages.receipts` as they do there."""
from __future__ import annotations

import json
import sqlite3
from typing import Any

from ...db import new_id, now_iso
from ...i18n import register, t
from . import audience as aud
from . import delivery, document_files, gate_devices, gate_document_store
from . import messages as ms
from . import settings_doc as sd
from .access import Viewer, live_buildings
from .document_rules import COMMITTEE_SEES, message_key
from .model import FieldInvalid

KINDS: tuple[str, ...] = ("rules", "minutes", "guide")
RULES: tuple[str, ...] = tuple(r for r in aud.READY_RULES if r != "without_app")  # a document is read in the app
TITLE_MAX = 80
CHANGED_MAX = 160
SHOWS = ("names", "counts")

register("tenants_documents_message", {
    "new": ("מסמך חדש: {title}", "New document: {title}"),
    "version": ("מסמך עודכן: {title}", "Document updated: {title}"),
    "reminder": ("תזכורת לקרוא: {title}", "Reminder to read: {title}"),
    "body": ("המסמך נמצא באפליקציה, במסמכי הבניין.", "The document is in the app, under the building's documents."),
    "body_ask": ("המסמך נמצא באפליקציה, במסמכי הבניין. מבקשים לאשר שם שקראתם.",
                 "The document is in the app, under the building's documents. Please confirm there that you have read it."),
})


class Refused(Exception):
    def __init__(self, code: str, status: int = 409, **details: Any) -> None:
        super().__init__(code)
        self.code, self.status, self.details = code, status, details


class NotFound(Refused):
    def __init__(self) -> None:
        super().__init__("not_found", 404)


def moved(d: dict[str, Any]) -> Refused:
    return Refused("tenants_document_moved", revision=int(d["revision"]), state=d["state"])


# ---------------------------------------------------------------- who may

class Desk:
    """One caller in one request: the buildings, the people of an audience and who of them read - each read once."""

    def __init__(self, v: Viewer) -> None:
        self.v, self.conn = v, v.conn
        self.on = [dict(b) for b in live_buildings(v.conn) if v.setting("documents.enabled", b["id"])]
        self._people: dict[tuple[str, str], list[dict[str, Any]]] = {}

    def sendable(self) -> list[dict[str, Any]]:
        return [b for b in self.on if self.v.may_send_messages(b["id"])]

    def readable(self) -> list[dict[str, Any]]:
        return [b for b in self.on if self.v.may_send_messages(b["id"]) or self.v.holds(ms.RECEIPTS, b["id"])]

    def building(self, building_id: str) -> str:
        """The building, when the caller may publish there; else the uniform 404."""
        if building_id not in {b["id"] for b in self.sendable()}:
            raise NotFound()
        return building_id

    def read(self, document_id: str) -> dict[str, Any]:
        d = get(self.conn, document_id)
        if d is None or d["building_id"] not in {b["id"] for b in self.readable()}:
            raise NotFound()
        if self.v.committee_bound(d["building_id"]) and self.conn.execute(f"SELECT 1 FROM tenant_documents d WHERE d.id = ? AND {COMMITTEE_SEES}",
                                                                          (document_id,)).fetchone() is None:
            raise NotFound()
        return d

    def may_change(self, d: dict[str, Any]) -> bool:
        return self.v.may_send_messages(d["building_id"]) and (d["author_kind"] == "committee" or not self.v.committee_bound(d["building_id"]))

    def change(self, document_id: str, revision: int | None = None, states: tuple[str, ...] = ("published", "hidden")) -> dict[str, Any]:
        """The document, when the caller may change it as it is now."""
        d = self.read(document_id)
        if not self.v.may_send_messages(d["building_id"]):
            raise NotFound()
        if not self.may_change(d):
            raise Refused("tenants_document_not_yours", 403)
        if d["state"] not in states or (revision is not None and int(d["revision"]) != revision):
            raise moved(d)
        return d

    # ------------------------------------------------ the people

    def people(self, d: dict[str, Any]) -> list[dict[str, Any]]:
        key = (d["building_id"], d["audience_json"])
        if key not in self._people:
            rule = gate_document_store.rule_of(d["audience_json"])
            self._people[key] = aud.resolve(self.conn, d["building_id"], rule, day=gate_devices.today(self.conn)) if rule else []
        return self._people[key]

    def receipts(self, d: dict[str, Any]) -> str:
        """How this reader sees who read. After the audience was edited a reader of counts gets none (`small`) until a version asks everybody
        again: the difference between two audiences would tell what one apartment did."""
        mode = ms.receipts_mode(self.v, d["building_id"], len(self.people(d)))
        return "small" if mode == "counts" and d["audience_changed"] else mode

    def reads(self, d: dict[str, Any]) -> dict[str, tuple[bool, bool]]:
        """{card id: (opened the current version, confirmed)}: gate_document_store.reads."""
        return gate_document_store.reads(self.conn, d, self.people(d))

    def missing(self, d: dict[str, Any]) -> list[dict[str, Any]]:
        """Who did not do what the document counts yet, in the building's order; `state` on each."""
        reads, out = self.reads(d), []
        for c in self.people(d):
            opened, read = reads.get(c["id"], (False, False))
            if read if d["ask_read"] else opened:
                continue
            out.append({**c, "state": "opened" if opened else ("not_opened" if c["devices"] else "no_app")})
        return out

    # ------------------------------------------------ views

    def view(self, d: dict[str, Any]) -> dict[str, Any]:
        cards, receipts, reads = self.people(d), self.receipts(d), self.reads(d)
        shown = receipts in SHOWS
        opened, read = (sum(1 for c in cards if reads.get(c["id"], (False, False))[i]) for i in (0, 1))
        rule = gate_document_store.rule_of(d["audience_json"]) or {"rule": "all", "floors": [], "units": [], "roles": []}
        days = int(self.v.setting("documents.deleted_days", None))
        return {"id": d["id"], "building_id": d["building_id"], "title": d["title"], "kind": d["kind"], "audience": rule,
                "audience_gone": len(gone(self.conn, d["building_id"], rule)),
                "floor_names": _names(self.conn, "SELECT id, name FROM floors WHERE id IN ({q})", rule["floors"]),
                "unit_labels": _names(self.conn, "SELECT id, label FROM tenant_units WHERE id IN ({q})", rule["units"]),
                "state": d["state"], "version": int(d["version"]), "pages": int(d["pages"]), "published_at": d["published_at"],
                "ask_read": bool(d["ask_read"]), "author": d["author_kind"], "receipts": receipts, "people": len(cards),
                "opened": opened if shown else None, "read": read if shown else None, "counted": "read" if d["ask_read"] else "opened",
                "counted_from": int(d["read_from"] if d["ask_read"] else d["version"]),
                "done": (read if d["ask_read"] else opened) if shown else None, "reminders": int(d["reminders"]), "reminded_at": d["reminded_at"],
                "deleted_at": d["deleted_at"], "purge_at": document_files.days_after(d["deleted_at"], days) if d["deleted_at"] else None,
                "may_change": self.may_change(d), "revision": int(d["revision"])}

    def versions(self, d: dict[str, Any]) -> list[dict[str, Any]]:
        """The versions this caller sees with their files, the newest first. The committee: of what the management published the current one alone,
        and none that was deleted."""
        rows = [dict(r) for r in self.conn.execute(
            "SELECT v.*, f.name, f.bytes, f.pages, f.state, f.kind, f.path FROM tenant_document_versions v JOIN tenant_document_files f ON f.id = v.file_id "
            "WHERE v.document_id = ? ORDER BY v.n DESC", (d["id"],)).fetchall()]
        if self.v.committee_bound(d["building_id"]):
            rows = [r for r in rows if r["deleted_at"] is None and (d["author_kind"] == "committee" or r["n"] == d["version"])]
        return rows

    def version(self, d: dict[str, Any], n: int, *, deleted: bool = False) -> dict[str, Any]:
        r = next((r for r in self.versions(d) if r["n"] == n and (r["deleted_at"] is not None) == deleted), None)
        if r is None:
            raise NotFound()
        return r

    def version_view(self, r: dict[str, Any]) -> dict[str, Any]:
        days = int(self.v.setting("documents.deleted_days", None))
        return {"n": int(r["n"]), "published_at": r["published_at"], "what_changed": r["what_changed"], "ask_again": bool(r["ask_again"]),
                "pages": int(r["pages"]), "file_name": r["name"], "bytes": int(r["bytes"]), "state": r["state"], "deleted_at": r["deleted_at"],
                "purge_at": document_files.days_after(r["deleted_at"], days) if r["deleted_at"] else None}

    def may_delete_version(self, building_id: str) -> bool:
        """The management alone, while the setting allows it; a document of its own rules is judged by `change`."""
        return (self.v.setting("documents.delete_scope", None) == "version" and self.v.may_send_messages(building_id)
                and not self.v.committee_bound(building_id))

    def change_version(self, document_id: str, n: int, revision: int, *, deleted: bool) -> tuple[dict[str, Any], dict[str, Any]]:
        """One earlier version, to delete it or to bring it back: the management's alone. The current one is replaced by a new version, or goes
        with its document."""
        d = self.change(document_id, revision)
        if self.v.committee_bound(d["building_id"]):
            raise Refused("tenants_document_not_yours", 403)
        if not deleted and not self.may_delete_version(d["building_id"]):  # bringing one back is open under both values
            raise Refused("tenants_document_version_kept")
        r = self.version(d, n, deleted=deleted)
        if n == int(d["version"]):
            raise Refused("tenants_document_current_version")
        return d, r

    def left(self, d: dict[str, Any]) -> int:
        return max(0, int(self.v.setting("documents.reminders_max", None)) - int(d["reminders"]))

    def detail(self, document_id: str) -> dict[str, Any]:
        d = self.read(document_id)
        view, left = self.view(d), self.left(d)
        return {"document": view, "versions": [self.version_view(r) for r in self.versions(d)], "reminders_left": left,
                "may_remind": bool(d["state"] == "published" and d["file_state"] == "ready" and view["may_change"] and left and view["receipts"] in SHOWS and view["done"] < view["people"])}


def _names(conn: sqlite3.Connection, sql: str, ids: list[str]) -> list[str]:
    if not ids:
        return []
    found = dict(conn.execute(sql.format(q=",".join("?" * len(ids))), ids).fetchall())
    return [found[i] for i in ids if i in found]


# ---------------------------------------------------------------- the store

_SELECT = ("SELECT d.*, v.published_at, f.pages, f.state AS file_state FROM tenant_documents d JOIN tenant_document_versions v ON v.document_id = d.id AND v.n = d.version "
           "JOIN tenant_document_files f ON f.id = v.file_id")


def get(conn: sqlite3.Connection, document_id: str) -> dict[str, Any] | None:
    row = conn.execute(f"{_SELECT} WHERE d.id = ?", (document_id,)).fetchone()
    return dict(row) if row else None


def list_for(conn: sqlite3.Connection, building_ids: list[str], bound: list[str], *, kind: str | None, state: str | None, offset: int,
             limit: int) -> tuple[list[dict[str, Any]], dict[str, int]]:
    """One page, the newest version first, and how many there are of every kind (whatever `kind` asks for). `bound`: the buildings where the
    caller is a committee member and no more."""
    if not building_ids:
        return [], dict.fromkeys(KINDS, 0)
    where = f"WHERE d.building_id IN ({','.join('?' * len(building_ids))}) AND " + ("d.state = ?" if state else "d.state != 'deleted'")
    args: list[Any] = [*building_ids, *([state] if state else [])]
    if bound:
        where, args = f"{where} AND (d.building_id NOT IN ({','.join('?' * len(bound))}) OR {COMMITTEE_SEES})", [*args, *bound]
    kinds = dict.fromkeys(KINDS, 0)
    kinds.update({r[0]: int(r[1]) for r in conn.execute(f"SELECT d.kind, COUNT(*) FROM tenant_documents d {where} GROUP BY d.kind", args).fetchall()})
    if kind:
        where, args = f"{where} AND d.kind = ?", [*args, kind]
    rows = conn.execute(f"{_SELECT} {where} ORDER BY v.published_at DESC, d.rowid DESC LIMIT ? OFFSET ?", (*args, limit, offset)).fetchall()
    return [dict(r) for r in rows], kinds


def set_fields(conn: sqlite3.Connection, d: dict[str, Any], **fields: Any) -> None:
    """Write columns of a document (names of this module, never of a request) and move its revision."""
    fields["updated_at"] = now_iso()
    conn.execute(f"UPDATE tenant_documents SET {', '.join(f'{k} = ?' for k in fields)}, revision = revision + 1 WHERE id = ?", (*fields.values(), d["id"]))


def clean_title(raw: Any) -> str:
    return ms.clean_line(raw, "title", TITLE_MAX, required=True)


def gone(conn: sqlite3.Connection, building_id: str, rule: dict[str, Any]) -> set[str]:
    """The floors and units of a stored rule that are not in the building any more. They reach nobody."""
    out: set[str] = set()
    for key, sql in (("floors", "SELECT id FROM floors WHERE building_id = ? AND deleted_at IS NULL"),
                     ("units", "SELECT u.id FROM tenant_units u JOIN floors f ON f.id = u.floor_id WHERE f.building_id = ? AND u.deleted_at IS NULL "
                               "AND f.deleted_at IS NULL")):
        if rule[key]:
            out |= set(rule[key]) - {r[0] for r in conn.execute(sql, (building_id,)).fetchall()}
    return out


def clean_audience(conn: sqlite3.Connection, building_id: str, raw: Any, d: dict[str, Any] | None = None, *, whole_building: bool = False) -> str:
    """The rule as stored. Raises FieldInvalid, or tenants_audience_gone (422) for a place that is not in the building, whichever it is.

    For a document that exists, a place it already names may have been deleted since: it stays in the rule, where it reaches nobody, so any
    edit goes through. Leaving such places out must not turn "one apartment" into "everybody": the whole building is then asked for by name."""
    stored = gate_document_store.rule_of(d["audience_json"]) if d is not None else None
    lost = gone(conn, building_id, stored) if stored else set()
    kept: dict[str, list[str]] = {"floors": [], "units": []}
    if lost and isinstance(raw, dict):
        for key in kept:
            if isinstance(raw.get(key), list):
                kept[key] = [x for x in raw[key] if isinstance(x, str) and x in lost]
                raw = {**raw, key: [x for x in raw[key] if x not in kept[key]]}
    try:
        rule = aud.clean(conn, building_id, raw)
    except aud.Unknown:
        raise Refused("tenants_audience_gone", 422) from None
    if rule["rule"] not in RULES:
        raise FieldInvalid("audience.rule", "invalid")
    rule = {**rule, **{key: sorted({*rule[key], *kept[key]}) for key in kept}}
    if d is not None and (lost or stored is None) and not (rule["floors"] or rule["units"]) and not whole_building:
        raise Refused("tenants_audience_widens")
    return json.dumps(rule, ensure_ascii=False, sort_keys=True)


# ---------------------------------------------------------------- the preview, the publication and the new version

class Draft:
    """What is about to be published: a new document, or the next version of `d`."""

    def __init__(self, desk: Desk, *, building_id: str, title: str, audience_json: str, notify: bool, d: dict[str, Any] | None = None) -> None:
        self.desk, self.building_id, self.title, self.d = desk, building_id, title, d
        self.audience_json = audience_json
        self.rule = json.loads(audience_json)
        cards = desk.people({"building_id": building_id, "audience_json": audience_json})
        self.notify = notify and (d is None or d["state"] == "published")  # nobody is told of a hidden document
        self.plan = delivery.build(desk.conn, building_id, cards, urgent=False, whatsapp=self.notify, board=False, publishing=False)
        what = "new" if d is None else f"{d['id']}:{d['version']}"
        self.hash = delivery.plan_token(building_id, {"document": what, **self.rule}, {"title": title, "notify": self.notify}, self.plan)

    def text(self, ask: bool) -> dict[str, Any]:
        return message_text("new" if self.d is None else "version", self.title, ask)

    def view(self) -> dict[str, Any]:
        text = self.text(bool(self.d["ask_read"]) if self.d else bool(self.desk.v.setting("documents.ask_read", self.building_id)))
        message = {"title": text["title"], "body": text["body"], "in_app": self.plan.in_app, "by_whatsapp": self.plan.by_whatsapp,
                   "not_reached": self.plan.not_reached(), "whatsapp": dict(self.plan.estimate)}
        return {"building_id": self.building_id, "people": self.plan.people, "units": self.plan.units, "in_app": self.plan.in_app,
                "message": message if self.notify and self.plan.people else None, "token": delivery.issue_token(self.hash)}

    def check(self, token: str) -> None:
        if delivery.token_plan(token) != self.hash:
            raise Refused("tenants_preview_changed", preview=self.view())

    def send(self, document_id: str, version: int, user_id: str, ask: bool) -> tuple[dict[str, Any], list[ms.Job]] | None:
        if not self.notify or not self.plan.people:
            return None
        return create_message(self.desk, self.building_id, self.rule, self.text(ask), self.plan, self.hash, message_key(document_id, version), user_id)


def message_text(which: str, title: str, ask: bool) -> dict[str, Any]:
    return {"title": str(t(f"tenants_documents_message.{which}", title=title)), "body": str(t("tenants_documents_message.body_ask" if ask else "tenants_documents_message.body")),
            "urgent": False, "board": False, "whatsapp": True, "publishing": False}


def create_message(desk: Desk, building_id: str, rule: dict[str, Any], content: dict[str, Any], plan: delivery.Plan, plan_hash: str, key: str,
                   user_id: str) -> tuple[dict[str, Any], list[ms.Job]]:
    return ms.create(desk.conn, building_id=building_id, rule=rule, content=content, plan=plan, plan_hash=plan_hash, send_key=key, author_id=user_id,
                     author_kind=author_kind(desk.v, building_id), notice_id=None)


def author_kind(v: Viewer, building_id: str) -> str:
    return "committee" if v.committee_bound(building_id) else "management"


def by_send_key(conn: sqlite3.Connection, table: str, token: str) -> str | None:
    """The document an earlier request with this one-time token published (or gave a version)."""
    column = {"tenant_documents": "id", "tenant_document_versions": "document_id"}[table]
    row = conn.execute(f"SELECT {column} FROM {table} WHERE send_key = ?", (token,)).fetchone()
    return row[0] if row else None


def _file(conn: sqlite3.Connection, file_id: str, building_id: str, user_id: str) -> dict[str, Any]:
    f = document_files.pending(conn, file_id, building_id, user_id)
    if f is None:
        raise Refused("document_file_gone")
    return f


def publish(desk: Desk, draft: Draft, *, file_id: str, kind: str, ask_read: bool, token: str, user_id: str) -> str:
    conn, now, did = desk.conn, now_iso(), new_id()
    _file(conn, file_id, draft.building_id, user_id)
    conn.execute("INSERT INTO tenant_documents(id, building_id, title, kind, audience_json, ask_read, send_key, author_id, author_kind, created_at, updated_at) "
                 "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", (did, draft.building_id, draft.title, kind, draft.audience_json, int(ask_read), token, user_id,
                                                              author_kind(desk.v, draft.building_id), now, now))
    _version(conn, did, 1, file_id, "", False, None, user_id, now)
    return did


def add_version(desk: Desk, d: dict[str, Any], *, file_id: str, what_changed: str, ask_again: bool, token: str, user_id: str) -> int:
    conn, n = desk.conn, int(d["version"]) + 1
    _file(conn, file_id, d["building_id"], user_id)
    _version(conn, d["id"], n, file_id, what_changed, ask_again, token, user_id, now_iso())
    fields: dict[str, Any] = {"read_from": n, "audience_changed": 0} if ask_again else {}
    if ask_again or not d["ask_read"]:  # the count starts again, and the reminders with it
        fields |= {"reminders": 0, "reminded_at": None}
    set_fields(conn, d, version=n, **fields)
    return n


def _version(conn: sqlite3.Connection, did: str, n: int, file_id: str, changed: str, again: bool, key: str | None, user_id: str, now: str) -> None:
    conn.execute("INSERT INTO tenant_document_versions(id, document_id, n, file_id, what_changed, ask_again, send_key, published_by, published_at) "
                 "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)", (new_id(), did, n, file_id, changed, int(again), key, user_id, now))


def mark_version(conn: sqlite3.Connection, d: dict[str, Any], version_id: str, deleted_by: str | None) -> None:
    """Delete one version, or bring it back (`deleted_by` None)."""
    conn.execute("UPDATE tenant_document_versions SET deleted_at = ?, deleted_by = ? WHERE id = ?", (now_iso() if deleted_by else None, deleted_by, version_id))
    set_fields(conn, d)


# ---------------------------------------------------------------- the reminder

class Reminder:
    """The reminder that would go now: to today's audience without whoever did what the document asks."""

    def __init__(self, desk: Desk, d: dict[str, Any]) -> None:
        if d["state"] != "published":
            raise moved(d)
        if d["file_state"] == "failed":  # nobody can read it
            raise Refused("document_unreadable")
        if d["file_state"] != "ready":  # nor yet, after a restore
            raise Refused("document_preparing")
        receipts = desk.receipts(d)
        if receipts not in SHOWS:  # the reminder's own counts would tell what this reader may not see
            raise Refused("tenants_receipts_small" if receipts == "small" else "tenants_receipts_off")
        if not desk.left(d):
            raise Refused("tenants_remind_limit", limit=int(desk.v.setting("documents.reminders_max", None)))
        self.desk, self.d, self.missing = desk, d, desk.missing(d)
        if not self.missing:
            raise Refused("tenants_nobody_missing")
        # as a message's reminder: by WhatsApp only where the setting says so, and only the first one (ms.WA_PER_RECIPIENT)
        by_whatsapp = bool(sd.effective(desk.conn, "messages.whatsapp_reminders", d["building_id"]))
        blocked = {c["id"]: "whatsapp_limit" for c in self.missing} if d["reminders"] else None
        self.plan = delivery.build(desk.conn, d["building_id"], self.missing, urgent=False, whatsapp=by_whatsapp, board=False, publishing=False,
                                   whatsapp_blocked=blocked)
        self.token = delivery.plan_token(d["building_id"], {"remind": d["id"], "version": int(d["version"]), "n": int(d["reminders"])}, {}, self.plan)

    def view(self) -> dict[str, Any]:
        return {"missing": len(self.missing), "in_app": self.plan.in_app, "by_whatsapp": self.plan.by_whatsapp, "not_reached": self.plan.not_reached(),
                "whatsapp": dict(self.plan.estimate), "reminders_left": self.desk.left(self.d), "token": self.token}

    def send(self, user_id: str) -> tuple[dict[str, Any], list[ms.Job]]:
        d = self.d
        set_fields(self.desk.conn, d, reminders=int(d["reminders"]) + 1, reminded_at=now_iso())
        return create_message(self.desk, d["building_id"], json.loads(d["audience_json"]), message_text("reminder", d["title"], bool(d["ask_read"])),
                              self.plan, self.token, message_key(d["id"], int(d["version"]), f"reminder:{int(d['reminders']) + 1}"), user_id)
