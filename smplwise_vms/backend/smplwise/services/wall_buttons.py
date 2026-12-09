"""KAV079-295: the vocabulary of wall-button / switch device triggers (pure: no I/O).

Home Assistant describes a press of a wall button as a DEVICE trigger: `{trigger: device, device_id, domain, type, subtype}`, where
`type` names the press and `subtype` names the button. The words differ per integration, so the builder never invents them: a typed
`button` block keeps the stored `type` / `subtype` as its vocabulary (`ha_type`, `ha_subtype`) and changes only the press word of the
same family and the button number inside the subtype.

Families (press -> the integration's word; a family has only the presses its integration reports):
  ZHA / deCONZ style  remote_button_short_press / _double_press / _triple_press / _quadruple_press / _long_press / remote_button_long_release
  Shelly style        single / double / triple / long          (and single_push / double_push / triple_push / long_push)
  generic             short_press / double_press / triple_press / quadruple_press / long_press / long_release,
                      button_short_press / ... / button_long_release
Button: the trailing number of the subtype (`button_1`, `button1`, `1`).

AUTOMATION-HA2612-2590 (Home Assistant 2026.12: ZHA / Zigbee buttons report triple, quadruple and "release after hold"):
- the presses `triple`, `quadruple` and `release` (release after hold) joined the families;
- every other PRESS trigger a device reports is typed too: its press is `other` and its word stays exactly the integration's (`type`), and a
  button that is not numbered (`turn_on`, `dim_up`, `left`) keeps its own subtype (`button` is then None). What is a press: a known family word,
  or a word with a press in it (press / release / push / click / hold / tap / single / double / ... / repeat / btn_) in the type or the subtype;
  `device_offline` or `device_shaken` stay locked. A numbered subtype out of range (`button_99`) stays locked as before.
- the bridge (custom_components/smplwise_bridge/config_policy.py) types exactly the same (the drift test compares both); a bridge before
  BRIDGE_PRESS_REQUIRED (services/automation_ext.py) knows only LEGACY_FAMILIES with a numbered button (`legacy_authorable`).
"""
from __future__ import annotations

import re
from typing import Any, Mapping

PRESSES = ("short", "double", "triple", "quadruple", "long", "release")  # the known press kinds, in the picker's order
OTHER = "other"  # a press in no family: the block keeps the integration's own word
FAMILIES: tuple[dict[str, str], ...] = (
    {"short": "remote_button_short_press", "double": "remote_button_double_press", "triple": "remote_button_triple_press",
     "quadruple": "remote_button_quadruple_press", "long": "remote_button_long_press", "release": "remote_button_long_release"},
    {"short": "single", "double": "double", "triple": "triple", "long": "long"},
    {"short": "single_push", "double": "double_push", "triple": "triple_push", "long": "long_push"},
    {"short": "short_press", "double": "double_press", "triple": "triple_press", "quadruple": "quadruple_press", "long": "long_press", "release": "long_release"},
    {"short": "button_short_press", "double": "button_double_press", "triple": "button_triple_press", "quadruple": "button_quadruple_press",
     "long": "button_long_press", "release": "button_long_release"},
)
# what a bridge before 0.10.12 types (KAV079-295): three presses, a numbered button
LEGACY_FAMILIES: tuple[tuple[str, str, str], ...] = (
    ("remote_button_short_press", "remote_button_double_press", "remote_button_long_press"),
    ("single", "double", "long"),
    ("single_push", "double_push", "long_push"),
    ("short_press", "double_press", "long_press"),
    ("button_short_press", "button_double_press", "button_long_press"),
)
_LEGACY_WORDS = frozenset(w for fam in LEGACY_FAMILIES for w in fam)
_PRESS_OF = {word: press for fam in FAMILIES for press, word in fam.items()}
_BUTTON_RE = re.compile(r"^(.*?)(\d{1,2})$")
_NUMBERED_RE = re.compile(r"\d+$")
WORD_RE = re.compile(r"^[A-Za-z0-9_-]{1,64}$")  # an integration's word (never a template, a space or a path)
PRESS_LIKE_RE = re.compile(r"press|release|push|click|hold|tap|single|double|triple|quadruple|quintuple|long|short|repeat|btn_", re.IGNORECASE)
# keys a typed button trigger may carry besides its own (everything else keeps the trigger locked)
TRIGGER_KEYS = frozenset({"trigger", "platform", "device_id", "domain", "type", "subtype", "id", "discovery_id", "metadata", "alias"})
CARRIED = ("discovery_id",)  # kept verbatim in the block's `extra` and written back (`metadata` / `alias` are carried by the model itself)
BUTTONS_MAX = 12


def word_ok(v: Any) -> bool:
    return isinstance(v, str) and bool(WORD_RE.match(v))


def press_of(ha_type: Any) -> str | None:
    """The known press kind of a family word (None: no family has it)."""
    return _PRESS_OF.get(ha_type) if isinstance(ha_type, str) else None


def press_kind(ha_type: Any) -> str:
    """The block's press: the known kind, else `other` (the integration's own word)."""
    return press_of(ha_type) or OTHER


def button_of(ha_subtype: Any) -> int | None:
    if not isinstance(ha_subtype, str):
        return None
    m = _BUTTON_RE.match(ha_subtype)
    if not m:
        return None
    n = int(m.group(2))
    return n if 1 <= n <= BUTTONS_MAX else None


def subtype_ok(ha_subtype: Any) -> bool:
    """A numbered button in range, or a named one (`turn_on`); a subtype ending in a number out of range (`button_99`) is not."""
    if not word_ok(ha_subtype):
        return False
    return button_of(ha_subtype) is not None or not _NUMBERED_RE.search(ha_subtype)


def is_press(ha_type: Any, ha_subtype: Any) -> bool:
    """A press trigger: a family word, or a press word in the type or the subtype."""
    if press_of(ha_type) is not None:
        return True
    return any(isinstance(w, str) and bool(PRESS_LIKE_RE.search(w)) for w in (ha_type, ha_subtype))


def type_for(ha_type: str, press: str) -> str | None:
    """The word of `press` in the family `ha_type` belongs to (None: not a known family / press). `other` keeps the integration's word
    itself (one that is in no family)."""
    if press == OTHER:
        return ha_type if word_ok(ha_type) and press_of(ha_type) is None else None
    for fam in FAMILIES:
        if ha_type in fam.values():
            return fam.get(press)
    return None


def subtype_for(ha_subtype: str, button: int | None) -> str | None:
    """The subtype of `button`: a number goes inside the stored numbered subtype; None keeps a named subtype (`turn_on`) itself."""
    if button is None:
        return ha_subtype if subtype_ok(ha_subtype) and button_of(ha_subtype) is None else None
    m = _BUTTON_RE.match(ha_subtype)
    if not m or not 1 <= int(button) <= BUTTONS_MAX:
        return None
    return f"{m.group(1)}{int(button)}"


def is_button_trigger(raw: Mapping[str, Any]) -> bool:
    """A stored device trigger the typed `button` block can hold exactly."""
    typ = raw.get("trigger") if raw.get("trigger") is not None else raw.get("platform")
    if typ != "device" or not all(k in TRIGGER_KEYS for k in raw):
        return False
    if not isinstance(raw.get("device_id"), str) or not raw["device_id"] or not isinstance(raw.get("domain"), str) or not raw["domain"]:
        return False
    if "id" in raw and not isinstance(raw["id"], str):
        return False
    if "discovery_id" in raw and not isinstance(raw["discovery_id"], str):
        return False
    return word_ok(raw.get("type")) and subtype_ok(raw.get("subtype")) and is_press(raw.get("type"), raw.get("subtype"))


def legacy_authorable(raw: Mapping[str, Any]) -> bool:
    """Whether a bridge before 0.10.12 types this trigger (its words then are three presses and a numbered button)."""
    return is_button_trigger(raw) and raw.get("type") in _LEGACY_WORDS and button_of(raw.get("subtype")) is not None


def key_of(device_id: str, ha_subtype: str, ha_type: str) -> str:
    """The identity of one press of one button (what "already used by another item" compares)."""
    return f"{device_id}|{ha_subtype}|{ha_type}"


def button_key(ha_subtype: str) -> str:
    """The picker's key of a button: its number, or its own subtype when it is not numbered."""
    n = button_of(ha_subtype)
    return str(n) if n is not None else ha_subtype


def buttons_from_triggers(triggers: list[Any]) -> list[dict[str, Any]]:
    """The buttons of one device from Home Assistant's trigger list (`device_automation/trigger/list`): per button (numbered first, then the
    named ones in the order reported) the presses it offers with their exact words - the known presses in PRESSES order, then the other
    presses in the order reported. Triggers that are not presses (a battery level, `device_offline`) are ignored."""
    by: dict[str, dict[str, Any]] = {}
    for t in triggers:
        if not isinstance(t, dict) or not is_button_trigger({k: v for k, v in t.items() if k in TRIGGER_KEYS} | {"trigger": "device"}):
            continue
        key = button_key(t["subtype"])
        b = by.setdefault(key, {"button": button_of(t["subtype"]), "key": key, "presses": {}})
        entry = {"press": press_kind(t["type"]), "ha_type": t["type"], "ha_subtype": t["subtype"], "domain": t["domain"]}
        if isinstance(t.get("discovery_id"), str):
            entry["discovery_id"] = t["discovery_id"]
        b["presses"].setdefault(t["type"], entry)
    order = {p: i for i, p in enumerate(PRESSES)}
    numbered = sorted((b for b in by.values() if b["button"] is not None), key=lambda b: b["button"])
    named = [b for b in by.values() if b["button"] is None]
    out = []
    for b in numbered + named:
        presses = list(b["presses"].values())
        known: list[dict[str, Any]] = []
        for p in sorted((p for p in presses if p["press"] != OTHER), key=lambda p: order[p["press"]]):
            if not any(q["press"] == p["press"] for q in known):  # one word per known press
                known.append(p)
        out.append({"button": b["button"], "key": b["key"], "presses": known + [p for p in presses if p["press"] == OTHER]})
    return out
