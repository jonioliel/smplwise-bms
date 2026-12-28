"""REPORT-STICKER-2820: the public routes of a fault-report sticker (docs/changes/REPORT-STICKER-2820.md sections 3-7), added to public_app
through `PublicDeps.extra_routers`. The code is the token of the `X-Ticket-Token` header (`#s.<code>` in the fragment).

- the code is resolved BEFORE any body is read: an unknown, replaced, turned-off or removed code, or a switch that is off, is the uniform 404
  whatever was sent - and is never called "known good" by the edge's early answers, so all of them are byte-identical;
- the windows of a sticker are judged AFTER that lookup (ratelimit: STICKER_KINDS), so a used-up code that died never answers 429;
- every client network has its own part of the limits: reads are counted per network, reports apart from them, and a report of danger is read and kept
  whatever its windows say (without its photo); every refusal of a live sticker carries `help` (report_stickers.help_of);
- the words of a report arrive before its photo and are read first, in a place of their own (REPORT-PAGE-PLACES-2850): only a photo waits for a place, for
  memory and for the phone's other upload. A danger whose photo has no place, or does not arrive, is stored with its words at once;
- nothing here opens a request: `report` stores a draft for a person (report_stickers.submit)."""
from __future__ import annotations

import collections
import contextlib
import datetime as dt
import hashlib
import math
import secrets
import threading
import time
from typing import Any, Callable, Iterator, Literal

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field, ValidationError
from starlette.concurrency import run_in_threadpool

from ...db import Database, new_id
from . import image_intake, links, report_stickers as rs
from .contacts import ContactInvalid
from .image_intake import IntakeError
from .keyring import KEYS
from .module_key import ModuleKeyError
from .public_app import PublicError, begin_body, parse_client_request_id, public_request, read_json, unavailable, validation_fields
from .public_http import BodyDeadline
from .public_multipart import FieldRule, MultipartError, before_file, boundary_of, parse_form
from .ratelimit import Limits, ScopedRateLimiter, network_shares, times
from .text_hygiene import clean_str

UTC = dt.timezone.utc
_PROCESS_KEY = secrets.token_bytes(32)  # while the module has no key of its own
PHONE_LIMITS: Limits = ((3600.0, rs.PHONE_PER_HOUR),)
# what one client network may take of the shared caps of report_stickers, in memory only: new drafts over all stickers and at one (serious
# ones too), the reports kept beside an open one (a danger's part is larger; past it a report is counted, and a danger still rings), and the places
# for words or a number in one draft (never those of a danger)
NET_DRAFTS: Limits = ((3600.0, 20), (86400.0, 40))
NET_STICKER_DRAFTS: Limits = ((86400.0, 10),)
NET_STICKER_JOINS: Limits = ((86400.0, 40),)
NET_STICKER_DANGERS: Limits = ((86400.0, 60),)
NET_DRAFT_TEXTS: Limits = ((86400.0, 10),)
NET_BYTES = 12 * 1024 * 1024  # the bodies of one client network at once: never the whole upload memory of the listener
ALL_BYTES = 16 * 1024 * 1024  # and of all of them: half of that memory stays for the uploads of the other links
WORDS_MAX = 16 * 1024  # every field of the form but the photo, with its framing; a longer body is a photo's
TRAP = "trap"
SCAN_NOTE: Limits = ((60.0, 1),)  # "last scanned" is written at most once a minute
_TEXT = {"problem": 32, "mode": 16, "details": rs.DETAILS_MAX * 4 + 64, "phone": 64, "lang": 8, "client_request_id": 64, "website": 512, "in_danger": 16}
_REQUIRED = frozenset({"problem", "client_request_id"})
FIELDS = {"file": FieldRule(file=True, max_bytes=image_intake.MAX_BYTES, required=False),
          **{k: FieldRule(file=False, max_bytes=n, required=k in _REQUIRED) for k, n in _TEXT.items()}}


class CheckIn(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    problem: str = Field(max_length=32)


class ReportIn(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    problem: str = Field(max_length=32)
    mode: Literal["join", "separate"] = "join"
    details: clean_str(rs.DETAILS_MAX, multiline=True, required=False) = ""  # type: ignore[valid-type]
    phone: str = Field(default="", max_length=40)
    lang: Literal["he", "en", "ar", "ru"] = "he"
    client_request_id: str = Field(max_length=64)
    website: str = ""
    in_danger: Literal["yes", "no"] | None = None  # STICKER-DANGER-ASK-2830: left out when the question was not answered


class NetBytes:
    """The declared bytes of the reports each client network is sending now."""

    def __init__(self) -> None:
        self._held: collections.Counter[str] = collections.Counter()
        self._lock = threading.Lock()

    @contextlib.contextmanager
    def claim(self, net: str, need: int) -> Iterator[None]:
        with self._lock:
            if self._held[net] + need > NET_BYTES or self._held.total() + need > ALL_BYTES:
                raise IntakeError("busy", 429, retry_after_s=5)
            self._held[net] += need
        try:
            yield
        finally:
            with self._lock:
                self._held[net] -= need
                if self._held[net] <= 0:
                    del self._held[net]


def _bad(field: str, code: str) -> PublicError:
    return PublicError(422, "invalid", fields=[{"field": field, "code": code}])


def build_router(db: Database, *, clock: Callable[[], float] | None = None) -> APIRouter:
    r = APIRouter()
    drafts = ScopedRateLimiter("tickets_sticker_net", horizon_s=86400.0, clock=clock or time.time)
    sending = NetBytes()

    def left(what: str, net: str, limits: Limits) -> bool:
        return all(drafts.check(what + key, times(limits, n)) <= 0 for key, n in network_shares(net))

    def took(what: str, net: str, limits: Limits) -> None:
        for key, n in network_shares(net):
            drafts.record(what + key, times(limits, n))

    def now() -> dt.datetime:
        t = clock() if clock is not None else dt.datetime.now(UTC).timestamp()
        return dt.datetime.fromtimestamp(t, UTC)

    def read(fn: Callable[..., Any], *args: Any) -> Any:
        with db.connection(mode="read", label="tickets.sticker.read") as conn:
            return fn(conn, *args)

    async def refuse(s: dict[str, Any], wait_s: float, code: str = "rate_limited") -> PublicError:
        rs.REFUSALS.add(s["id"])
        return PublicError(429, code, retry_after_s=max(1, math.ceil(wait_s)), help=await run_in_threadpool(read, rs.help_of, s))

    async def live(request: Request) -> dict[str, Any]:
        pr = public_request(request)
        if pr.token_hash is None or pr.token_key is None:
            raise unavailable()
        row = await run_in_threadpool(read, rs.lookup, pr.token_hash)
        if row is None:
            locked = request.app.state.gate.sticker_lock(pr.net)
            if locked:  # as every link under the lock, and it adds no failure to it
                raise PublicError(429, "rate_limited", retry_after_s=locked)
            pr.cost.unknown()
            raise unavailable()
        pr.cost.proved(row["id"])
        if pr.crowded:  # the edge had no place for its body; it came this far only to be told whom to call
            raise await refuse(row, 2, "busy")
        return row

    async def live_read(request: Request) -> dict[str, Any]:
        s = await live(request)
        wait = request.app.state.gate.sticker_read_wait(public_request(request).cost)
        if wait > 0:
            raise await refuse(s, wait)
        return s

    def device_key(request: Request, sticker_id: str) -> str:
        """The same phone, as well as a page without cookies can tell: network + browser string under the module key, per sticker. The whole
        string, not its family: neighbours share the building's wireless network. It is easy to change - the network's and the sticker's own
        windows hold then."""
        pr = public_request(request)
        try:
            who = links.client_key(KEYS.current(create=False)[1], pr.net, pr.user_agent or "")
        except ModuleKeyError:
            who = f"{pr.net}|{pr.user_agent}"
        return "sd:" + hashlib.sha256(f"{sticker_id}|{who}".encode()).hexdigest()[:24]

    def ring_keys(request: Request) -> rs.Keys:
        """The phone and its network at every sticker, for the ring limit: the only ones that are kept in a row, so always under a key. A site with IPv6
        is one network here, all of it."""
        pr = public_request(request)
        try:
            key = KEYS.current(create=False)[1]
        except ModuleKeyError:
            key = _PROCESS_KEY
        return links.client_key(key, pr.net, f"ring|{pr.user_agent or ''}"), links.client_key(key, network_shares(pr.net)[-1][0], "ring")

    @r.get("/t/api/sticker")
    async def sticker_card(request: Request) -> JSONResponse:
        s = await live_read(request)
        if request.app.state.gate.limiter.hit(f"sl:{s['id']}", SCAN_NOTE):
            def note() -> None:
                with db.connection(label="tickets.sticker.scan") as conn:
                    rs.note_scan(conn, s["id"], now())

            await run_in_threadpool(note)
        return JSONResponse(await run_in_threadpool(read, rs.card, s))

    @r.post("/t/api/sticker/check")
    async def sticker_check(request: Request) -> JSONResponse:
        s = await live_read(request)
        body: CheckIn = await read_json(request, CheckIn)
        if not rs.problem_ok(s, body.problem):
            raise _bad("problem", "choice")
        return JSONResponse({"first_at": await run_in_threadpool(read, rs.first_at, s, body.problem, now())})

    @r.post("/t/api/sticker/report")
    async def sticker_report(request: Request) -> JSONResponse:
        s = await live(request)
        try:
            return await _receive(request, s)
        except IntakeError as exc:
            if exc.code != "busy":
                raise
            raise await refuse(s, exc.details.get("retry_after_s", 5), "busy") from None

    async def _receive(request: Request, s: dict[str, Any]) -> JSONResponse:
        pr, gate = public_request(request), request.app.state.gate
        guards = request.app.state.uploads
        who = device_key(request, s["id"])
        wait = max(gate.sticker_report_wait(pr.cost), gate.limiter.check(who, PHONE_LIMITS))
        if wait > 0 and gate.sticker_over_wait(pr.cost) > 0:
            raise await refuse(s, wait)
        begin_body(request, over=wait > 0)  # an attempt is paid from here on, whatever follows
        stream, raw, words, whole = request.stream(), bytearray(), None, True
        try:
            boundary = boundary_of(pr.content_type)
        except MultipartError as exc:
            raise _form(exc) from None
        async for chunk in stream:
            raw += chunk
            words = before_file(raw, boundary)
            if words is not None or len(raw) > WORDS_MAX:
                whole = False  # a photo follows: it needs a place of its own
                break
        if pr.sending is not None:
            pr.sending.words_done()  # before the words are looked at: a report whose words arrived makes room for nobody
        rep, serious, photo, lost = None, False, None, False
        if words is not None:
            with contextlib.suppress(PublicError):  # words that are not valid by themselves are judged with the whole form
                rep = _words(s, words, boundary)[0]
        if rep is not None:
            if rep == TRAP:
                return JSONResponse({"state": "received"})
            serious = await run_in_threadpool(read, rs.is_serious, s, rep)
            if wait > 0 and not serious:
                raise await refuse(s, wait)
        async with contextlib.AsyncExitStack() as held:
            if whole or (serious and wait > 0):  # past its windows a danger keeps its words, not its photo: that one is not waited for
                lost = not whole
            else:
                try:
                    held.enter_context(guards.in_flight.claim(who))
                    if pr.sending is not None and not pr.sending.take_photo():
                        raise IntakeError("busy", 429, retry_after_s=2)
                    need = pr.content_length or pr.rule.max_body
                    held.enter_context(sending.claim(pr.net, need))
                    await held.enter_async_context(guards.memory(need, s["id"]))
                    async for chunk in stream:
                        raw += chunk
                    whole = True
                except (IntakeError, BodyDeadline) as exc:
                    if not serious or (isinstance(exc, IntakeError) and exc.code != "busy"):
                        raise
                    lost = True  # no place for it, or it stopped arriving
            if whole:
                rep, photo = _words(s, raw, boundary)
                if rep == TRAP:
                    return JSONResponse({"state": "received"})  # the field no person sees
                serious = await run_in_threadpool(read, rs.is_serious, s, rep)
                if wait > 0 and not serious:
                    raise await refuse(s, wait)
                if not serious and photo is None:
                    held.enter_context(guards.in_flight.claim(who))
            del raw
            assert rep is not None
            answer = await _store(request, s, rep, photo, who, serious, wait > 0, lost)
        return JSONResponse(answer)

    def _form(exc: MultipartError) -> PublicError:
        return PublicError(422, "invalid", fields=[{"field": "form", "code": exc.code}])

    def _words(s: dict[str, Any], raw: bytes | bytearray, boundary: bytes) -> tuple[rs.Report | str, bytes | None]:
        """The report of a form and its photo; TRAP instead of a report when the field no person sees was filled."""
        try:
            form = parse_form(raw, boundary, FIELDS)
            values = {k: p.text() for k, p in form.items() if k != "file"}
        except MultipartError as exc:
            raise _form(exc) from None
        data = form["file"].data if "file" in form else None
        try:
            body = ReportIn.model_validate(values)
        except ValidationError as exc:
            raise PublicError(422, "invalid", fields=validation_fields(exc, ReportIn)) from None
        if not rs.problem_ok(s, body.problem):
            raise _bad("problem", "choice")
        try:
            phone = rs.digits_of(body.phone)
        except ContactInvalid:
            raise _bad("phone", "format") from None
        rep = rs.Report(problem=body.problem, mode=body.mode, details=body.details, phone=phone, lang=body.lang,
                        client_request_id=parse_client_request_id(body.client_request_id), in_danger=body.in_danger)
        return (TRAP if body.website else rep), data

    async def _picture(data: bytes, deps: Any, guards: Any) -> Any:
        """The picture encoded again; None when the decoder is busy: the report matters more than its photo."""
        try:
            async with guards.decode():
                return await run_in_threadpool(image_intake.reencode, data, wait_s=deps.decode_wait_s)
        except IntakeError as exc:
            if exc.code != "busy":
                raise
            return None

    async def _store(request: Request, s: dict[str, Any], rep: rs.Report, data: bytes | None, who: str, serious: bool, over: bool, lost: bool = False) -> dict[str, Any]:
        """`over`: a danger past the windows - its words are kept, its photo is not. `lost`: the photo did not arrive."""
        pr, deps, gate = public_request(request), request.app.state.deps, request.app.state.gate
        guards = request.app.state.uploads
        answer: dict[str, Any] = {"state": "received"}
        root, stored = deps.attachments_root, None
        async with guards.processing():
            image = await _picture(data, deps, guards) if data is not None and not over else None
            if lost or (data is not None and image is None):
                answer["photo_saved"] = False
            if image is not None:
                try:
                    if root is None:
                        raise IntakeError("storage_full", 507)
                    if deps.storage is not None:
                        await run_in_threadpool(deps.storage.admit, len(image.data))
                    stored = await run_in_threadpool(image_intake.store_image, root, new_id(), image)  # a folder of its own, no request's
                    if deps.storage is not None:
                        deps.storage.note(stored.bytes)
                except IntakeError:
                    answer["photo_saved"] = False  # no room for pictures: the report itself still matters
            wait = 0.0 if serious else gate.limiter.check(who, PHONE_LIMITS)
            here = f"{s['id']}|"
            may_open = left("", pr.net, NET_DRAFTS) and left(here, pr.net, NET_STICKER_DRAFTS)
            may_keep = left("j|" + here, pr.net, NET_STICKER_DANGERS if serious else NET_STICKER_JOINS)

            def may_write(draft_id: str) -> bool:
                return left(f"x|{draft_id}|", pr.net, NET_DRAFT_TEXTS)

            def write() -> rs.Stored:
                with db.connection(label="tickets.sticker.report") as conn:
                    return rs.submit(conn, pr.token_hash or "", rep, stored, now(), may_open=may_open, may_keep=may_keep, may_write=may_write, who=ring_keys(request))

            keep = False
            try:
                if wait > 0:  # several at once from one phone
                    raise await refuse(s, wait)
                done = await run_in_threadpool(write)
                keep = done.kept_photo
                if done.had_photo:
                    answer.pop("photo_saved", None)  # the first try brought it
                elif data is not None and not keep:
                    answer["photo_saved"] = False  # the draft has its photos already, the report was only counted, or its words are here since a first try
            except rs.Gone:
                raise unavailable() from None
            except rs.Full as exc:
                raise await refuse(s, exc.retry_after_s) from None
            finally:
                if stored is not None and not keep:
                    await run_in_threadpool(image_intake.remove_stored, root, stored.rel_path)
                    if deps.storage is not None:
                        deps.storage.note(-stored.bytes)
            gate.limiter.record(who, PHONE_LIMITS)
            if done.opened:
                took("", pr.net, NET_DRAFTS)
                took(here, pr.net, NET_STICKER_DRAFTS)
            if done.joined:
                took("j|" + here, pr.net, NET_STICKER_DANGERS)
            if done.wrote_in:
                took(f"x|{done.wrote_in}|", pr.net, NET_DRAFT_TEXTS)
        return answer

    return r
