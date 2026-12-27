"""TENANTS-CORE-2690: the interfaces later rows of Tenant Relations plug into, so that no two rows edit one shared file
(CR-TENANTS-2690 sections 8.2, 15.3, 15.4). Empty in CORE; each is filled by the row named beside it.

* Gate routers (rows MSG, INBOX, PAY, LINK, PRIVACY; mounted by row GATE): each of those rows writes its own module
  `services/tenants/<name>.py` that defines `router` (a FastAPI APIRouter of the residents' gate family, paths relative to the family
  root `/r`). The module names are listed in `GATE_ROUTER_MODULES` now, from the change request; `gate_routers()` imports every one that
  exists and returns their routers in that order, so a later row adds its file and edits nothing here. A module that is not written yet
  is skipped; any other import error is raised. GATE calls `gate_routers()` when it builds the family's route table.
* Resident-file parts (rows RESIDENTS, MSG, INBOX, PAY, FILE; read by row FILE): `register_file_part(FilePart(...))` from the module
  that owns the data; `file_parts()` returns them in the order of `FILE_PART_IDS` (the six parts of CR section 2.1).
* Card hooks (row GATE): `register_card_hook(fn)`; `store.py` calls every hook inside the write transaction with
  (conn, event, card row before, card row after or None) for the events `phone_changed`, `moved` and `removed` - GATE ends the card's
  pairings there (CR section 13 "Cards": a change of the number revokes the card's pairings).
* Device-end hooks (TENANTS-COMMITTEE-SCREEN-2740, security review F5 F5): `register_device_end_hook(fn)`; gate_devices calls every
  hook inside the transaction that ended a paired phone, with (conn, device row, actor) - the committee writes the log row of the
  approval the phone lost there.
* Device counter (row GATE): `register_device_counter(fn)`; `device_counts(conn, card ids)` answers {card id: active paired phones}
  (0 for every card until GATE registers its counter) - the card's `app.devices` and `app.state = paired`.
* Pairing hold (row GATE, TENANTS-GATE-PAIR-RESUME-2730): `register_pairing_hold(fn)`; `pairing_hold(conn, phone_key)` answers until
  when the number's new pairings are held, or None - the card's `pairing_blocked_until` (the management's).

Nothing here reaches the operator identity: a gate router is a resident surface and gets no operator dependency from this module."""
from __future__ import annotations

import importlib
import sqlite3
from dataclasses import dataclass
from typing import Any, Callable

# ---------------------------------------------------------------- gate routers

GATE_ROUTER_MODULES: tuple[str, ...] = (
    "gate_messages",   # row MSG: my messages, mark read
    "gate_inquiries",  # row INBOX: my inquiries, replies, photo
    "gate_payments",   # row PAY: my apartment's demands, "I paid"
    "gate_download",   # row LINK: the download page, the release offer, the package file
    "gate_privacy",    # row PRIVACY: a copy of my data, erasure
    "gate_bills",      # row RESIDENT-BILLS-2790: my electricity and water bills, consumption by month, "I paid"
    "gate_documents",  # row TENANT-DOCUMENTS-2820: the building's documents, "I have read it"
    # TENANTS-COMMITTEE-SCREEN-2740 (CR-TENANTS-1B-2740 section 10.6): named now so rows MODE and SCHEDULES add only their own files
    "gate_committee",        # row TENANTS-COMMITTEE-MODE-2740: committee mode (inquiries to the committee, "I paid" approvals, a message)
    "gate_committee_items",  # row TENANTS-COMMITTEE-SCHEDULES-2740: the schedule values exposed to the committee (rows written only)
)
_PACKAGE = __name__.rsplit(".", 1)[0]


def gate_routers() -> list[Any]:
    """The routers of the gate modules that exist, in `GATE_ROUTER_MODULES` order."""
    out: list[Any] = []
    for name in GATE_ROUTER_MODULES:
        full = f"{_PACKAGE}.{name}"
        try:
            module = importlib.import_module(full)
        except ModuleNotFoundError as exc:
            if exc.name == full:
                continue  # that row has not merged yet
            raise
        module.router.gate_module = name  # the feature name (gate_app): a missing earlier row must not shift the names
        out.append(module.router)
    return out


# ---------------------------------------------------------------- resident-file parts

FILE_PART_IDS: tuple[str, ...] = ("details", "inquiries", "access", "payments", "messages", "activity")


@dataclass(frozen=True)
class FilePart:
    """One part of the resident file. `count(conn, viewer, card_id) -> int` and `page(conn, viewer, card_id, cursor, size) ->
    (rows, next cursor or None)`; `viewer` is a services.tenants.access.Viewer, so a part decides visibility with the same rules as
    its own screen (the committee settings included)."""
    id: str
    count: Callable[..., int]
    page: Callable[..., tuple[list[dict[str, Any]], str | None]]


_FILE_PARTS: dict[str, FilePart] = {}


def register_file_part(part: FilePart) -> None:
    if part.id not in FILE_PART_IDS:
        raise ValueError(f"unknown file part: {part.id}")
    if part.id in _FILE_PARTS and _FILE_PARTS[part.id] is not part:
        raise ValueError(f"file part registered twice: {part.id}")
    _FILE_PARTS[part.id] = part


def file_parts() -> list[FilePart]:
    return [_FILE_PARTS[i] for i in FILE_PART_IDS if i in _FILE_PARTS]


# ---------------------------------------------------------------- card hooks and the device counter

CARD_EVENTS: tuple[str, ...] = ("phone_changed", "moved", "removed")
CardHook = Callable[[sqlite3.Connection, str, dict[str, Any], "dict[str, Any] | None"], None]
_CARD_HOOKS: list[CardHook] = []
_DEVICE_COUNTER: list[Callable[[sqlite3.Connection, list[str]], dict[str, int]]] = []


def register_card_hook(fn: CardHook) -> None:
    if fn not in _CARD_HOOKS:
        _CARD_HOOKS.append(fn)


def card_event(conn: sqlite3.Connection, event: str, before: dict[str, Any], after: dict[str, Any] | None) -> None:
    """Called by store.py inside the write transaction; a hook that raises rolls the whole change back."""
    if event not in CARD_EVENTS:
        raise ValueError(f"unknown card event: {event}")
    for fn in list(_CARD_HOOKS):
        fn(conn, event, before, after)


DeviceEndHook = Callable[[sqlite3.Connection, dict[str, Any], Any], None]
_DEVICE_END_HOOKS: list[DeviceEndHook] = []


def register_device_end_hook(fn: DeviceEndHook) -> None:
    if fn not in _DEVICE_END_HOOKS:
        _DEVICE_END_HOOKS.append(fn)


def device_ended(conn: sqlite3.Connection, device: dict[str, Any], actor: Any) -> None:
    """Called by gate_devices inside the transaction that ended `device`; a hook that raises rolls the end back."""
    for fn in list(_DEVICE_END_HOOKS):
        fn(conn, device, actor)


def register_device_counter(fn: Callable[[sqlite3.Connection, list[str]], dict[str, int]]) -> None:
    _DEVICE_COUNTER[:] = [fn]


def device_counts(conn: sqlite3.Connection, card_ids: list[str]) -> dict[str, int]:
    counts = {cid: 0 for cid in card_ids}
    if _DEVICE_COUNTER and card_ids:
        counts.update({k: int(v) for k, v in _DEVICE_COUNTER[0](conn, card_ids).items() if k in counts})
    return counts


# ---------------------------------------------------------------- the pairing hold of a number (TENANTS-GATE-PAIR-RESUME-2730)

_PAIRING_HOLD: list[Callable[[sqlite3.Connection, str], "str | None"]] = []


def register_pairing_hold(fn: Callable[[sqlite3.Connection, str], "str | None"]) -> None:
    _PAIRING_HOLD[:] = [fn]


def pairing_hold(conn: sqlite3.Connection, phone_key: str) -> str | None:
    """Until when (UTC ISO) new pairings of the number are held (row GATE: its pause or a lasting cap), else None - also for a card
    without a number and before GATE registers. The card's `pairing_blocked_until` and its "resume pairing" key."""
    if not _PAIRING_HOLD or not phone_key:
        return None
    return _PAIRING_HOLD[0](conn, phone_key)
