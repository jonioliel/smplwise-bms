"""SMALL-FINDINGS-2780: no write route of the API answers outside its declared shape on an installation that was just installed.

The sister of tests/test_fresh_install_gets_2780.py, which calls the GET routes only. An answer of a save (POST / PUT / PATCH / DELETE) is
held against a declared shape too (smplwise/wire/), those shapes were written from recorded answers, and every recorded installation was
paired and synced. Under `SW_WIRE_STRICT=1` an answer outside its shape is a 500.

1. The sweep: every write route that declares a shape is called on an empty installation, once as installed with every field its body
   knows and once with every optional module switched on and only the fields the body requires. A 4xx or a domain 502 / 503 is an answer, a 500 is
   not. After a write that was accepted the next route gets a new installation, so no route depends on what another one saved.
2. Nothing leaves the process: name lookups, connections, datagrams and child processes are refused by the test itself
   (`_nothing_leaves`), so no route can reach a device, whatever its body says.
3. The access system: a save to it is sent only over a session that has already read it once, so before the first sync the answer is a
   refusal that says nothing was sent - never a saved answer without its read time."""
from __future__ import annotations

import asyncio
import datetime as dt
import enum
import importlib
import pkgutil
import re
import socket
import subprocess
import threading
import types
import typing
import uuid
from dataclasses import replace

import pytest
from conftest import as_user
from fastapi import APIRouter
from fastapi.params import File, Form
from fastapi.routing import APIRoute
from fastapi.testclient import TestClient
from intercom_station_scope import station_scope  # noqa: F401 - a fixture of `wx`
from pydantic import BaseModel
from support import db_pools
from support.waiting import wait_for
from test_fresh_install_gets_2780 import QUERY, _required_query, _switch_every_module_on
from test_get_routes_read_conn import _concrete
from test_intercom_writes_s11 import PHOTO, env, post, rev, wx  # noqa: F401 - `wx` is a fixture

import smplwise.routers as routers_pkg
from smplwise import wire as wire_pkg
from smplwise.main import create_app
from smplwise.services import intercom_sync

API = "/api/v1"
ACCESS = f"{API}/intercom"


@pytest.fixture()
def _nothing_leaves(monkeypatch):
    """The process is on its own: no name is looked up, no connection or datagram leaves, no child process starts. The one exception is
    the pair of sockets an event loop opens to itself (on Windows it is a loopback connection)."""
    monkeypatch.setenv("SW_WIRE_STRICT", "1")
    own = threading.local()
    real_pair, real_connect = socket.socketpair, socket.socket.connect

    def pair(*args, **kwargs):
        own.open = True
        try:
            return real_pair(*args, **kwargs)
        finally:
            own.open = False

    def connect(self, address):
        if getattr(own, "open", False):
            return real_connect(self, address)
        raise OSError("no network in this test")

    def refuse(*_args, **_kwargs):
        raise OSError("no network in this test")

    def lookup(*_args, **_kwargs):
        raise socket.gaierror(socket.EAI_NONAME, "no network in this test")

    async def refuse_async(*_args, **_kwargs):
        raise OSError("no network in this test")

    def no_process(*_args, **_kwargs):
        raise FileNotFoundError("no child process in this test")

    monkeypatch.setattr(socket, "socketpair", pair)
    monkeypatch.setattr(socket, "getaddrinfo", lookup)
    monkeypatch.setattr(socket.socket, "connect", connect)
    for name in ("connect_ex", "sendto", "sendmsg"):
        if hasattr(socket.socket, name):  # (no sendmsg on Windows)
            monkeypatch.setattr(socket.socket, name, refuse)
    for name in ("create_connection", "create_datagram_endpoint"):  # an event loop connects past the socket object
        monkeypatch.setattr(asyncio.base_events.BaseEventLoop, name, refuse_async)
    monkeypatch.setattr(subprocess.Popen, "__init__", no_process)


# ---------------------------------------------------------------- a body for every route

TEXTS = ("zz-test", "2026-12-01", "10:00", "2026-12-01T10:00:00Z", "#336699", "a" * 32, "1", "he", "a@b.test", "zz_test", "ZZ", "g1-0000abcd")
BY_NAME = {"expires_at": lambda: _in(30), "client_request_id": lambda: uuid.uuid4().hex, "url": lambda: "http://zz.invalid/", "email": lambda: "a@b.test",
           "timezone": lambda: "Asia/Jerusalem", "lang": lambda: "he", "value": lambda: "off"}


def _in(seconds: int) -> str:
    return (dt.datetime.now(dt.timezone.utc) + dt.timedelta(seconds=seconds)).strftime("%Y-%m-%dT%H:%M:%SZ")


def _limits(meta: list) -> dict[str, typing.Any]:
    out: dict[str, typing.Any] = {}
    for m in meta:
        for key in ("min_length", "max_length", "ge", "gt", "le", "lt", "pattern"):
            if getattr(m, key, None) is not None:
                out[key] = getattr(m, key)
    return out


def _text(name: str, lim: dict[str, typing.Any]) -> str:
    named = [BY_NAME[name]()] if name in BY_NAME else [QUERY[name]] if name in QUERY else []
    low, high = lim.get("min_length", 0), lim.get("max_length", 10_000)
    pattern = lim.get("pattern")
    for text in (*named, *TEXTS):
        text = text if len(text) >= low else text + "z" * (low - len(text))
        if len(text) <= high and (pattern is None or re.search(pattern, text)):
            return text
    return "zz-test"[:high]


def _sample(kind: typing.Any, name: str, meta: list, every: bool, depth: int = 0) -> typing.Any:
    """A value `kind` accepts: `every` fills the optional fields too."""
    origin, args = typing.get_origin(kind), typing.get_args(kind)
    if origin is typing.Annotated:
        return _sample(args[0], name, [*meta, *args[1:]], every, depth)
    if origin in (typing.Union, types.UnionType):
        return _sample(next(a for a in args if a is not type(None)), name, meta, every, depth)
    if origin is typing.Literal:
        return args[0]
    lim = _limits(meta)
    if isinstance(kind, type) and issubclass(kind, BaseModel):
        fields = kind.model_fields.items() if depth < 6 else ()
        return {(f.alias or n): _sample(f.annotation, n, list(f.metadata), every, depth + 1) for n, f in fields if every or f.is_required()}
    if kind in (list, set, tuple, frozenset) or origin in (list, set, tuple, frozenset):
        return [_sample(args[0] if args else str, name, [], every, depth + 1)] * (lim.get("min_length") or int(every))
    if kind is dict or origin is dict:
        return {}
    if isinstance(kind, type) and issubclass(kind, enum.Enum):
        return next(iter(kind)).value
    if kind is bool:
        return True
    if isinstance(kind, type) and issubclass(kind, (int, float)):
        return lim["ge"] if "ge" in lim else lim["gt"] + 1 if "gt" in lim else min(1, lim.get("le", 1))
    if kind is dt.datetime:
        return "2026-12-01T10:00:00Z"
    if kind is dt.date:
        return "2026-12-01"
    if kind is dt.time:
        return "10:00"
    if name.startswith("confirm"):  # (a confirmation the route itself judges is declared `Any`)
        return True
    return _text(name, lim)


def _body_params(dependant) -> list:
    return [*dependant.body_params, *(p for d in dependant.dependencies for p in _body_params(d))]


def _body(route: APIRoute, every: bool) -> typing.Any:
    """The JSON body of the route, or None for a route without one (or with an upload). A route that reads the body itself (the commands
    of the access system) gets the command envelope and the confirmation."""
    params = _body_params(route.dependant)
    if any(isinstance(p.field_info, (File, Form)) for p in params):
        return None
    if not params:
        return {"client_request_id": uuid.uuid4().hex, "expires_at": _in(30), "confirmed": True}
    values = {p.alias: _sample(p.field_info.annotation, p.name, list(p.field_info.metadata), every) for p in params}
    return values if len(params) > 1 or getattr(params[0].field_info, "embed", None) else next(iter(values.values()))


def _declares_a_shape(kind: typing.Any) -> bool:
    if isinstance(kind, type) and issubclass(kind, wire_pkg.WireModel):
        return True
    return any(_declares_a_shape(a) for a in typing.get_args(kind))


def _write_routes() -> list[tuple[str, str, APIRoute]]:
    """("PUT /api/v1/...", "PUT", route) for every write route that declares the shape of its answer, from each router module's own routers."""
    out: list[tuple[str, str, APIRoute]] = []
    seen: set[int] = set()
    for info in sorted(pkgutil.iter_modules(routers_pkg.__path__), key=lambda i: i.name):
        mod = importlib.import_module(f"smplwise.routers.{info.name}")
        for router in [v for v in vars(mod).values() if isinstance(v, APIRouter) and id(v) not in seen]:
            seen.add(id(router))
            for r in router.routes:
                if isinstance(r, APIRoute) and _declares_a_shape(r.response_model):
                    out += [(f"{m} {API}{r.path}", m, r) for m in sorted(r.methods - {"GET", "HEAD", "OPTIONS"})]
    return out


# ---------------------------------------------------------------- 1. the sweep


@pytest.mark.parametrize(("modules", "fields"), [("as_installed", "every_field"), ("every_module_on", "required_fields")])
def test_no_write_route_answers_500_on_a_fresh_installation(settings, tmp_path, _nothing_leaves, modules, fields):
    built = 0

    def install() -> TestClient:
        nonlocal built
        db_pools.close_all()
        built += 1
        c = TestClient(create_app(replace(settings, data_dir=tmp_path / f"installation-{built}")), raise_server_exceptions=False)
        assert c.get(f"{API}/me").status_code == 200  # the bootstrap administrator exists before the write
        if modules == "every_module_on":
            _switch_every_module_on(c.app)
        return c

    routes = _write_routes()
    failed: list[str] = []
    accepted: list[str] = []
    c = install()
    for key, method, route in routes:
        r = c.request(method, _concrete(route), params=_required_query(route), json=_body(route, fields == "every_field"))
        if r.status_code == 500:
            failed.append(f"{key}: {r.text[:160]}")
        if r.status_code < 300:
            accepted.append(key)
        if r.status_code < 300 or r.status_code == 500:
            c = install()
    print(f"{modules}, {fields}: {len(accepted)} of {len(routes)} write routes accepted the body")
    assert not failed, f"{len(failed)} of {len(routes)} write routes answer 500 on an installation that was just installed:\n  " + "\n  ".join(failed)
    # the sweep is worth something only while it reaches the saves: a lost sign-in or a body nobody accepts would still pass
    assert len(accepted) > 50, f"only {len(accepted)} of {len(routes)} write routes accepted the body"


# ---------------------------------------------------------------- 2. the access system before its first sync


@pytest.mark.parametrize("state", ["idle", "connecting", "ha_unavailable", "not_installed"])
def test_a_save_to_the_access_system_before_its_first_sync_says_that_nothing_was_sent(settings, _nothing_leaves, state):
    s = replace(settings, ha_url="http://ha.local:8123", ha_token="t", ha_core_url="http://ha.local:8123")
    c = TestClient(create_app(s))
    assert c.get(f"{API}/me").status_code == 200
    intercom_sync.STATE.state = state
    assert intercom_sync.STATE.fetched_at is None
    saves = [c.post(f"{ACCESS}/people", json=env(data={"display_name": "Test person", "employee_no": "9001"})),
             c.put(f"{ACCESS}/people/u1", json=env(data={"display_name": "Test person"}, revision=1)),
             c.post(f"{ACCESS}/people/u1/active", json=env(active=False, revision=1)),
             c.post(f"{ACCESS}/people/u1/archive", json=env(revision=1, confirmed=True)),
             c.put(f"{ACCESS}/people/u1/photo", json=env(photo=PHOTO, revision=1))]
    for r in saves:
        assert r.status_code >= 400 and r.json()["details"].get("outcome") == "not_sent", (r.request.url.path, r.status_code, r.text)


# ---------------------------------------------------------------- 3. one description of the session, one shape


def _models(base: type[BaseModel]) -> typing.Iterator[type[BaseModel]]:
    for cls in base.__subclasses__():
        yield cls
        yield from _models(cls)


def test_every_answer_describes_the_access_session_with_the_same_shape():
    """Reads and saves carry the same block about the session with the access system (`IntercomState.as_dict`). Before the first sync its
    times and the version are null, and the version stays null when the access system does not state one."""
    block = intercom_sync.IntercomState().as_dict()
    assert [k for k, v in block.items() if v is None] == ["last_error", "started_at", "fetched_at", "wiskey_version"]
    models = [m for m in _models(wire_pkg.WireModel) if set(block) <= set(m.model_fields)]
    assert len(models) >= 8, [m.__name__ for m in models]
    narrow = []
    for m in models:
        try:
            m.model_validate(block)
        except ValueError as exc:
            narrow.append(f"{m.__name__}: {[e['loc'][0] for e in exc.errors()]}")
    assert not narrow, "models that do not take the block as the server builds it:\n  " + "\n  ".join(narrow)


def test_the_saves_answer_when_the_access_system_does_not_state_its_version(wx):  # noqa: F811
    fake, c, _s = wx
    fake.overview.pop("version")
    fake.close_all()  # the next session reads it again
    wait_for(lambda: intercom_sync.STATE.state == "ready" and intercom_sync.STATE.wiskey_version is None)
    root = as_user("root")
    answers = [c.post(f"{ACCESS}/people/pin-generate", json={"user_id": "u6"}, headers=root),
               c.post(f"{ACCESS}/people", json=env(data={"display_name": "Test person", "employee_no": "9001"}), headers=root),
               c.put(f"{ACCESS}/people/u6", json=env(data={"display_name": "Gal B"}, revision=rev(fake, "u6")), headers=root),
               post(c, "/people/u6/active", "root", active=False, revision=rev(fake, "u6")),
               c.put(f"{ACCESS}/people/u6/photo", json=env(photo=PHOTO, revision=rev(fake, "u6")), headers=root),
               post(c, "/people/u6/archive", "root", revision=rev(fake, "u6"), confirmed=True),
               post(c, "/people/u6/unarchive", "root", revision=rev(fake, "u6"), confirmed=True),
               post(c, "/people/u7/delete", "root", revision=rev(fake, "u7"), confirmed=True)]
    for r in answers:
        assert r.status_code == 200, (r.request.url.path, r.text)
        assert r.json()["sync"]["wiskey_version"] is None and r.json()["fetched_at"] and r.json()["sync"]["fetched_at"], r.request.url.path
