"""TENANTS-WA-2690 (docs/changes/TENANTS-WA-2690.md; design docs/changes/CR-TENANTS-2690.md section 9, docs/security/TENANTS_RESIDENT_GATE.md
sections 6, 7 and T13): the two WhatsApp uses of Tenant Relations on the shared platform number.

Negative first: a message never reaches a card without consent, a removed card, a changed number or (publishing, commercial site) a
card without the marketing consent; an inbound answer can only withdraw consent; a code never leaves after its two minutes, never
beyond the installation's allowance or the per-number caps, and the caller's answer is the same for every number (no database work on
the caller's thread); the residents' share holds under parallel senders and next to ticket traffic, so tickets keep their part of the
number; the handlers' allow-list is not consulted for a card with consent and still blocks every other sender exactly as before;
nothing logs, audits or stores a number, a code or a text. Then the flow: the uses in the account mapping and their fallback, a code
ahead of queued messages, urgent outside the share, the estimate of the preview.

Fakes only: the fake `ha-whatsapp` transport (tests/fake_ha_whatsapp.py) and the interface fake (tests/tenants_wa_fake.py); no Home
Assistant, no phone, no network."""
from __future__ import annotations

import datetime as dt
import json
import logging
import sqlite3
import threading
import time

import pytest
from conftest import seed_tree
from fake_ha_whatsapp import FakeHaWhatsapp, PairedAccount
from fastapi.testclient import TestClient
from tenants_wa_fake import FakeTenantsWa

from smplwise.db import now_iso
from smplwise.main import create_app
from smplwise.services import messaging_accounts as ma
from smplwise.services import messaging_runtime as mr
from smplwise.services import notify_whatsapp as nwa
from smplwise.services import wa_pacing, wa_policy
from smplwise.services.tenants import settings_doc as sd
from smplwise.services.tenants import store, wa
from smplwise.services.tenants.activity import SYSTEM
from smplwise.services.tickets.channel import NOT_SENT as CH_NOT_SENT
from smplwise.services.tickets.channel import OutboundMessage, Recipient
from smplwise.services.tickets.channel_whatsapp import WhatsAppChannel

API = "/api/v1"
ENTRY, ENTRY2 = "01JFAKEENTRYT", "01JFAKEENTRYU"
KEY, KEY2 = f"entry:{ENTRY}", f"entry:{ENTRY2}"
PHONE_KEY = "a" * 64
UTC = dt.timezone.utc
FAST = ma.Pacing(min_gap_s=0, jitter_s=0, per_hour=100, per_day=600)


# ---------------------------------------------------------------- the world

@pytest.fixture(autouse=True)
def _state(monkeypatch):
    monkeypatch.setattr(mr, "ws_connected", lambda: True)
    monkeypatch.setitem(ma.PACING_RANGES, "min_gap_s", (0, 600))  # the tests run without the 5-second gap unless they set one
    yield
    wa._reset()


class World:
    def __init__(self, settings, monkeypatch) -> None:
        self.app = create_app(settings)
        self.c = TestClient(self.app)
        assert self.c.get(f"{API}/me").status_code == 200
        self.ids = seed_tree(self.c)
        self.fake = FakeHaWhatsapp([PairedAccount(ENTRY, "15555550100"), PairedAccount(ENTRY2, "15555550200")])
        monkeypatch.setattr(nwa, "TRANSPORT", self.fake)
        self._rev = 0
        now = now_iso()
        with self.db.connection() as conn:
            for r in self.fake.mirror_rows():
                conn.execute("INSERT INTO ha_entities(entity_id, unique_id, platform, config_entry_id, domain, device_class, state, available, disabled, name, "
                             "first_seen_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?, ?)",
                             (r.entity_id, r.unique_id, r.platform, r.config_entry_id, r.domain, r.device_class, r.state, int(r.available), int(r.disabled), now, now))
            wa_pacing.store_config(conn, wa_pacing.PacerConfig(mode="off"))  # the class budget has its own test below
        self.module(True)
        self.setting(pairing__phones_per_unit=20)  # many cards on one test apartment
        self.map({"tickets.messages": KEY})
        with self.db.connection() as conn:
            self.unit = store.create_unit(conn, floor_id=self.ids["floor2"], label="5", actor=SYSTEM)["id"]
            self.unit2 = store.create_unit(conn, floor_id=self.ids["floor3"], label="9", actor=SYSTEM)["id"]
        self._n = 0

    @property
    def db(self):
        return self.app.state.db

    @property
    def worker(self):
        return wa.worker_for(self.db)

    def module(self, on: bool) -> None:
        with self.db.connection() as conn:
            conn.execute("INSERT INTO settings(key, value) VALUES ('tenants.enabled', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
                         ("true" if on else "false",))

    def setting(self, **values) -> None:
        with self.db.connection() as conn:
            doc, _changes, sw = sd.plan(conn, values={k.replace("__", "."): v for k, v in values.items()})
            sd.write(conn, doc, sw)

    def map(self, uses: dict[str, str], pacing: ma.Pacing = FAST) -> None:
        self._rev += 1
        with self.db.connection() as conn:
            mr.store_doc(conn, ma.MappingDoc(self._rev, (ma.Account(KEY, "discovered", label="משרד", pacing=pacing),
                                                         ma.Account(KEY2, "discovered", label="שני", pacing=pacing)), uses))

    def card(self, *, consent: str = "yes", lang: str = "he", marketing: str = "unknown", unit: str | None = None, name: str = "דנה כהן") -> dict:
        self._n += 1
        phone = f"05055{self._n:05d}"
        with self.db.connection() as conn:
            c = store.create_card(conn, unit_id=unit or self.unit, fields={"name": name, "phone": phone, "wa_consent": consent, "lang": lang,
                                                                         "marketing_consent": marketing}, actor=SYSTEM)
        return c

    def settle(self, timeout: float = 20.0) -> None:
        assert self.worker.drain(timeout), "the tenants whatsapp worker did not settle"

    def tick(self) -> None:
        self.worker.make_due()
        self.settle()

    def age_ledger(self, by: dt.timedelta = dt.timedelta(hours=1, minutes=1)) -> None:
        with self.db.connection() as conn:
            for rid, at in conn.execute("SELECT id, at FROM messaging_send_ledger").fetchall():
                t = dt.datetime.fromisoformat(at.replace("Z", "+00:00")) - by
                conn.execute("UPDATE messaging_send_ledger SET at = ? WHERE id = ?", (t.strftime("%Y-%m-%dT%H:%M:%S.%f")[:-3] + "Z", rid))

    def ledger(self) -> list[dict]:
        with self.db.connection(mode="read") as conn:
            return [dict(r) for r in conn.execute("SELECT * FROM messaging_send_ledger ORDER BY id").fetchall()]

    def audits(self, action: str = "tenants.whatsapp.send") -> list[dict]:
        with self.db.connection(mode="read") as conn:
            return [dict(r) for r in conn.execute("SELECT * FROM audit_log WHERE action = ? ORDER BY id", (action,)).fetchall()]

    def activity(self, card_id: str, action: str) -> list[dict]:
        with self.db.connection(mode="read") as conn:
            return [dict(r) for r in conn.execute("SELECT * FROM tenant_activity WHERE card_id = ? AND action = ? ORDER BY id", (card_id, action)).fetchall()]

    def texts(self) -> list[str]:
        return self.fake.sent_texts()

    def message(self, card: dict, text: str = "מחר אין מים בין 9 ל-11", **kw) -> wa.Handle:
        return wa.send_message(self.db, card_id=card["id"], text=text, **kw)

    def code(self, card_or_key, code: str = "482913", **kw) -> wa.Handle:
        key = card_or_key["phone_key"] if isinstance(card_or_key, dict) else card_or_key
        return wa.send_code(self.db, phone_key=key, code=code, minutes=kw.pop("minutes", 5), **kw)


@pytest.fixture()
def w(settings, monkeypatch):
    return World(settings, monkeypatch)


def state(h: wa.Handle) -> tuple[str, str | None] | None:
    o = h.outcome()
    return (o.state, o.reason) if o else None


# ---------------------------------------------------------------- the interface and its fake

def test_send_code_checks_its_arguments_before_anything_else():
    for bad in ({"code": "12345"}, {"code": "12345a"}, {"minutes": 1}, {"minutes": 11}, {"minutes": True}, {"lang": "fr"},
                {"ref": "has space"}, {"ref": "x" * 65}):
        kw = {"phone_key": PHONE_KEY, "code": "123456", "minutes": 5, **bad}
        with pytest.raises(ValueError):
            wa.send_code(object(), **kw)


def test_send_message_checks_its_arguments():
    with pytest.raises(ValueError):
        wa.send_message(object(), card_id="", text="שלום")
    with pytest.raises(ValueError):
        wa.send_message(object(), card_id="c1", text="   ")


def test_the_fake_records_and_finishes_with_the_callback(monkeypatch):
    fake = FakeTenantsWa.install(monkeypatch)
    seen: list[wa.Outcome] = []
    h = wa.send_code(object(), phone_key=PHONE_KEY, code="654321", minutes=5, ref="att1", on_outcome=seen.append)
    assert fake.last_code(PHONE_KEY) == "654321"
    assert h.done() and h.outcome().state == wa.SENT and h.outcome().ref == "att1" and h.use == wa.USE_CODES
    assert seen == [h.outcome()]
    assert "654321" not in repr(h) and PHONE_KEY not in repr(h)


def test_the_fake_can_hold_and_settle(monkeypatch):
    fake = FakeTenantsWa.install(monkeypatch, hold=True)
    seen: list[str] = []
    h = wa.send_message(object(), card_id="c1", text="שלום\x07 לכולם", ref="r1", on_outcome=lambda o: seen.append(o.state))
    assert not h.done() and h.outcome() is None
    assert fake.messages[0].text == "שלום לכולם"  # controls removed before the sending side sees the text
    assert fake.settle(h, wa.UNDELIVERED, "deadline")
    assert not fake.settle(h, wa.SENT)  # once only
    assert seen == [wa.UNDELIVERED] and h.outcome().reason == "deadline"


def test_a_cancelled_handle_reports_it():
    h = wa.Handle(wa.USE_MESSAGES, "r")
    assert h.cancel() and h.cancelled
    wa.complete(h, wa.CANCELLED, "withdrawn")
    assert not h.cancel()


# ---------------------------------------------------------------- uniform answers (security document T1, section 6)

def test_send_code_answers_the_same_for_every_number_with_no_database_work(w, monkeypatch):
    known = w.card()
    caller = threading.get_ident()
    opened: list[int] = []
    real = type(w.db).connection

    def watch(self, *a, **kw):
        opened.append(threading.get_ident())
        return real(self, *a, **kw)

    monkeypatch.setattr(type(w.db), "connection", watch)
    w.worker  # the thread exists before the timing (its creation is a one-off of the process)
    handles, spent = [], []
    for key in (known["phone_key"], PHONE_KEY, "", known["phone_key"]):  # known, unknown, empty, known again (over the per-minute cap)
        t0 = time.perf_counter()
        handles.append(wa.send_code(w.db, phone_key=key, code="482913", minutes=5, ref="att"))
        spent.append(time.perf_counter() - t0)
    assert caller not in opened, "the caller's thread opened a database connection"
    assert all(type(h) is wa.Handle and h.use == wa.USE_CODES and h.ref == "att" for h in handles)
    assert max(spent) < 0.05
    w.settle()
    assert [state(h) for h in handles] == [(wa.SENT, None), (wa.NOT_SENT, "no_card"), (wa.NOT_SENT, "no_card"),
                                           (wa.UNDELIVERED, "recipient_cap")]
    assert len(w.texts()) == 1


# ---------------------------------------------------------------- the uses, the mapping and the fallback

def test_unmapped_uses_follow_the_notifications_then_the_tickets_number(w):
    def resolved() -> tuple[str | None, str | None]:
        with w.db.connection(mode="read") as conn:
            svc = mr.service(conn)
            m, c = svc.resolve(wa.USE_MESSAGES), svc.resolve(wa.USE_CODES)
        return (m.key if m else None, c.key if c else None)

    w.map({"tickets.messages": KEY})
    assert resolved() == (KEY, KEY)
    w.map({"tickets.messages": KEY, "notifications.whatsapp": KEY2})
    assert resolved() == (KEY2, KEY2)
    w.map({"tickets.messages": KEY2, "notifications.whatsapp": KEY2, wa.USE_MESSAGES: KEY})
    assert resolved() == (KEY, KEY)  # the codes follow the residents' messages first
    w.map({"tickets.messages": KEY2, wa.USE_MESSAGES: KEY, wa.USE_CODES: KEY2})
    assert resolved() == (KEY, KEY2)
    w.map({})
    assert resolved() == (None, None)
    with w.db.connection(mode="read") as conn:  # an existing inheriting use is unchanged: no fallback of its own
        reg, doc = mr.registry(conn), ma.MappingDoc(1, (), {"notifications.whatsapp": KEY})
        assert ma.resolve_key(doc, reg, "tickets.codes") is None


def test_the_settings_view_shows_the_uses_while_the_module_is_on(w):
    w.map({"tickets.messages": KEY, "notifications.whatsapp": KEY2})
    view = w.c.get(f"{API}/messaging/whatsapp").json()
    uses = {u["key"]: u for u in view["uses"]}
    assert uses[wa.USE_MESSAGES]["resolved"] == KEY2 and uses[wa.USE_MESSAGES]["inherits"] == "notifications.whatsapp"
    assert uses[wa.USE_MESSAGES]["inherits_label"] and uses[wa.USE_MESSAGES]["value"] is None
    assert uses[wa.USE_CODES]["inherits"] == wa.USE_MESSAGES and uses[wa.USE_CODES]["resolved"] == KEY2
    assert wa.USE_MESSAGES in next(a for a in view["accounts"] if a["key"] == KEY2)["uses"]
    assert view["modules"]["tenants"] == "קשרי דיירים"
    w.module(False)
    view = w.c.get(f"{API}/messaging/whatsapp").json()
    assert not {u["key"] for u in view["uses"]} & {wa.USE_MESSAGES, wa.USE_CODES}
    # a mapping of the two uses is accepted (Settings > messaging channel) once the module is on
    w.module(True)
    body = {"revision": view["revision"], "accounts": [{"key": KEY, "kind": "discovered"}, {"key": KEY2, "kind": "discovered"}],
            "uses": {"tickets.messages": KEY, wa.USE_MESSAGES: KEY2}}
    r = w.c.put(f"{API}/messaging/whatsapp", json=body)
    assert r.status_code == 200, r.text
    assert {u["key"]: u for u in w.c.get(f"{API}/messaging/whatsapp").json()["uses"]}[wa.USE_MESSAGES]["value"] == KEY2


def test_nothing_is_sent_while_the_module_is_off_or_no_number_resolves(w):
    card = w.card()
    w.module(False)
    h1, h2 = w.message(card), w.code(card)
    w.settle()
    assert state(h1) == (wa.NOT_SENT, "module_off") and state(h2) == (wa.NOT_SENT, "module_off")
    w.module(True)
    w.map({})
    h3, h4 = w.message(card), w.code(card)
    w.settle()
    assert state(h3) == (wa.NOT_SENT, "channel_unavailable") and state(h4) == (wa.NOT_SENT, "channel_unavailable")
    assert w.fake.calls == [] and w.ledger() == []


# ---------------------------------------------------------------- consent basis

def test_a_message_goes_only_to_a_card_with_consent(w):
    yes, unknown, no = w.card(consent="yes"), w.card(consent="unknown"), w.card(consent="no")
    handles = [w.message(c) for c in (yes, unknown, no)]
    w.settle()
    assert [state(h) for h in handles] == [(wa.SENT, None), (wa.NOT_SENT, "no_consent"), (wa.NOT_SENT, "no_consent")]
    assert len(w.fake.calls) == 1 and w.fake.calls[0]["data"]["target"] == yes["phone"]
    assert w.fake.calls[0]["data"]["account"] == ENTRY


def test_a_changed_number_or_a_removed_card_stops_a_queued_message(w):
    a, b = w.card(), w.card()
    w.map({"tickets.messages": KEY}, pacing=ma.Pacing(min_gap_s=60, jitter_s=0))
    with w.db.connection() as conn:  # the number's gap is busy: both messages wait
        ma.SqliteSendLedger(conn).record(account_key=KEY, use_key="tickets.messages", recipient_key="x" * 64, kind="message", at=dt.datetime.now(UTC))
    ha, hb = w.message(a), w.message(b)
    w.settle()
    assert not ha.done() and not hb.done()
    with w.db.connection() as conn:
        store.update_card(conn, a["id"], a["revision"], {"phone": "0509999999"}, actor=SYSTEM)  # clears the consent (CORE)
        store.remove_card(conn, b["id"], b["revision"], actor=SYSTEM)
    w.age_ledger()
    w.tick()
    assert state(ha) == (wa.NOT_SENT, "no_consent") and state(hb) == (wa.NOT_SENT, "no_card")
    assert w.fake.calls == []


def test_an_opt_out_takes_effect_before_the_next_send(w):
    card = w.card()
    w.map({"tickets.messages": KEY}, pacing=ma.Pacing(min_gap_s=60, jitter_s=0))
    with w.db.connection() as conn:
        ma.SqliteSendLedger(conn).record(account_key=KEY, use_key="tickets.messages", recipient_key="x" * 64, kind="message", at=dt.datetime.now(UTC))
    h = w.message(card)
    w.settle()
    assert not h.done()
    with w.db.connection() as conn:
        assert wa.withdraw_consent(conn, card_id=card["id"], via="app", actor=SYSTEM)
        assert not wa.withdraw_consent(conn, card_id=card["id"], via="app", actor=SYSTEM)  # already withdrawn: no second row
        with pytest.raises(ValueError):
            wa.withdraw_consent(conn, card_id=card["id"], via="phone", actor=SYSTEM)
    w.age_ledger()
    w.tick()
    assert state(h) == (wa.NOT_SENT, "no_consent") and w.fake.calls == []
    rows = w.activity(card["id"], "consent.changed")
    assert json.loads(rows[-1]["detail_json"]) == {"from": "yes", "to": "no", "via": "app"}


def test_an_inbound_answer_can_only_withdraw(w):
    a = w.card(consent="yes")
    b = w.card(consent="unknown", unit=w.unit2)
    with w.db.connection() as conn:  # the same number on a card in another apartment
        conn.execute("UPDATE tenant_cards SET phone = ?, phone_key = ? WHERE id = ?", (a["phone"], a["phone_key"], b["id"]))
    with w.db.connection() as conn:
        for text in ("כן", "START", "yes", "אני מסכים", "", None, "הסר בבקשה"):
            assert wa.inbound_opt_out(conn, phone_key=a["phone_key"], text=text) == []
        assert wa.inbound_opt_out(conn, phone_key=PHONE_KEY, text="STOP") == []
        assert sorted(wa.inbound_opt_out(conn, phone_key=a["phone_key"], text="  הסר. ")) == sorted([a["id"], b["id"]])
        assert wa.inbound_opt_out(conn, phone_key=a["phone_key"], text="Stop") == []  # already withdrawn
        rows = {r[0]: r[1:] for r in conn.execute("SELECT id, wa_consent, wa_consent_via FROM tenant_cards").fetchall()}
    assert rows[a["id"]] == ("no", "inbound") and rows[b["id"]] == ("no", "inbound")
    assert wa.is_opt_out_word("UNSUBSCRIBE") and wa.is_opt_out_word("הסרה") and not wa.is_opt_out_word("stop now")
    # nothing in this module can turn a consent on: the only writer of `yes` is the card's own edit (CORE) or the app (PRIVACY)
    src = (wa.__file__ and open(wa.__file__, encoding="utf-8").read())
    assert "wa_consent = 'yes'" not in src and "wa_consent='yes'" not in src


def test_publishing_on_a_commercial_site_needs_the_marketing_consent_and_carries_the_opt_out(w):
    plain, marketing = w.card(), w.card(marketing="yes", lang="en")
    h0 = w.message(plain, publishing=True)  # residential: no marketing consent needed, no opt-out line
    w.settle()
    assert state(h0) == (wa.SENT, None) and "הסר" not in w.texts()[-1]
    w.setting(site__kind="commercial")
    h1, h2 = w.message(plain, publishing=True), w.message(marketing, text="Sale on Friday", publishing=True)
    h3 = w.message(plain)  # a building notice (not publishing) needs only the WhatsApp consent
    w.settle()
    assert state(h1) == (wa.NOT_SENT, "marketing_consent") and state(h2) == (wa.SENT, None) and state(h3) == (wa.SENT, None)
    assert w.texts()[1] == "Sale on Friday\n\n" + wa.OPT_OUT_LINE["en"]


def test_a_pairing_code_needs_no_stored_consent_and_its_text_has_no_link_or_name(w):
    he, en = w.card(consent="unknown", name="רונית לוי"), w.card(consent="unknown", lang="en", name="Ron Levi")
    h1, h2 = w.code(he, code="482913"), w.code(en, code="771205", minutes=7)
    w.settle()
    assert state(h1) == (wa.SENT, None) and state(h2) == (wa.SENT, None)
    t_he, t_en = w.texts()
    assert "482913" in t_he and "5 דקות" in t_he and "771205" in t_en and "7 minutes" in t_en
    for t, name in ((t_he, "רונית"), (t_en, "Ron")):
        assert "http" not in t and "www" not in t and "/" not in t and name not in t and "מבנה" not in t and "אתר" not in t
    w.age_ledger(dt.timedelta(minutes=2))  # past the number's one-a-minute cap
    h3 = w.code(en, code="771206", lang="he")
    w.settle()
    assert state(h3) == (wa.SENT, None) and "771206" in w.texts()[-1] and "דקות" in w.texts()[-1]


# ---------------------------------------------------------------- the share (CR section 9)

def test_a_use_limit_counts_only_its_own_uses():
    gate, now = ma.PacingGate(ma.MemorySendLedger()), dt.datetime(2026, 12, 15, 10, tzinfo=UTC)
    pacing = ma.Pacing(min_gap_s=0, jitter_s=0, per_hour=10, per_day=100)
    share = ma.share_limits((wa.USE_MESSAGES,), pacing, 50)
    assert [s.cap for s in share] == [5, 50]
    took = [gate.reserve(account_key=KEY, pacing=pacing, use_key=wa.USE_MESSAGES, recipient_key=f"r{i}", kind="message", now=now, limits=share)
            for i in range(8)]
    assert sum(1 for d, r in took if r) == 5 and took[-1][0].reason == "share_hour"
    assert took[-1][0].not_before == now + dt.timedelta(hours=1)
    tickets = [gate.reserve(account_key=KEY, pacing=pacing, use_key="tickets.messages", recipient_key=f"t{i}", kind="message", now=now)[1]
               for i in range(6)]
    assert sum(1 for r in tickets if r) == 5  # the rest of the number's hour is the tickets'
    other = gate.reserve(account_key=KEY2, pacing=pacing, use_key=wa.USE_MESSAGES, recipient_key="z", kind="message", now=now, limits=share)
    assert other[1] is not None  # a share is per number
    zero = ma.share_limits((wa.USE_MESSAGES,), ma.Pacing(per_hour=1, per_day=1), 50)
    assert gate.reserve(account_key="entry:Z", pacing=ma.Pacing(per_hour=1, per_day=1), use_key=wa.USE_MESSAGES, recipient_key="q",
                        kind="message", now=now, limits=zero)[0].reason in ("share_hour", "share_day")  # no round-up: 0 slots wait
    allowance = ma.UseLimit((wa.USE_CODES,), dt.timedelta(hours=1), 2, "allowance", account=False)
    for acc, ok in ((KEY, True), (KEY2, True), ("entry:Z", False)):  # across numbers: the installation's allowance
        d, _ = gate.reserve(account_key=acc, pacing=FAST, use_key=wa.USE_CODES, recipient_key=acc, kind="code", now=now, limits=[allowance])
        assert d.allowed is ok


def test_the_share_holds_under_parallel_senders_next_to_ticket_traffic(w):
    pacing = ma.Pacing(min_gap_s=0, jitter_s=0, per_hour=20, per_day=100)
    share = ma.share_limits((wa.USE_MESSAGES,), pacing, 50)
    start = threading.Barrier(10)
    errors: list[BaseException] = []

    def sender(use: str, n: int, tag: str) -> None:
        gate = ma.PacingGate(mr.DbSendLedger(w.db))
        try:
            start.wait(10)
            for i in range(n):
                for _ in range(100):  # a row written by another thread after this one read the clock is a `gap`: read it again
                    d, _r = gate.reserve(account_key=KEY, pacing=pacing, use_key=use, recipient_key=f"{tag}-{i}", kind="message",
                                         now=dt.datetime.now(UTC), limits=share if use == wa.USE_MESSAGES else ())
                    if d.allowed or d.reason != "gap":
                        break
        except BaseException as e:  # noqa: BLE001
            errors.append(e)

    threads = [threading.Thread(target=sender, args=(wa.USE_MESSAGES, 6, f"m{k}")) for k in range(6)]
    threads += [threading.Thread(target=sender, args=("tickets.messages", 3, f"t{k}")) for k in range(4)]
    for t in threads:
        t.start()
    for t in threads:
        t.join(60)
    assert not errors
    rows = w.ledger()
    by_use = {u: sum(1 for r in rows if r["use_key"] == u) for u in (wa.USE_MESSAGES, "tickets.messages")}
    assert 8 <= by_use[wa.USE_MESSAGES] <= 10, by_use  # never above the share, 36 tries in parallel
    assert by_use["tickets.messages"] >= 10, by_use  # the tickets always keep at least the rest of the number's hour
    assert len(rows) == 20  # the number's ceiling, never passed


def test_the_worker_keeps_to_the_share_and_urgent_goes_outside_it(w):
    w.map({"tickets.messages": KEY}, pacing=ma.Pacing(min_gap_s=0, jitter_s=0, per_hour=10, per_day=100))
    cards = [w.card(unit=w.unit if i % 2 else w.unit2) for i in range(8)]
    handles = [w.message(c) for c in cards]
    w.settle()
    assert sum(1 for h in handles if state(h) == (wa.SENT, None)) == 5
    waiting = [h for h in handles if not h.done()]
    assert len(waiting) == 3
    # tickets are not queued behind the residents' messages: the rest of the number's hour is theirs
    gate = ma.PacingGate(mr.DbSendLedger(w.db))
    pacing = ma.Pacing(min_gap_s=0, jitter_s=0, per_hour=10, per_day=100)
    for i in range(5):
        assert gate.reserve(account_key=KEY, pacing=pacing, use_key="tickets.messages", recipient_key=f"t{i}", kind="message", now=dt.datetime.now(UTC))[1]
    # urgent ignores the share but never the number's ceiling (10 an hour, all used now)
    urgent = w.message(w.card(), urgent=True)
    w.settle()
    assert not urgent.done()
    w.age_ledger()
    w.tick()
    assert state(urgent) == (wa.SENT, None)
    assert sum(1 for h in waiting if state(h) == (wa.SENT, None)) == 3


def test_the_share_setting_is_read_at_send_time(w):
    w.map({"tickets.messages": KEY}, pacing=ma.Pacing(min_gap_s=0, jitter_s=0, per_hour=10, per_day=100))
    w.setting(messages__whatsapp_share_pct=20)
    handles = [w.message(w.card()) for _ in range(4)]
    w.settle()
    assert sum(1 for h in handles if h.done()) == 2


def test_residents_stay_inside_the_class_budget_so_tickets_and_alerts_keep_headroom(w):
    with w.db.connection() as conn:
        wa_pacing.store_config(conn, wa_pacing.PacerConfig(mode="conservative"))  # 10 a minute, 5 in 10 seconds
    handles = [w.message(w.card()) for _ in range(5)]
    w.settle()
    sent = sum(1 for h in handles if state(h) == (wa.SENT, None))
    assert sent == 5 * wa_pacing.SHARE_PCT[wa_pacing.CLASS_REMINDER] // 100  # 3 of the burst of 5
    with w.db.connection(mode="read") as conn:
        pacer = mr.pacer_on(conn)
        assert pacer.admit(account_key=KEY, pacing=FAST, klass=wa_pacing.CLASS_TICKET, now=dt.datetime.now(UTC)).allowed
        assert pacer.admit(account_key=KEY, pacing=FAST, klass=wa_pacing.CLASS_ALERT, now=dt.datetime.now(UTC)).allowed
        assert not pacer.admit(account_key=KEY, pacing=FAST, klass=wa_pacing.CLASS_REMINDER, now=dt.datetime.now(UTC)).allowed


def test_a_platform_slow_down_backs_off_the_number(w):
    card = w.card()
    with w.db.connection() as conn:
        wa_pacing.store_config(conn, wa_pacing.PacerConfig(mode="conservative"))
    w.fake.queue("http429")
    h = w.message(card)
    w.settle()
    assert not h.done()  # the message waits; nothing left
    with w.db.connection(mode="read") as conn:
        assert conn.execute("SELECT COUNT(*) FROM wa_pacing_state WHERE scope = ?", (f"account:{KEY}",)).fetchone()[0] == 1
    assert w.ledger() == []  # the reservation of a send that did not leave was released


# ---------------------------------------------------------------- pairing codes (security document section 6, T13)

def test_a_code_overtakes_queued_broadcasts(w):
    cards = [w.card() for _ in range(3)]
    target = w.card(consent="unknown")
    w.map({"tickets.messages": KEY}, pacing=ma.Pacing(min_gap_s=30, jitter_s=0))
    with w.db.connection() as conn:  # the number's gap is busy: everything waits
        ma.SqliteSendLedger(conn).record(account_key=KEY, use_key="tickets.messages", recipient_key="x" * 64, kind="message", at=dt.datetime.now(UTC))
    messages = [w.message(c) for c in cards]
    code = w.code(target, code="300400")
    w.settle()
    assert not code.done() and not any(h.done() for h in messages)
    w.age_ledger()
    w.tick()
    assert state(code) == (wa.SENT, None) and "300400" in w.texts()[0]
    assert not any(h.done() for h in messages)  # the code took the slot; the messages wait for the next gap


def test_a_message_never_takes_a_slot_while_a_code_waits(w):
    card = w.card()
    waiting = wa._Job(wa.Handle(wa.USE_CODES, "att"), "code", phone_key=PHONE_KEY, code="123456")
    w.worker.schedule(100.0, waiting)  # a code that waits for its turn
    h = w.message(card)
    w.settle()
    assert not h.done() and w.fake.calls == []
    with w.worker.lock:
        due = {id(e[-1]): e[0] for e in w.worker.heap}
    assert due[id(next(e[-1] for e in w.worker.heap if e[-1].kind == "message"))] >= due[id(waiting)]


def test_undelivered_code_cancelled(w):
    card = w.card()
    w.map({"tickets.messages": KEY}, pacing=ma.Pacing(min_gap_s=600, jitter_s=0))
    with w.db.connection() as conn:  # the gap ends after the code's two minutes: it is never sent late
        ma.SqliteSendLedger(conn).record(account_key=KEY, use_key="tickets.messages", recipient_key="x" * 64, kind="message", at=dt.datetime.now(UTC))
    h = w.code(card)
    w.settle()
    assert state(h) == (wa.UNDELIVERED, "rate_limited")
    # an account that is down: the code looks again inside its deadline, then ends undelivered - and never leaves afterwards
    w.map({"tickets.messages": KEY2})
    w.fake.accounts[1].connected = False
    with w.db.connection() as conn:
        conn.execute("UPDATE ha_entities SET state = 'off' WHERE config_entry_id = ? AND domain = 'binary_sensor'", (ENTRY2,))
    h2 = w.code(card, code="111222")
    w.settle()
    assert not h2.done()
    h2.queued_at -= wa.CODE_DEADLINE_S + 1
    w.tick()
    assert state(h2) == (wa.UNDELIVERED, "channel_down")
    assert w.fake.calls == [] and [r for r in w.ledger() if r["use_key"] == wa.USE_CODES] == []


def test_codes_have_their_own_caps_per_number(w):
    card = w.card()
    h1, h2 = w.code(card, code="100001"), w.code(card, code="100002")
    w.settle()
    assert state(h1) == (wa.SENT, None) and state(h2) == (wa.UNDELIVERED, "recipient_cap")  # 1 a minute
    for n in range(2):
        w.age_ledger(dt.timedelta(minutes=2))
        h = w.code(card, code=f"10001{n}")
        w.settle()
        assert state(h) == (wa.SENT, None)
    w.age_ledger(dt.timedelta(minutes=2))
    h4 = w.code(card, code="100020")
    w.settle()
    assert state(h4) == (wa.UNDELIVERED, "recipient_cap")  # 3 an hour
    # codes do not count against the per-recipient MESSAGE cap (4 an hour)
    msgs = [w.message(card) for _ in range(4)]
    w.settle()
    assert all(state(m) == (wa.SENT, None) for m in msgs)


def test_codes_cannot_starve_other_uses(w):
    w.setting(pairing__code_allowance_hour=5)
    cards = [w.card(unit=w.unit if i < 4 else w.unit2) for i in range(8)]
    handles = [w.code(c, code=f"20000{i}") for i, c in enumerate(cards)]
    w.settle()
    assert [state(h) for h in handles].count((wa.SENT, None)) == 5
    assert [state(h) for h in handles].count((wa.UNDELIVERED, "allowance")) == 3
    rows = w.ledger()
    assert sum(1 for r in rows if r["use_key"] == wa.USE_CODES) == 5 and all(r["kind"] == "code" for r in rows)
    gate = ma.PacingGate(mr.DbSendLedger(w.db))  # the tickets still have the number
    assert gate.reserve(account_key=KEY, pacing=FAST, use_key="tickets.messages", recipient_key="t", kind="message", now=dt.datetime.now(UTC))[1]
    # the allowance is the installation's: a second number does not double it
    w.map({"tickets.messages": KEY, wa.USE_CODES: KEY2})
    h = w.code(w.card(unit=w.unit2), code="299999")
    w.settle()
    assert state(h) == (wa.UNDELIVERED, "allowance")


# ---------------------------------------------------------------- the allow-list does not apply to these two uses only

def test_the_allow_list_does_not_block_a_card_with_consent_and_still_blocks_everything_else(w):
    card = w.card()
    with w.db.connection() as conn:
        wa_policy.store(conn, wa_policy.WaPolicy(enforce=True))  # enforcement on, nobody listed
    hm, hc = w.message(card), w.code(card)
    w.settle()
    assert state(hm) == (wa.SENT, None) and state(hc) == (wa.SENT, None)
    assert w.audits("messaging.whatsapp.recipient_blocked") == []
    # any other sender (tickets, notifications, reports) is still held to the list, unchanged
    svc = mr.accounts_service(w.db)
    acc = svc.resolve("tickets.messages")
    other = WhatsAppChannel(nwa.transport(), svc).send(OutboundMessage(outbox_id="o1", channel="whatsapp", purpose="notify",
                                                                       recipient=Recipient(None, phone=card["phone"]), text="x", account=acc))
    assert other.outcome == CH_NOT_SENT and other.outcome_code == wa_policy.BLOCKED_CODE
    assert len(w.audits("messaging.whatsapp.recipient_blocked")) == 1
    assert len(w.fake.calls) == 2


def test_the_policy_card_names_the_uses_the_list_does_not_apply_to(w):
    keys = {u["key"] for u in w.c.get(f"{API}/messaging/whatsapp/policy").json()["exempt_uses"]}
    assert keys == {wa.USE_MESSAGES, wa.USE_CODES}
    w.module(False)
    assert w.c.get(f"{API}/messaging/whatsapp/policy").json()["exempt_uses"] == []
    with w.db.connection(mode="read") as conn:  # no other use of the installation is exempt
        assert {s.key for s in mr.registry(conn).all() if not s.allow_list} == {wa.USE_MESSAGES, wa.USE_CODES}


# ---------------------------------------------------------------- audit, ledger and logs carry no number, code or text

def test_every_send_has_a_ledger_row_and_a_content_free_audit_and_activity_row(w, caplog):
    caplog.set_level(logging.DEBUG)
    card, other = w.card(), w.card(consent="no")
    seen: list[wa.Outcome] = []
    hm = w.message(card, text="ישיבת דיירים ביום שלישי", ref="0123456789abcdef", on_outcome=seen.append)
    w.settle()  # the message leaves first: queued together, a pairing code goes before it (CR-TENANTS-2690 section 9)
    hc = w.code(card, code="918273", ref="att-1", on_outcome=seen.append)
    hx = w.message(other, on_outcome=seen.append)
    w.settle()
    assert {o.handle_id for o in seen} == {hm.id, hc.id, hx.id} and len(seen) == 3
    rows = w.ledger()
    assert [(r["use_key"], r["kind"], r["account_key"], r["recipient_key"]) for r in rows] == [
        (wa.USE_MESSAGES, "message", KEY, card["phone_key"]), (wa.USE_CODES, "code", KEY, card["phone_key"])]
    audits = w.audits()
    assert {(json.loads(a["details_json"])["use"], json.loads(a["details_json"])["state"]) for a in audits} == {
        (wa.USE_MESSAGES, "sent"), (wa.USE_CODES, "sent"), (wa.USE_MESSAGES, "not_sent")}
    act = w.activity(card["id"], "message.whatsapp")
    assert len(act) == 1 and json.loads(act[0]["detail_json"]) == {"use": wa.USE_MESSAGES, "state": "sent", "reason": None, "urgent": False,
                                                                   "ref": "0123456789abcdef"}
    assert json.loads(w.activity(other["id"], "message.whatsapp")[0]["detail_json"])["reason"] == "no_consent"
    blobs = [json.dumps(a, ensure_ascii=False) for a in audits] + [json.dumps(r, ensure_ascii=False) for r in act] + [caplog.text]
    for blob in blobs:
        for secret in (card["phone"], card["phone"][-7:], other["phone"][-7:], "918273", "ישיבת דיירים"):
            assert secret not in blob


def _provider_error(self, msg):
    """A provider failure whose message echoes the request (the number and the text, so the code too)."""
    raise RuntimeError(f"provider rejected to={msg.recipient.phone} body={msg.text}")


def test_a_failed_job_logs_only_the_error_type_and_the_ref(w, monkeypatch, caplog):
    caplog.set_level(logging.DEBUG)
    card = w.card()
    monkeypatch.setattr(WhatsAppChannel, "send", _provider_error)
    hc = w.code(card, code="918273", ref="att-9")
    hm = w.message(card, text="ישיבת דיירים ביום שלישי", ref="msg-9")
    w.settle()
    assert state(hc) == (wa.UNKNOWN, "unknown_outcome") and state(hm) == (wa.UNKNOWN, "unknown_outcome")
    for secret in (card["phone"][-7:], "918273", "ישיבת דיירים", "provider rejected"):
        assert secret not in caplog.text
    assert "Traceback" not in caplog.text and not any(r.exc_info for r in caplog.records)
    assert {r.getMessage() for r in caplog.records if "job failed" in r.getMessage()} == {
        f"tenants whatsapp job failed use={wa.USE_CODES} ref=att-9 error=RuntimeError",
        f"tenants whatsapp job failed use={wa.USE_MESSAGES} ref=msg-9 error=RuntimeError"}


class _LoggedAfterCapture(logging.Handler):
    """Sets `seen` when a record whose message holds `marker` is written. Added to the root logger after pytest's capture handler, so
    when `seen` is set the record is already in `caplog` (handlers of one logger run in their order)."""

    def __init__(self, marker: str) -> None:
        super().__init__()
        self.marker = marker
        self.seen = threading.Event()

    def emit(self, record: logging.LogRecord) -> None:
        if self.marker in record.getMessage():
            self.seen.set()


def test_a_failed_job_whose_outcome_cannot_be_written_logs_no_provider_text(w, monkeypatch, caplog):
    caplog.set_level(logging.DEBUG)
    card = w.card()
    monkeypatch.setattr(WhatsAppChannel, "send", _provider_error)

    def finish_fails(*_a, **_k):
        raise sqlite3.OperationalError("database is locked")

    monkeypatch.setattr(wa, "_finish", finish_fails)
    # RELEASE-2700-TRAIN (flake in the 2.70 train's PC run): the job leaves the in-flight count in `_run_due`'s `finally` BEFORE its
    # error reaches the worker loop's own log (delayed_worker `_loop`: "... worker step failed"), so `settle()` (drain) may return
    # before that line is written - under load the test read the log too early. Wait for the line itself, not for a time.
    step_log = _LoggedAfterCapture("tenants whatsapp worker step failed")
    logging.getLogger().addHandler(step_log)
    try:
        w.code(card, code="918273", ref="att-8")
        w.settle()
        assert step_log.seen.wait(20.0), "the worker's own step log was never written"
    finally:
        logging.getLogger().removeHandler(step_log)
    assert "database is locked" in caplog.text  # the worker's own step log ran
    for secret in (card["phone"][-7:], "918273", "provider rejected"):
        assert secret not in caplog.text


# ---------------------------------------------------------------- the preview's estimate

def test_the_estimate_follows_the_share_and_the_ledger(w):
    w.map({"tickets.messages": KEY}, pacing=ma.Pacing(min_gap_s=6, jitter_s=0, per_hour=100, per_day=600))
    now = dt.datetime.now(UTC)
    with w.db.connection(mode="read") as conn:
        assert wa.estimate(conn, 0, now=now)["minutes"] == 0
        assert wa.estimate(conn, 10, now=now) == {"count": 10, "mapped": True, "minutes": 1}  # nine gaps of 6 s
        assert wa.estimate(conn, 50, now=now)["minutes"] == 5
        assert wa.estimate(conn, 51, now=now)["minutes"] == 60  # the 51st waits for the hour of the share (50 of 100)
        assert wa.estimate(conn, 51, urgent=True, now=now)["minutes"] == 5  # urgent: the whole number
        assert wa.estimate(conn, 301, now=now)["minutes"] == 24 * 60  # 300 a day is the share
    w.map({})
    with w.db.connection(mode="read") as conn:
        assert wa.estimate(conn, 3) == {"count": 3, "mapped": False, "minutes": None}
