"""I18N-SYSNOTES-2630: the automatic notes on a ticket (`ticket_events` rows the system writes: a rule ticket's source and repeat notes,
the alert-ended note of the ticket rules, the maintenance plan's and the scenarios' notes, the free-text intake's review note) in the
reader's interface language.

Stored: the Hebrew in `body` (as before) and the language-neutral form in `data_json.note_i18n` (store.NOTE_KEY):
  * a catalogue note (smplwise/sysnote.py): {"k": "note.ticket.<name>", "p": {...}};
  * a note of the ticket rules (services/tickets/rule_engine.py): {"engine": [part, ...], "values": {...}} - the parts are the engine's
    templates (they hold the module's name tokens, services/tickets/naming.py, so they are rendered per language with that language's
    configured name), the values are the alert's own words (data: the notification title, the place, the time).
Shown: the stored body for Hebrew; for another language the form above rendered in it, only when its Hebrew rendering is exactly the
stored body (a row whose module name changed since, or one edited elsewhere, is shown as stored). A system row without a stored form
(written before) is matched against the catalogue's fixed texts. A note a person wrote is never touched.
"""
from __future__ import annotations

from typing import Any, Mapping

from ... import sysnote
from ...i18n import DEFAULT_LANG
from .store import NOTE_KEY

ENGINE = "engine"


def packed_engine(parts: list[str], values: Mapping[str, Any]) -> dict[str, Any]:
    """The language-neutral form of a ticket-rules note: its template parts and the alert's values."""
    return {ENGINE: list(parts), "values": {str(k): "" if v is None else str(v) for k, v in values.items()}}


def body_in(conn: Any, ev: Mapping[str, Any], data: Mapping[str, Any], lang: str) -> Any:
    """The event's body in `lang` (see the module docstring)."""
    body = ev.get("body")
    if lang == DEFAULT_LANG or not isinstance(body, str) or not body:
        return body
    packed = data.get(NOTE_KEY) if isinstance(data, Mapping) else None
    if isinstance(packed, dict) and ENGINE in packed:
        from .rule_engine import engine_text

        try:
            if engine_text(conn, packed, DEFAULT_LANG) != body:
                return body
            return engine_text(conn, packed, lang)
        except (KeyError, TypeError, ValueError):
            return body
    if packed is None and ev.get("actor_kind") != "system":
        return body
    return sysnote.shown(body, packed, lang, ("ticket",))


def data_out(data: Mapping[str, Any]) -> dict[str, Any]:
    """An event's data for an answer, without the stored note form (an internal field)."""
    return {k: v for k, v in data.items() if k != NOTE_KEY}
