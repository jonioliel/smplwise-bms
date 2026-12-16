"""EVIDENCE-LINK-2680 test fixtures: the handler-page world (tickets_s4_world: a public address, the listener counted as running) plus one
investigation file with a preserved clip, a picture, an internal note and an item that was never preserved; a sender and recipients' browsers.

Fakes only: clips and pictures are bytes made here; the public listener is driven through an ASGI test client; every name is invented."""
from __future__ import annotations

import datetime as dt
import hashlib
import json
from dataclasses import replace

import pytest
from conftest import as_user, bind
from tickets_s4_world import Clock, build_s4

from smplwise.routers import cases
from smplwise.services import evidence_links as E, evidence_package as pkg, exports as ex
from smplwise.services.tickets.public_http import UNIFORM_404

API = "/api/v1"
UTC = dt.timezone.utc
T0 = 1_800_000_000.0
JPEG = b"\xff\xd8\xff\xe0" + b"\x07" * 900 + b"\xff\xd9"
MP4 = b"\x00\x00\x00\x18ftypmp42" + bytes(i % 251 for i in range(9_000))
PART = 2_000
CAMERA = "שער ראשי"
SECRET_NOTE = "הערה פנימית: לדבר עם דנה"
PUBLIC = "/support/api/evidence"


class Link:
    """What the sender got."""

    def __init__(self, answer) -> None:
        self.url, self.code, self.row, self.id = answer["url"], answer["code"], answer["link"], answer["link"]["id"]
        self.token = self.url.split("#e.", 1)[1]


class World:
    def __init__(self, s4, settings, clock) -> None:
        self.s4, self.c, self.db, self.settings, self.clock = s4, s4.c, s4.db, settings, clock
        self.case = self.cam = self.cam2 = self.clip = self.snap = self.note = self.bare = ""

    def turn_on(self, **values):
        r = self.c.put(f"{API}/evidence-links/settings", json={"enabled": True, **values})
        assert r.status_code == 200, r.text
        return r.json()

    def make(self, *items, user=None, **extra):
        body = {"recipient": "חוקר, תחנת הצפון", "title": "אירוע בשער", "message": "מצורף החומר שביקשת", "hours": 72, "downloads": 3,
                "items": list(items or (self.clip, self.snap)), **extra}
        return self.c.post(f"{API}/cases/{self.case}/links", json=body, headers=as_user(user) if user else None)

    def as_link(self, answer) -> Link:
        return Link(answer)

    def made(self, *items, **extra) -> Link:
        r = self.make(*items, **extra)
        assert r.status_code == 201, r.text
        return Link(r.json())

    def detail(self, link_id):
        r = self.c.get(f"{API}/cases/{self.case}/links/{link_id}")
        assert r.status_code == 200, r.text
        return r.json()

    def rows(self, sql, *args):
        with self.db.connection(mode="read") as conn:
            return [dict(r) for r in conn.execute(sql, args).fetchall()]

    def sql(self, sql, *args):
        with self.db.connection() as conn:
            conn.execute(sql, args)

    def audit(self, action):
        return self.rows("SELECT * FROM audit_log WHERE action = ? ORDER BY id", action)

    def janitor(self):
        return E.janitor(self.db, self.settings, force=True)

    def folders(self):
        d = self.settings.data_dir / pkg.FOLDER
        return sorted(p.name for p in d.iterdir()) if d.is_dir() else []


class Device:
    """A recipient's browser: a listener of its own, so each device has its own network and rate windows."""

    def __init__(self, w: World, link: Link | None = None, peer="198.51.100.7", agent="Mozilla/5.0 (Linux; Android 14) Chrome/120.0", token=None) -> None:
        self.client, self.app = w.s4.public(w.clock, peer=peer)
        self.token, self.agent, self.session = token if token is not None else (link.token if link else None), agent, None

    def head(self, **extra):
        h = {"User-Agent": self.agent, **{k.replace("_", "-"): v for k, v in extra.items()}}
        if self.token is not None:
            h["X-Ticket-Token"] = self.token
        if self.session is not None:
            h["X-Ticket-Session"] = self.session
        return h

    def look(self, **extra):
        return self.client.get(PUBLIC, headers=self.head(**extra))

    def post(self, route, body, **extra):
        return self.client.post(f"{PUBLIC}/{route}", json=body, headers=self.head(**extra))

    def enter(self, code, name="רב סמל כהן"):
        r = self.post("open", {"code": code, "name": name})
        if r.status_code == 200:
            self.session = r.json()["session"]
        return r

    def start(self, file=0):
        return self.post("start", {"file": file})

    def part(self, transfer, n, **extra):
        return self.post("part", {"transfer": transfer, "part": n}, **extra)

    def fetch(self, file=0) -> tuple[bytes, dict]:
        r = self.start(file)
        assert r.status_code == 200, r.text
        t = r.json()
        out = b""
        for n in range(t["parts"]):
            p = self.part(t["transfer"], n)
            assert p.status_code == 200, p.text
            out += p.content
        return out, t


def new_case(w, title):
    r = w.c.post(f"{API}/cases", json={"title": title, "description": "פנימי", "tags": []})
    assert r.status_code == 201, r.text
    return r.json()["id"]


def add(w, case, **item):
    r = w.c.post(f"{API}/cases/{case}/items", json=item)
    assert r.status_code == 201, r.text
    return r.json()["id"]


def preserved_clip(w, case, cam, job, data=MP4):
    iid = add(w, case, kind="clip", camera_id=cam, from_at="2026-09-14T10:00:00Z", to_at="2026-09-14T10:01:00Z", note="הערת עבודה פנימית")
    d = ex.job_dir(w.settings, job)
    d.mkdir(parents=True)
    (d / "clip.mp4").write_bytes(data)
    payload = {"files": [], "output": "clip.mp4", "output_name": "x.mp4", "manifest": "manifest.json", "sha256": hashlib.sha256(data).hexdigest(),
               "actual_from": "2026-09-14T09:59:58Z", "actual_to": "2026-09-14T10:01:02Z"}
    w.sql("INSERT INTO export_jobs(id, owner_user_id, owner_username, camera_id, camera_name, requested_from, requested_to, state, progress, error, payload_json, "
          "created_at, updated_at) VALUES (?, 'u', 'secret-account', ?, 'c', '2026-09-14T10:00:00Z', '2026-09-14T10:01:00Z', 'done', 100, NULL, ?, 't', 't')",
          job, cam, json.dumps(payload))
    w.sql("UPDATE case_items SET export_job_id = ? WHERE id = ?", job, iid)
    return iid


def gone(r):
    """The uniform 404: the same bytes whatever the reason."""
    assert r.status_code == 404 and r.content == UNIFORM_404, (r.status_code, r.content[:200])
    return True


@pytest.fixture()
def w(settings, monkeypatch):
    s = replace(settings, nvr_host="nvr.example", nvr_user="u", nvr_password="p")
    s4 = build_s4(s, monkeypatch)
    clock = Clock(T0)
    monkeypatch.setattr(E, "now_utc", lambda: dt.datetime.fromtimestamp(clock(), UTC))
    monkeypatch.setattr(cases, "SNAPSHOT", lambda _s, ch: JPEG)
    monkeypatch.setattr(E, "PART_BYTES", PART)
    world = World(s4, s, clock)
    c = s4.c
    world.cam = c.post(f"{API}/cameras", json={"channel": 1, "alias": CAMERA}).json()["id"]
    world.cam2 = c.post(f"{API}/cameras", json={"channel": 2, "alias": "חניון"}).json()["id"]
    world.sql("UPDATE cameras SET main_track = 101")
    world.case = new_case(world, "פריצה בשער")
    world.snap = add(world, world.case, kind="snapshot", camera_id=world.cam)
    world.note = add(world, world.case, kind="note", note=SECRET_NOTE)
    world.bare = add(world, world.case, kind="clip", camera_id=world.cam, from_at="2026-09-14T11:00:00Z", to_at="2026-09-14T11:01:00Z")
    world.clip = preserved_clip(world, world.case, world.cam, "job1")
    bind(c, s, "sam", "site_admin", "installation", "*")
    bind(c, s, "otto", "operator", "installation", "*")
    return world
