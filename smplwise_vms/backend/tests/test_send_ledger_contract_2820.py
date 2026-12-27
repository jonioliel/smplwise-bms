"""WA-LEDGER-KEYS-2820: every ledger of sent messages takes what `messaging_accounts.SendLedger` says, so the pacing may ask any of them the same question.
No WhatsApp and no network."""
from __future__ import annotations

import ast
import datetime as dt
import importlib
import inspect
import random
from pathlib import Path

import pytest

import smplwise
from smplwise.db import Database
from smplwise.services import messaging_accounts as ma, wa_pacing
from smplwise.services.tickets import outbox_store as obs

ROOT = Path(smplwise.__file__).parent
METHODS = ("record", "times", "last_at", "prune")
NOW = dt.datetime(2026, 12, 26, 20, 0, tzinfo=dt.timezone.utc)
DANGER, ORDINARY = ma.DANGER_USES[0], "tickets.messages"


def ledgers() -> dict[str, type]:
    """Every class of the package with both `times` and `last_at`, wherever it is written."""
    out = {}
    for path in ROOT.rglob("*.py"):
        source = path.read_text(encoding="utf-8")
        if "def last_at(" not in source:
            continue
        for node in ast.walk(ast.parse(source)):
            if isinstance(node, ast.ClassDef) and {"times", "last_at"} <= {f.name for f in node.body if isinstance(f, ast.FunctionDef)}:
                module = importlib.import_module("smplwise." + ".".join(path.relative_to(ROOT).with_suffix("").parts))
                out[node.name] = getattr(module, node.name)
    out.pop("SendLedger")
    return out


def taken(fn) -> dict[str, tuple]:
    return {n: (p.kind, p.default) for n, p in inspect.signature(fn).parameters.items()}


def test_every_ledger_takes_what_the_protocol_says():
    found = ledgers()
    assert {"MemorySendLedger", "SqliteSendLedger", "DbSendLedger", "BoundSendLedger"} <= set(found)
    wrong = [f"{name}.{m}" for name, cls in found.items() for m in METHODS if taken(getattr(cls, m, lambda: None)) != taken(getattr(ma.SendLedger, m))]
    assert not wrong, wrong
    assert taken(wa_pacing.Ledger.times) == taken(ma.SendLedger.times), "the shared budget names the same question"


@pytest.fixture()
def db(client, settings):
    return Database(settings.db_path)


def written(db, *uses: str) -> None:
    with db.connection() as conn:
        for i, use in enumerate(uses):
            ma.SqliteSendLedger(conn).record(account_key="k", use_key=use, recipient_key="r", kind="message", at=NOW - dt.timedelta(minutes=30 - i))


def test_the_ledger_of_the_requests_reads_the_rows_of_one_use(db):
    written(db, ORDINARY, DANGER, ORDINARY)
    led, since = obs.BoundSendLedger(db), NOW - dt.timedelta(hours=1)
    assert len(led.times(since=since)) == 3
    assert led.times(since=since, use_keys=ma.DANGER_USES) == [NOW - dt.timedelta(minutes=29)]
    assert len(led.times(since=since, recipient_key="r", kinds=("message",), use_keys=(ORDINARY,))) == 2 and led.times(since=since, use_keys=("none",)) == []


def test_a_message_of_a_request_may_leave_and_alerts_of_danger_take_none_of_its_allowance(db):
    gate = ma.PacingGate(obs.BoundSendLedger(db), random.Random(1))
    pacing = ma.Pacing(min_gap_s=5, jitter_s=0, per_recipient_hour=3)
    ask = dict(account_key="k", pacing=pacing, recipient_key="r", kind="message", now=NOW)
    written(db, *[DANGER] * 6, ORDINARY, ORDINARY)
    assert gate.check(**ask).allowed is True
    written(db, ORDINARY)
    assert (gate.check(**ask).allowed, gate.check(**ask).reason) == (False, "recipient")
