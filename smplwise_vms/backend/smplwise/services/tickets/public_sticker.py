"""REPORT-STICKER-2820: the public routes of a fault-report sticker (docs/changes/REPORT-STICKER-2820.md sections 3-7), added to public_app
through `PublicDeps.extra_routers`. The code is the token of the `X-Ticket-Token` header (`#s.<code>` in the fragment).

- the code is resolved BEFORE any body is read: an unknown, replaced, turned-off or removed code, or a switch that is off, is the uniform 404
  whatever was sent - and is never called "known good" by the edge's early answers, so all of them are byte-identical;
- the windows of a sticker are judged AFTER that lookup (ratelimit: STICKER_KINDS), so a used-up code that died never answers 429;
- nothing here opens a request: `report` stores a draft for a person (report_stickers.submit)."""
from __future__ import annotations

import datetime as dt
import hashlib
import math
from typing import Any, Callable, Literal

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
from .public_multipart import FieldRule, MultipartError, boundary_of, parse_form
from .ratelimit import Limits
from .text_hygiene import clean_str

UTC = dt.timezone.utc
PHONE_LIMITS: Limits = ((3600.0, rs.PHONE_PER_HOUR),)
SCAN_NOTE: Limits = ((60.0, 1),)  # "last scanned" is written at most once a minute
_TEXT = {"problem": 32, "mode": 16, "details": rs.DETAILS_MAX * 4 + 64, "phone": 64, "lang": 8, "client_request_id": 64, "website": 512}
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


def _bad(field: str, code: str) -> PublicError:
    return PublicError(422, "invalid", fields=[{"field": field, "code": code}])


def build_router(db: Database, *, clock: Callable[[], float] | None = None) -> APIRouter:
    r = APIRouter()

    def now() -> dt.datetime:
        t = clock() if clock is not None else dt.datetime.now(UTC).timestamp()
        return dt.datetime.fromtimestamp(t, UTC)

    def read(fn: Callable[..., Any], *args: Any) -> Any:
        with db.connection(mode="read", label="tickets.sticker.read") as conn:
            return fn(conn, *args)

    def refuse(sticker_id: str, wait_s: float) -> PublicError:
        rs.REFUSALS.add(sticker_id)
        return PublicError(429, "rate_limited", retry_after_s=max(1, math.ceil(wait_s)))

    async def live(request: Request) -> dict[str, Any]:
        pr = public_request(request)
        if pr.token_hash is None or pr.token_key is None:
            raise unavailable()
        row = await run_in_threadpool(read, rs.lookup, pr.token_hash)
        if row is None:
            pr.cost.unknown()
            raise unavailable()
        pr.cost.proved(row["id"])
        wait = request.app.state.gate.sticker_window(pr.cost)
        if wait > 0:
            raise refuse(row["id"], wait)
        return row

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

    @r.get("/t/api/sticker")
    async def sticker_card(request: Request) -> JSONResponse:
        s = await live(request)
        if request.app.state.gate.limiter.hit(f"sl:{s['id']}", SCAN_NOTE):
            def note() -> None:
                with db.connection(label="tickets.sticker.scan") as conn:
                    rs.note_scan(conn, s["id"], now())

            await run_in_threadpool(note)
        return JSONResponse(await run_in_threadpool(read, rs.card, s))

    @r.post("/t/api/sticker/check")
    async def sticker_check(request: Request) -> JSONResponse:
        s = await live(request)
        body: CheckIn = await read_json(request, CheckIn)
        if not rs.problem_ok(s, body.problem):
            raise _bad("problem", "choice")
        return JSONResponse({"first_at": await run_in_threadpool(read, rs.first_at, s, body.problem, now())})

    @r.post("/t/api/sticker/report")
    async def sticker_report(request: Request) -> JSONResponse:
        s = await live(request)
        pr, deps, gate = public_request(request), request.app.state.deps, request.app.state.gate
        guards = request.app.state.uploads
        who = device_key(request, s["id"])
        wait = max(gate.sticker_report_wait(pr.cost), gate.limiter.check(who, PHONE_LIMITS))
        if wait > 0:
            raise refuse(s["id"], wait)
        with guards.in_flight.claim(f"sticker:{s['id']}:{pr.net}"):
            async with guards.memory(pr.content_length or pr.rule.max_body, s["id"]):
                begin_body(request)  # an attempt is paid from here on, whatever follows
                raw = bytearray()
                async for chunk in request.stream():
                    raw += chunk
                try:
                    form = parse_form(raw, boundary_of(pr.content_type), FIELDS)
                    values = {k: p.text() for k, p in form.items() if k != "file"}
                except MultipartError as exc:
                    raise PublicError(422, "invalid", fields=[{"field": "form", "code": exc.code}]) from None
                finally:
                    del raw
                data = form["file"].data if "file" in form else None
                del form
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
                                client_request_id=parse_client_request_id(body.client_request_id))
                if body.website:
                    return JSONResponse({"state": "received"})  # the field no person sees
                answer = await _store(request, s, rep, data, who, deps, gate, guards)
        return JSONResponse(answer)

    async def _store(request: Request, s: dict[str, Any], rep: rs.Report, data: bytes | None, who: str, deps: Any, gate: Any, guards: Any) -> dict[str, Any]:
        answer: dict[str, Any] = {"state": "received"}
        root, stored = deps.attachments_root, None
        async with guards.processing():
            if data is not None:
                async with guards.decode():
                    image = await run_in_threadpool(image_intake.reencode, data, wait_s=deps.decode_wait_s)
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
            wait = gate.limiter.check(who, PHONE_LIMITS)

            def write() -> bool:
                with db.connection(label="tickets.sticker.report") as conn:
                    return rs.submit(conn, public_request(request).token_hash or "", rep, stored, now())

            keep = False
            try:
                if wait > 0:  # several at once from one phone
                    raise refuse(s["id"], wait)
                keep = await run_in_threadpool(write)
            except rs.Gone:
                raise unavailable() from None
            except rs.Full as exc:
                raise refuse(s["id"], exc.retry_after_s) from None
            finally:
                if stored is not None and not keep:
                    await run_in_threadpool(image_intake.remove_stored, root, stored.rel_path)
                    if deps.storage is not None:
                        deps.storage.note(-stored.bytes)
            gate.limiter.record(who, PHONE_LIMITS)
        return answer

    return r
