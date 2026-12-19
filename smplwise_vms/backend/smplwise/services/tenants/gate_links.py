"""TENANTS-GATE-2690: the building link of the residents' gate (docs/security/TENANTS_RESIDENT_GATE.md T15, section 5).

The link says which building a pairing is for. It is a 192-bit value derived from the gate's module key, the building id and the
link's generation; the server keeps only its SHA-256 and the key id. It travels in the page address's FRAGMENT
(`https://<site>/<gate prefix>/d#<link>`) and in the `X-Gate-Building` header - never in a path or a query, so it never reaches a log
line of a proxy. Replacing it (a leaked link) bumps the generation: the old value is dead at once. A new module key changes every link.

The link alone gives nothing: it names a building, and a pairing still needs a number on a card and the code sent to that number."""
from __future__ import annotations

import sqlite3
from pathlib import Path
from typing import Any

from ...db import now_iso
from . import activity, gate_crypto
from . import settings_doc as sd
from . import vocabulary  # TENANTS-BOARD-2690: the one reader of the site kind


def _building(conn: sqlite3.Connection, building_id: str) -> dict[str, Any] | None:
    row = conn.execute("SELECT b.id, b.name, s.name AS site_name FROM buildings b JOIN sites s ON s.id = b.site_id "
                       "WHERE b.id = ? AND b.deleted_at IS NULL AND s.deleted_at IS NULL", (building_id,)).fetchone()
    return dict(row) if row else None


def ensure(conn: sqlite3.Connection, key: bytes, building_id: str) -> str | None:
    """The building's live link (made on first use, re-derived after a key change), inside the caller's write transaction."""
    if _building(conn, building_id) is None:
        return None
    kid = gate_crypto.key_id(key)
    row = conn.execute("SELECT generation, key_id, link_hash FROM tenant_building_links WHERE building_id = ?", (building_id,)).fetchone()
    generation = int(row["generation"]) if row else 1
    value = gate_crypto.link_value(key, building_id, generation)
    digest = gate_crypto.sha(value)
    if row is None:
        conn.execute("INSERT INTO tenant_building_links(building_id, generation, link_hash, key_id, created_at) VALUES (?, ?, ?, ?, ?)",
                     (building_id, generation, digest, kid, now_iso()))
    elif row["key_id"] != kid or row["link_hash"] != digest:
        conn.execute("UPDATE tenant_building_links SET link_hash = ?, key_id = ? WHERE building_id = ?", (digest, kid, building_id))
    return value


def building_link(db: Any, data_dir: Path | str, building_id: str) -> str:
    """The live link of a building (the operator's "copy the residents' link"; tests)."""
    key = gate_crypto.module_key(data_dir)
    with db.connection(label="tenants.gate.link") as conn:
        value = ensure(conn, key, building_id)
    if value is None:
        raise LookupError("building")
    return value


def replace_link(db: Any, data_dir: Path | str, building_id: str, *, actor_ref: str = "system",
                 actor: activity.Actor | None = None) -> str:
    """A new link for the building; the old one answers the uniform 404 from now on. Audited (`link.replaced`)."""
    key = gate_crypto.module_key(data_dir)
    with db.connection(label="tenants.gate.link.replace") as conn:
        if ensure(conn, key, building_id) is None:
            raise LookupError("building")
        conn.execute("UPDATE tenant_building_links SET generation = generation + 1, replaced_at = ? WHERE building_id = ?",
                     (now_iso(), building_id))
        value = ensure(conn, key, building_id)
        assert value is not None
        activity.record(conn, action="link.replaced", actor=actor or activity.Actor("system", actor_ref[:40] or "system"),
                        building_id=building_id, detail={"what": "building_link"})
    return value


def resolve(conn: sqlite3.Connection, key: bytes, value: Any) -> dict[str, Any] | None:
    """The live building a link names - {id, name, site_name} - or None (unknown, replaced, made under another key, a removed
    building). One indexed read."""
    if not gate_crypto.link_shape_ok(value):
        return None
    row = conn.execute("SELECT b.id, b.name, s.name AS site_name FROM tenant_building_links l JOIN buildings b ON b.id = l.building_id "
                       "JOIN sites s ON s.id = b.site_id WHERE l.link_hash = ? AND l.key_id = ? AND b.deleted_at IS NULL "
                       "AND s.deleted_at IS NULL", (gate_crypto.sha(value), gate_crypto.key_id(key))).fetchone()
    return dict(row) if row else None


def public_face(conn: sqlite3.Connection, building: dict[str, Any]) -> dict[str, Any]:
    """What the first screen may show: the building's name, the organisation's (the app name when set, else the site's), the site kind
    and the language. Never an address, a unit, a card or a number.

    TENANTS-ANSWERS-A-2690 (owner Q34 / Q35): the page's name (`page.name`; '' = the page's own "הבניין שלי"), and the three things of
    the first screen, each a setting: our logo (`logos.ours`, drawn by the page itself), the developer's logo (`logos.developer`: the
    stamped file name of the company logo the gate serves at `logo/<name>`, or None) and the site name (`show_site_name`; when it is
    off `organization` is empty)."""
    from .. import brand_assets as ba

    doc = sd.read(conn)
    show_site = bool(sd.effective(conn, "page.show_site_name", None, doc=doc))
    org = (sd.effective(conn, "app.name", None, doc=doc) or building["site_name"]) if show_site else ""
    developer = ba.logo_files(conn).get("light") if sd.effective(conn, "page.show_developer_logo", None, doc=doc) else None
    return {"building": building["name"], "organization": org, "kind": vocabulary.site_kind(conn, building["id"], doc=doc),
            "lang": "he", "page_name": str(sd.effective(conn, "page.name", None, doc=doc) or ""), "show_site_name": show_site,
            "privacy_notice_url": str(sd.effective(conn, "page.privacy_notice_url", None, doc=doc) or ""),
            "logos": {"ours": bool(sd.effective(conn, "page.show_our_logo", None, doc=doc)), "developer": developer}}


def page_url(conn: sqlite3.Connection, base_url: str, prefix: str, value: str) -> str:
    """`https://<site>/<prefix>/d#<link>` - the link in the fragment only."""
    base = (base_url or "").rstrip("/")
    return f"{base}/{prefix}/d#{value}"
