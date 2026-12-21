"""SUPPORT-WINDOW-2670: what an installer sees in a support window - the state of the system, its recorders and its cameras. Read only.

Built from the product's own reports (services/health_report, services/recorder_health), never from a second probe. Two allow-lists decide
what leaves: CHECKS (a health check added to the product later is not shown until somebody adds it here) and the fields copied by name
below. No people, no recordings, no audit rows, no `meta`, no address: every text also goes through the log export's redaction."""
from __future__ import annotations

import re
import sqlite3
from typing import Any

from ..i18n import localize
from . import log_export

CHECKS = frozenset({"db", "storage", "nvr", "go2rtc", "ha_sync", "bridge", "events_ingest", "events_derive", "discovery", "stream_sync", "video_webrtc",
                    "video_colour", "thumbnails", "exports", "backups", "recording_proof", "self_heal", "process_restarts", "portal_start"})
CHECK_PREFIXES = ("recorder_api_", "recorder_time_")


def is_shown(check_id: Any) -> bool:
    """HEALTH-SUPPORT-DOC-RULE-2760: the one rule. A check is in this document when the allow-list names it; a check the document does not show
    is not counted in its overall status either (a warning with no cause on the page would be a riddle). The system's own health screen
    shows and counts every check."""
    cid = str(check_id)
    return cid in CHECKS or cid.startswith(CHECK_PREFIXES)


def _text(value: Any, lang: str) -> str:
    return log_export.redact(str(localize(value, lang))) if value not in (None, "") else ""


def _checks(report: dict[str, Any], lang: str) -> list[dict[str, Any]]:
    return [{"id": str(c["id"]), "label": _text(c["label"], lang), "status": c["status"], "level": c["level"], "detail": _text(c["detail"], lang)}
            for c in report["checks"] if is_shown(c["id"])]


def _state(section: Any) -> str | None:
    return str(section["state"]) if isinstance(section, dict) and section.get("state") else None


def _recorder(r: dict[str, Any], lang: str) -> dict[str, Any]:
    api, disks, rec, ch, clock = (r.get(k) if isinstance(r.get(k), dict) else {} for k in ("api", "disks", "recording", "channels", "clock"))
    return {
        "id": str(r["id"]), "name": _text(r["name"], lang), "status": r["status"], "checked_at": r.get("checked_at"), "vendor": r.get("vendor"),
        "model": _text(r.get("model"), lang) or None, "firmware": _text(r.get("firmware"), lang) or None,
        "api": {"state": _state(api), "text": _text(api.get("text"), lang) or None, "latency_ms": api.get("latency_ms")},
        "disks": {"state": _state(disks), "free_pct": disks.get("free_pct"), "count": len(disks.get("items") or []) if disks.get("items") is not None else None},
        "recording": {"state": _state(rec), "recording": rec.get("recording"), "expected": rec.get("expected")},
        "channels": {"state": _state(ch), "connected": ch.get("connected"), "total": ch.get("total"),
                     "disconnected": [_text(d.get("name"), lang) for d in ch.get("disconnected") or []][:50]},
        "clock": {"state": _state(clock), "drift_s": clock.get("drift_s")},
    }


def _cameras(conn: sqlite3.Connection, lang: str) -> list[dict[str, Any]]:
    names = {r["id"]: r["name"] for r in conn.execute("SELECT id, name FROM recorders WHERE removed_at IS NULL").fetchall()}
    gone = {r[0] for r in conn.execute("SELECT id FROM recorders WHERE removed_at IS NOT NULL").fetchall()}
    rows = conn.execute("SELECT id, recorder_id, channel, alias, name_source, enabled, status, last_seen_at FROM cameras ORDER BY sort_order, channel").fetchall()
    return [{"id": r["id"], "name": _text(r["alias"] or r["name_source"] or str(r["channel"]), lang), "channel": r["channel"], "recorder_id": r["recorder_id"],
             "recorder_name": _text(names.get(r["recorder_id"]) or r["recorder_id"], lang), "status": r["status"], "enabled": bool(r["enabled"]),
             "last_seen_at": r["last_seen_at"]} for r in rows if r["recorder_id"] not in gone]


def build(settings: Any, conn: sqlite3.Connection, report: dict[str, Any], lang: str) -> dict[str, Any]:
    """`report`: services/health_report.build's answer (the caller runs it - it may ask the devices - outside its write lock)."""
    from . import health_levels, recorder_health
    from .health_report import status_among

    # HEALTH-SUPPORT-DOC-RULE-2760: the overall status counts the checks this document shows, no others
    status = status_among(report, is_shown)
    return {
        "status": status, "level": report["level"] if status == report["status"] else health_levels.level_of(status), "version": report["version"], "mode": report["mode"], "uptime_s": report["uptime_s"],
        "checked_at": report["checked_at"], "checks": _checks(report, lang),
        "recorders": [_recorder(r, lang) for r in recorder_health.view(conn, settings)], "cameras": _cameras(conn, lang),
    }


# ---------------------------------------------------------------- the diagnostics file

# What the log export keeps and a support window must not hand out: host names, user names and the names of the people the product knows.
# Applied after the export's own rules (services/log_export.RULES: credentials, tokens, addresses, serials, e-mail, phone), in this order.
# Limits (said on the card and in docs/changes/SUPPORT-WINDOW-2670.md): a name the product does not hold, written in free text without a
# key (`user=`, `name=` ...), and a host name without a scheme, a key or a known suffix, stay as they are. Code in a traceback is left
# alone where it can be told apart: nothing directly after a '.' or directly before a '(' is replaced.
NAME_MIN = 3  # shorter names are not looked for (they would cut ordinary words)
NAMES_MAX = 5000  # per source column
# every table and column of the product that holds a person's name (tests/test_support_window_2670.py checks that each one exists)
_NAME_SOURCES: tuple[tuple[str, tuple[str, ...]], ...] = (
    ("users", ("username", "display_name")), ("ha_managed_users", ("username", "display_name")), ("ticket_contacts", ("display_name",)),
    ("emergency_contacts", ("display_name",)), ("ticket_intake_known", ("display_name",)), ("ticket_portal_tech_requests", ("display_name",)),
    ("incident_checklist", ("contact_name",)),
)
_HOST_SUFFIXES = ("lan", "local", "localdomain", "home", "internal", "intranet", "corp", "arpa", "casa", "com", "net", "org", "io", "il", "co",
                  "app", "dev", "cloud", "me", "info", "biz", "eu", "uk", "de", "online", "site", "tech")
_VALUE = r"(?:\"[^\"]*\"|'[^']*'|[^\s,;&'\"}\]<>()]+)"
EXTRA_RULES: tuple[tuple[str, re.Pattern[str], str], ...] = (
    # the host of a URL (scheme://host, also after the export's own <credentials>@); an <ip> placeholder stays
    ("url_host", re.compile(r"(?i)\b([a-z][a-z0-9+.-]*://(?:<credentials>@)?)(?!<)[^\s/:'\"<>?#@\[\]]+"), r"\1<host>"),
    # host=, hostname=, server=, peer=, domain= : the value goes
    ("host_value", re.compile(r"(?i)([\"']?\b(?:host(?:[_ -]?name)?|server|peer|fqdn|domain)\b[\"']?\s*[:=]\s*)(?!<)" + _VALUE), r"\1<host>"),
    # a dotted name that ends like a host name (nvr-main.lan, myhome.example.org)
    # (not code: nothing right after a '.', nothing followed by '.' or '(' - `log.info(`, `request.app.state`)
    ("host_name", re.compile(r"(?i)(?<![\w.<-])(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:" + "|".join(_HOST_SUFFIXES) + r")(?![\w(.-])"), "<host>"),
    # user=, username=, login=, display 'x', name=, owner=, actor=, person= ... : the value goes, quoted or not
    ("user_value", re.compile(r"(?i)([\"']?\b(?:user(?:[_ -]?name)?|login|account|display(?:[_ -]?name)?|full[_ -]?name|name|owner|actor|person|resident|"
                              r"tenant|contact)\b[\"']?(?:\s*[:=]\s*|\s+(?=[\"'])))(?!<)" + _VALUE), r"\1<name>"),
)
_KEEP = frozenset({"at", "level", "correlation_id", "id", "status", "first_at", "last_at"})
_WORD = re.compile(r"\w+(?:[.'\-]\w+)*")  # a word; `dana.levi`, `o'brien`, `log.info` are one word each


class _Names:
    """The known names, looked up word by word (a dict of first words): one pass over the text, whatever the number of names. A name of
    several words matches those words with only spaces between them. `subn` has the shape of re.Pattern.subn."""

    def __init__(self, names: set[str]) -> None:
        self.first: dict[str, list[tuple[str, ...]]] = {}
        for name in names:
            words = tuple(w.lower() for w in _WORD.findall(name))
            if words:
                self.first.setdefault(words[0], []).append(words)
        for options in self.first.values():
            options.sort(key=len, reverse=True)

    def subn(self, repl: str, text: str) -> tuple[str, int]:
        if not self.first:
            return text, 0
        words = list(_WORD.finditer(text))
        out: list[str] = []
        pos = n = i = 0
        while i < len(words):
            size = self._match(text, words, i)
            start, end = words[i].start(), words[i + size - 1].end() if size else 0
            if size and not (start and text[start - 1] in ".<") and text[end:end + 1] not in ("(", ">"):
                out += [text[pos:start], repl]
                pos, n, i = end, n + 1, i + size
            else:
                i += 1
        return "".join(out) + text[pos:], n

    def _match(self, text: str, words: list[re.Match[str]], i: int) -> int:
        for option in self.first.get(words[i].group().lower(), ()):
            k = len(option)
            if i + k <= len(words) and all(words[i + j].group().lower() == option[j] and text[words[i + j - 1].end():words[i + j].start()].isspace()
                                           for j in range(1, k)):
                return k
        return 0


def _known_names(conn: sqlite3.Connection) -> _Names:
    """The user names and names of the people the product holds (_NAME_SOURCES). A source table missing from this database is skipped;
    a wrong column is an error (the test of the sources catches a rename)."""
    names: set[str] = set()
    for table, cols in _NAME_SOURCES:
        for col in cols:
            try:
                rows = conn.execute(f"SELECT DISTINCT {col} FROM {table} WHERE length({col}) >= ? LIMIT ?", (NAME_MIN, NAMES_MAX)).fetchall()
            except sqlite3.OperationalError as exc:
                if "no such table" not in str(exc):
                    raise
                continue
            names.update(n for n in (str(r[0] or "").strip() for r in rows) if len(n) >= NAME_MIN)
    return _Names(names)


def _scrub(value: Any, rules: tuple[tuple[str, Any, str], ...], counts: dict[str, int], key: str | None = None) -> Any:
    if isinstance(value, str):
        if key in _KEEP:
            return value
        for name, pat, repl in rules:
            value, n = pat.subn(repl, value)
            if n:
                counts[name] = counts.get(name, 0) + n
        return value
    if isinstance(value, list):
        return [_scrub(v, rules, counts, key) for v in value]
    if isinstance(value, dict):
        return {k: _scrub(v, rules, counts, k) for k, v in value.items()}
    return value


def diagnostics(conn: sqlite3.Connection, report: dict[str, Any], request_id: str | None) -> dict[str, Any]:
    """The diagnostics file of a support window: the log export of the last 24 hours (services/log_export.build, with its own redaction),
    with the health checks of `is_shown` only (their overall status too), and the rules above on top. The caller runs it outside its write
    lock (it reads names only)."""
    from .health_report import status_among

    # REVIEW-FIX-2760 (finding 5): the file follows the document's one rule - what it does not list is not in its overall status either
    allowed = {**report, "status": status_among(report, is_shown), "checks": [c for c in report.get("checks") or [] if is_shown(c.get("id"))]}
    doc = log_export.build(allowed, minutes=log_export.MAX_MINUTES, export_correlation_id=request_id)
    rules = (("known_name", _known_names(conn), "<name>"), *EXTRA_RULES)
    counts: dict[str, int] = {}
    for part in ("records", "errors", "health", "recommendations"):
        if doc.get(part) is not None:
            doc[part] = _scrub(doc[part], rules, counts)
    red = doc["redaction"]
    red["rules"] = [*red["rules"], *(name for name, _p, _r in rules)]
    red["replaced"] = dict(sorted({**red["replaced"], **{k: red["replaced"].get(k, 0) + v for k, v in counts.items()}}.items()))
    red["total"] += sum(counts.values())
    doc["excluded"] = [*doc["excluded"], "host names", "user names and the names of people the product knows"]
    return doc
