"""TENANT-DOCUMENTS-2820: the management's routes of the residents' documents (docs/changes/TENANT-DOCUMENTS-2820.md).

    GET    /tenants/documents/compose?building_id=      the screen of one building: floors, limits, the first position of the switches
    POST   /tenants/documents/files?building_id=        one PDF, JPEG or PNG; its pages become pictures
    POST   /tenants/documents/preview                   who will see it, the message, the one-time token
    POST   /tenants/documents                           publish
    GET    /tenants/documents                           the documents of the caller's buildings
    GET    /tenants/documents/{id}, /{id}/missing       one document; who did not read it yet
    PATCH  /tenants/documents/{id}                      title, kind, audience, "ask for a confirmation"
    POST   /tenants/documents/{id}/versions             a new version
    POST   /tenants/documents/{id}/remind[/preview]     a reminder to whoever did not read
    POST   /tenants/documents/{id}/hide, /show, /restore; DELETE /tenants/documents/{id}
    DELETE /tenants/documents/{id}/versions/{n}, POST /versions/{n}/restore   one earlier version, the management alone
    GET    /tenants/documents/{id}/versions/{n}/pages/{page}, /versions/{n}/file

The rules are in services/tenants/documents.py. A building the caller may not reach, or one whose documents are off, answers the uniform 404.
The log carries ids, counts and closed words: never a title, a text or a file name."""
from __future__ import annotations

import sqlite3
import threading
from collections.abc import Callable
from typing import Any, Literal

import anyio
import anyio.to_thread
from fastapi import APIRouter, Depends, File, Query, Request, Response, UploadFile
from fastapi.responses import FileResponse
from pydantic import BaseModel, ConfigDict, StrictBool, StrictInt, StrictStr

from ..audit import audit
from ..auth import current_principal_ro, get_read_conn, settings_of
from ..db import new_id
from ..errors import ApiError, field_error, not_found
from ..i18n import register, t
from ..rbac import Principal
from ..services.tenants import audience as aud
from ..services.tenants import document_files as df
from ..services.tenants import documents as docs
from ..services.tenants import gate_document_store
from ..services.tenants import messages as ms
from ..services.tenants.access import Viewer
from ..services.tenants.model import FieldInvalid
from ..wire import tenants_documents as W
from ..wire import wire
from ._common import rid as _rid
from .tenants import ModuleFirstRoute
from .tenants_messages import _floors

TEXTS: dict[str, tuple[str, str]] = {
    "not_found": ("הפריט לא נמצא.", "The item was not found."),
    "invalid": ("ערך לא תקין.", "Invalid value."),
    "tenants_preview_changed": ("מי שיראה את המסמך השתנה מאז התצוגה המקדימה. יש לבדוק שוב ולפרסם.",
                                "Who will see the document changed since the preview. Check again and publish."),
    "tenants_document_moved": ("המסמך השתנה בינתיים. יש לרענן ולנסות שוב.", "The document changed in the meantime. Refresh and try again."),
    "tenants_document_not_yours": ("המסמך פורסם על ידי הנהלת הבניין, ורק היא יכולה לשנות אותו.",
                                   "The building's management published this document, and only the management can change it."),
    "tenants_audience_gone": ("קומה או יחידה שנבחרו כבר לא קיימות בבניין. יש לבחור שוב מי יראה את המסמך.",
                              "A chosen floor or apartment is no longer in the building. Choose again who will see the document."),
    "tenants_audience_widens": ("הקומה או הדירה שהמסמך היה מיועד להן נמחקו. כדי להציג אותו לכל הבניין יש לאשר זאת במפורש.",
                                "The floor or apartment this document was for was deleted. Showing it to the whole building has to be confirmed."),
    "document_file_gone": ("הקובץ כבר לא זמין. יש להעלות אותו שוב.", "The file is no longer available. Upload it again."),
    "document_preparing": ("העמודים של המסמך בהכנה. אפשר לנסות שוב בעוד כמה דקות.", "The document's pages are being prepared. Try again in a few minutes."),
    "document_unreadable": ("אי אפשר להציג את הקובץ של הגרסה הזאת. אפשר לפרסם גרסה חדשה.", "The file of this version cannot be shown. A new version can be published."),
    "tenants_document_current_version": ("זו הגרסה שהדיירים רואים עכשיו. אפשר לפרסם גרסה חדשה במקומה, או למחוק את המסמך.",
                                         "This is the version the residents see now. Publish a new one instead of it, or delete the document."),
    "tenants_document_version_kept": ("לפי ההגדרות אפשר למחוק רק את המסמך כולו, ולא גרסה אחת.",
                                      "By the settings only the whole document can be deleted, not one version."),
    "pages_too_large": ("עמודי המסמך כבדים מדי. אפשר לשמור את הקובץ באיכות נמוכה יותר ולהעלות שוב.",
                        "The document's pages are too heavy. Save the file in a lower quality and upload it again."),
    "document_storage_full": ("אין מקום לקבצים נוספים. אפשר למחוק מסמכים ישנים.", "There is no room for more files. Old documents can be deleted."),
    "tenants_receipts_off": ("אישורי קריאה כבויים בהגדרות, ולכן אין תזכורת למי שלא קרא.",
                             "Read receipts are off in the settings, so there is no reminder to those who did not read."),
    "tenants_receipts_small": ("ספירות הקריאה מוסתרות: הקהל קטן משלושה אנשים, או השתנה מאז שביקשנו לקרוא. לכן אין כאן תזכורת.",
                               "Read counts are hidden: the audience is under three people, or changed since they were asked to read. So there is no reminder here."),
    "tenants_remind_limit": ("כבר נשלחו כל התזכורות האפשריות למסמך הזה.", "Every possible reminder was already sent for this document."),
    "tenants_nobody_missing": ("אין למי לשלוח תזכורת: כולם כבר קראו.", "There is nobody to remind: everybody has read it."),
    "too_large": ("הקובץ גדול מדי.", "The file is too large."),
    "unsupported_format": ("אפשר להעלות קובץ PDF או תמונה מסוג JPEG או PNG.", "A PDF file or a JPEG or PNG picture can be uploaded."),
    "pdf_invalid": ("קובץ ה־PDF פגום.", "The PDF file is damaged."),
    "pdf_refused": ("קובץ ה־PDF נעול או מכיל תוכן פעיל או קבצים מצורפים, ולכן נדחה.",
                    "The PDF file is locked or carries active content or attachments, so it was refused."),
    "too_many_pages": ("יש במסמך יותר מדי עמודים. אפשר עד {max}.", "The document has too many pages. Up to {max} are allowed."),
    "image_invalid": ("אי אפשר לפתוח את התמונה.", "The picture cannot be opened."),
    "render_failed": ("אי אפשר להציג את עמודי המסמך.", "The document's pages cannot be shown."),
    "renderer_unavailable": ("השרת לא יכול להציג קובצי PDF כרגע.", "The server cannot show PDF files right now."),
    "busy": ("קובץ אחר נבדק כעת. אפשר לנסות שוב בעוד רגע.", "Another file is being checked. Try again in a moment."),
}
register("tenants_documents", TEXTS)

router = APIRouter(route_class=ModuleFirstRoute)
TYPES = ["application/pdf", "image/jpeg", "image/png"]


def _error(e: Exception) -> ApiError:
    if isinstance(e, FieldInvalid):
        return field_error(t("tenants_documents.invalid"), [e.field], problems=[{"field": e.field, "code": e.code}])
    if isinstance(e, aud.Unknown) or getattr(e, "status", 404) == 404:
        return not_found(t("tenants_documents.not_found"))
    code, details = e.code, e.details  # type: ignore[attr-defined]
    return ApiError(e.status, code, t(f"tenants_documents.{code}", **{k: v for k, v in details.items() if k == "max"}),  # type: ignore[attr-defined]
                    retryable=e.status in (429, 503), details=details)  # type: ignore[attr-defined]


_REFUSALS = (docs.Refused, df.Refused, FieldInvalid, aud.Unknown)


def _read(conn: sqlite3.Connection, principal: Principal, do: Callable[[docs.Desk], Any]) -> Any:
    try:
        return do(docs.Desk(Viewer(conn, principal)))
    except _REFUSALS as e:
        raise _error(e) from e


class _Write:
    """One change: `do(desk)` inside a write transaction, its audit row, the message handed over after the commit, the document as it is."""

    def __init__(self, request: Request, principal: Principal) -> None:
        self.request, self.principal, self.db = request, principal, request.app.state.db
        self.sent: tuple[dict[str, Any], list[ms.Job]] | None = None

    def audit(self, conn: sqlite3.Connection, action: str, document_id: str, building_id: str, **details: Any) -> None:
        audit(conn, actor=self.principal, action=f"tenants.document.{action}", decision="allowed", resource_type="tenant_document", resource_id=document_id,
              request_id=_rid(self.request), details={"building": building_id, **details})

    def run(self, do: Callable[[docs.Desk], str]) -> dict[str, Any]:
        try:
            with self.db.connection(label="tenants.documents.write") as conn:
                document_id = do(docs.Desk(Viewer(conn, self.principal)))
            if self.sent is not None:
                ms.dispatch(self.db, self.sent[0]["id"], self.sent[1], urgent=False, publishing=False)
            with self.db.connection(mode="read", label="tenants.documents.written") as conn:
                return docs.Desk(Viewer(conn, self.principal)).detail(document_id)
        except _REFUSALS as e:
            raise _error(e) from e


# ---------------------------------------------------------------- inputs

class _Body(BaseModel):
    model_config = ConfigDict(extra="forbid")


class PreviewIn(_Body):
    """A new document (building, title, audience), or the next version of one (`document_id` alone)."""
    document_id: StrictStr | None = None
    building_id: StrictStr | None = None
    title: StrictStr | None = None
    audience: dict[str, Any] | None = None
    notify: StrictBool


class PublishIn(_Body):
    building_id: StrictStr
    file_id: StrictStr
    title: StrictStr
    kind: Literal["rules", "minutes", "guide"]
    audience: dict[str, Any] | None = None
    ask_read: StrictBool
    notify: StrictBool
    token: StrictStr


class RevisionIn(_Body):
    revision: StrictInt


class PatchIn(RevisionIn):
    title: StrictStr | None = None
    kind: Literal["rules", "minutes", "guide"] | None = None
    audience: dict[str, Any] | None = None
    whole_building: StrictBool = False  # yes, everybody: asked for when a place of the stored audience was deleted
    ask_read: StrictBool | None = None


class VersionIn(RevisionIn):
    file_id: StrictStr
    what_changed: StrictStr
    ask_again: StrictBool
    notify: StrictBool
    token: StrictStr


class RemindIn(RevisionIn):
    token: StrictStr


# ---------------------------------------------------------------- compose, the file, the preview, the publication

@router.get("/tenants/documents/compose", **wire(W.TenantDocumentCompose))
def compose(building_id: str | None = Query(default=None, max_length=64), principal: Principal = Depends(current_principal_ro),
            conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """TENANT-DOCUMENTS-2820: what the documents screen needs for one building."""
    def do(desk: docs.Desk) -> dict[str, Any]:
        buildings, sendable = desk.readable(), [b["id"] for b in desk.sendable()]
        ids = [b["id"] for b in buildings]
        if building_id is not None and building_id not in ids:
            raise docs.NotFound()
        chosen = building_id or next(iter([*sendable, *ids]), None)
        return {"buildings": [{"id": b["id"], "name": b["name"], "site_name": b["site_name"]} for b in buildings], "building_id": chosen,
                "may_publish": chosen in sendable, "may_delete_version": bool(chosen) and desk.may_delete_version(chosen),
                "rules": list(docs.RULES), "kinds": list(docs.KINDS), "floors": _floors(conn, chosen) if chosen else [],
                "limits": {"title": docs.TITLE_MAX, "what_changed": docs.CHANGED_MAX, **df.limits(conn), "types": TYPES},
                "defaults": {"ask_read": desk.v.setting("documents.ask_read", chosen), "notify": desk.v.setting("documents.notify", chosen)},
                "author": docs.author_kind(desk.v, chosen) if chosen else "management"}

    return _read(conn, principal, do)


@router.post("/tenants/documents/files", status_code=201, **wire(W.TenantDocumentFileAdded))
async def add_file(request: Request, building_id: str = Query(max_length=64), file: UploadFile = File(...),
                   principal: Principal = Depends(current_principal_ro)) -> dict[str, Any]:
    """TENANT-DOCUMENTS-2820: one file, judged by its bytes, stored with a picture of every page. Its uploader publishes it within a day.
    The check may take a minute: when the caller goes away it stops, and the next upload takes its place."""
    cancel, answer, failed = threading.Event(), [], []

    async def watch() -> None:
        while not await request.is_disconnected():
            await anyio.sleep(0.25)
        cancel.set()

    async with anyio.create_task_group() as tasks:
        tasks.start_soon(watch)
        try:
            answer.append(await anyio.to_thread.run_sync(_add_file, request, building_id, file, principal, cancel))
        except Exception as e:  # noqa: BLE001 - raised below as it is, not as a group
            failed.append(e)
        tasks.cancel_scope.cancel()
    if failed:
        raise failed[0]
    return answer[0]


def _add_file(request: Request, building_id: str, file: UploadFile, principal: Principal, cancel: threading.Event) -> dict[str, Any]:
    db, data_dir, file_id = request.app.state.db, settings_of(request).data_dir, new_id()
    try:
        with db.connection(mode="read", label="tenants.documents.upload") as conn:
            docs.Desk(Viewer(conn, principal)).building(building_id)
            df.check_room(conn)
            limits = df.limits(conn)
        taken = df.take(data_dir, file_id, file.file.read(limits["max_bytes"] + 1), **limits, cancel=cancel)
    except df.Cancelled:
        raise _error(df.Refused(429, "busy")) from None  # nobody is there to read it
    except df.Refused as e:
        with db.connection(label="tenants.documents.refused") as conn:
            audit(conn, actor=principal, action="tenants.document.file_refused", decision="denied", resource_type="tenant_building", resource_id=building_id,
                  reason=e.code, request_id=_rid(request))
        raise _error(e) from e
    except docs.Refused as e:
        raise _error(e) from e
    try:
        with db.connection(label="tenants.documents.write") as conn:
            docs.Desk(Viewer(conn, principal)).building(building_id)  # the check took a while: the caller may have lost the building
            row, old = df.insert(conn, file_id, building_id, taken, file.filename, principal.user_id)
            _Write(request, principal).audit(conn, "file_uploaded", file_id, building_id, kind=row["kind"], bytes=row["bytes"], pages=row["pages"])
    except BaseException as e:
        df.drop(data_dir, file_id)
        if isinstance(e, docs.Refused):
            raise _error(e) from e
        raise
    for i in old:
        df.drop(data_dir, i)
    return {"file": {**{k: row[k] for k in ("id", "name", "kind", "bytes", "pages")}, "expires_at": df.expires_at(row["created_at"])}}


def _draft(desk: docs.Desk, building_id: str, title: str, audience: dict[str, Any] | None, notify: bool) -> docs.Draft:
    desk.building(building_id)
    return docs.Draft(desk, building_id=building_id, title=docs.clean_title(title), audience_json=docs.clean_audience(desk.conn, building_id, audience),
                      notify=notify)


def _next(desk: docs.Desk, d: dict[str, Any], notify: bool) -> docs.Draft:
    return docs.Draft(desk, building_id=d["building_id"], title=d["title"], audience_json=d["audience_json"], notify=notify, d=d)


@router.post("/tenants/documents/preview", **wire(W.TenantDocumentPreview))
def preview(body: PreviewIn, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """TENANT-DOCUMENTS-2820: who will see it and what message goes with it, with the one-time token of the publication."""
    def do(desk: docs.Desk) -> dict[str, Any]:
        if body.document_id is not None:
            if body.building_id is not None or body.title is not None or body.audience is not None:
                raise FieldInvalid("document_id", "alone")
            return _next(desk, desk.change(body.document_id), body.notify).view()
        if body.building_id is None:
            raise FieldInvalid("building_id", "required")
        return _draft(desk, body.building_id, body.title or "", body.audience, body.notify).view()

    return _read(conn, principal, do)


@router.post("/tenants/documents", status_code=201, **wire(W.TenantDocumentDetail))
def publish(request: Request, body: PublishIn, principal: Principal = Depends(current_principal_ro)) -> dict[str, Any]:
    """TENANT-DOCUMENTS-2820: publish what the preview showed. The same request again answers the document it made."""
    w = _Write(request, principal)

    def do(desk: docs.Desk) -> str:
        draft = _draft(desk, body.building_id, body.title, body.audience, body.notify)
        earlier = docs.by_send_key(desk.conn, "tenant_documents", body.token)
        if earlier is not None:
            return str(desk.read(earlier)["id"])
        draft.check(body.token)
        did = docs.publish(desk, draft, file_id=body.file_id, kind=body.kind, ask_read=body.ask_read, token=body.token, user_id=principal.user_id)
        w.sent = draft.send(did, 1, principal.user_id, body.ask_read)
        w.audit(desk.conn, "published", did, body.building_id, kind=body.kind, people=draft.plan.people, ask_read=body.ask_read, notify=w.sent is not None,
                rule=draft.rule["rule"], floors=len(draft.rule["floors"]), units=len(draft.rule["units"]))
        return did

    return w.run(do)


# ---------------------------------------------------------------- reading

@router.get("/tenants/documents", **wire(W.TenantDocumentList))
def list_documents(building_id: str | None = Query(default=None, max_length=64), kind: Literal["rules", "minutes", "guide"] | None = None,
                   state: Literal["published", "hidden", "deleted"] | None = None, offset: int = Query(default=0, ge=0, le=100000),
                   limit: int = Query(default=50, ge=1, le=100), principal: Principal = Depends(current_principal_ro),
                   conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """TENANT-DOCUMENTS-2820: the documents of the buildings the caller reads, the newest version first."""
    def do(desk: docs.Desk) -> dict[str, Any]:
        ids = [b["id"] for b in desk.readable()]
        if building_id is not None:
            if building_id not in ids:
                raise docs.NotFound()
            ids = [building_id]
        rows, kinds = docs.list_for(conn, ids, [b for b in ids if desk.v.committee_bound(b)], kind=kind, state=state, offset=offset, limit=limit)
        return {"documents": [desk.view(d) for d in rows], "total": kinds[kind] if kind else sum(kinds.values()), "offset": offset, "limit": limit,
                "kinds": kinds}

    return _read(conn, principal, do)


@router.get("/tenants/documents/{document_id}", **wire(W.TenantDocumentDetail))
def get_document(document_id: str, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """TENANT-DOCUMENTS-2820: one document with its versions."""
    return _read(conn, principal, lambda desk: desk.detail(document_id))


@router.get("/tenants/documents/{document_id}/missing", **wire(W.TenantDocumentMissing))
def missing(document_id: str, offset: int = Query(default=0, ge=0, le=100000), limit: int = Query(default=50, ge=1, le=100),
            principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """TENANT-DOCUMENTS-2820: who did not read it yet - by name only where the receipts setting allows this reader names."""
    def do(desk: docs.Desk) -> dict[str, Any]:
        d = desk.read(document_id)
        receipts, people = desk.receipts(d), desk.missing(d)
        page = people[offset:offset + limit] if receipts == "names" else []
        return {"people": [{"card_id": c["id"], "name": c["name"], "unit": c["unit_label"], "unit_name": c.get("unit_name"), "state": c["state"]} for c in page],
                "total": len(people) if receipts in docs.SHOWS else None, "offset": offset, "limit": limit, "receipts": receipts}

    return _read(conn, principal, do)


def _file_row(conn: sqlite3.Connection, principal: Principal, document_id: str, n: int) -> tuple[dict[str, Any], dict[str, Any]]:
    def do(desk: docs.Desk) -> tuple[dict[str, Any], dict[str, Any]]:
        d = desk.read(document_id)
        r = desk.version(d, n)
        f = {**r, "id": r["file_id"]}
        if f["state"] != "ready":
            raise docs.Refused("document_unreadable" if f["state"] == "failed" else "document_preparing")
        return d, f

    return _read(conn, principal, do)


@router.get("/tenants/documents/{document_id}/versions/{n}/pages/{page}")
def page_picture(request: Request, document_id: str, n: int, page: int, principal: Principal = Depends(current_principal_ro),
                 conn: sqlite3.Connection = Depends(get_read_conn)) -> Response:
    """TENANT-DOCUMENTS-2820: one page of any version, as a picture."""
    _d, f = _file_row(conn, principal, document_id, n)
    path = gate_document_store.page_file(settings_of(request).data_dir, f["id"], page) if 1 <= page <= int(f["pages"]) else None
    if path is None:
        raise _error(docs.NotFound())
    return FileResponse(path, media_type="image/jpeg", headers={"X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store"})


@router.get("/tenants/documents/{document_id}/versions/{n}/file")
def download(request: Request, document_id: str, n: int, principal: Principal = Depends(current_principal_ro)) -> Response:
    """TENANT-DOCUMENTS-2820: the original of any version - a download only, never opened in the page; logged."""
    db = request.app.state.db
    with db.connection(mode="read", label="tenants.documents.file") as conn:
        d, f = _file_row(conn, principal, document_id, n)
    path = df.source_file(settings_of(request).data_dir, f)
    if path is None:
        raise _error(docs.NotFound())
    with db.connection(label="tenants.documents.file") as conn:
        _Write(request, principal).audit(conn, "downloaded", document_id, d["building_id"], version=n)
    return FileResponse(path, media_type="application/pdf" if f["kind"] == "pdf" else "image/jpeg", filename=f["name"], content_disposition_type="attachment",
                        headers={"X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store", "Content-Security-Policy": "sandbox"})


# ---------------------------------------------------------------- changing

@router.patch("/tenants/documents/{document_id}", **wire(W.TenantDocumentDetail))
def change(request: Request, document_id: str, body: PatchIn, principal: Principal = Depends(current_principal_ro)) -> dict[str, Any]:
    """TENANT-DOCUMENTS-2820: correct the title, the kind, the audience or the request to confirm. Nobody is told."""
    w = _Write(request, principal)

    def do(desk: docs.Desk) -> str:
        d = desk.change(document_id, body.revision)
        fields: dict[str, Any] = {}
        if body.title is not None:
            fields["title"] = docs.clean_title(body.title)
        if body.kind is not None:
            fields["kind"] = body.kind
        if body.audience is not None:
            fields["audience_json"] = docs.clean_audience(desk.conn, d["building_id"], body.audience, d, whole_building=body.whole_building)
        if body.ask_read is not None:
            fields["ask_read"] = int(body.ask_read)
        fields = {k: v for k, v in fields.items() if d[k] != v}
        if fields:
            if "audience_json" in fields:
                fields["audience_changed"] = 1
            docs.set_fields(desk.conn, d, **fields)
            w.audit(desk.conn, "changed", document_id, d["building_id"], fields=sorted(k.removesuffix("_json") for k in fields if k != "audience_changed"))
        return document_id

    return w.run(do)


@router.post("/tenants/documents/{document_id}/versions", **wire(W.TenantDocumentDetail))
def new_version(request: Request, document_id: str, body: VersionIn, principal: Principal = Depends(current_principal_ro)) -> dict[str, Any]:
    """TENANT-DOCUMENTS-2820: the next version. The earlier one stays for the management; `ask_again` asks everybody to read again."""
    w = _Write(request, principal)

    def do(desk: docs.Desk) -> str:
        d = desk.change(document_id)
        if docs.by_send_key(desk.conn, "tenant_document_versions", body.token) == document_id:
            return document_id
        changed = ms.clean_line(body.what_changed, "what_changed", docs.CHANGED_MAX, required=True)
        d = desk.change(document_id, body.revision)
        draft = _next(desk, d, body.notify)
        draft.check(body.token)
        n = docs.add_version(desk, d, file_id=body.file_id, what_changed=changed, ask_again=body.ask_again, token=body.token, user_id=principal.user_id)
        w.sent = draft.send(document_id, n, principal.user_id, bool(d["ask_read"]) and body.ask_again)
        w.audit(desk.conn, "version_published", document_id, d["building_id"], version=n, ask_again=body.ask_again, notify=w.sent is not None)
        return document_id

    return w.run(do)


@router.post("/tenants/documents/{document_id}/remind/preview", **wire(W.TenantDocumentRemindPreview))
def remind_preview(document_id: str, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """TENANT-DOCUMENTS-2820: how many did not read, and how the reminder reaches them."""
    return _read(conn, principal, lambda desk: docs.Reminder(desk, desk.change(document_id)).view())


@router.post("/tenants/documents/{document_id}/remind", **wire(W.TenantDocumentDetail))
def remind(request: Request, document_id: str, body: RemindIn, principal: Principal = Depends(current_principal_ro)) -> dict[str, Any]:
    """TENANT-DOCUMENTS-2820: the reminder the preview showed, only to whoever did not read."""
    w = _Write(request, principal)

    def do(desk: docs.Desk) -> str:
        r = docs.Reminder(desk, desk.change(document_id, body.revision))
        if r.token != body.token:
            raise docs.Refused("tenants_preview_changed")
        w.sent = r.send(principal.user_id)
        w.audit(desk.conn, "reminded", document_id, r.d["building_id"], missing=len(r.missing), in_app=r.plan.in_app, by_whatsapp=r.plan.by_whatsapp,
                reminder=int(r.d["reminders"]) + 1)
        return document_id

    return w.run(do)


def _state(request: Request, principal: Principal, document_id: str, revision: int, word: str, states: tuple[str, ...], **fields: Any) -> dict[str, Any]:
    w = _Write(request, principal)

    def do(desk: docs.Desk) -> str:
        d = desk.change(document_id, revision, states)
        docs.set_fields(desk.conn, d, **fields)
        w.audit(desk.conn, word, document_id, d["building_id"])
        return document_id

    return w.run(do)


@router.post("/tenants/documents/{document_id}/hide", **wire(W.TenantDocumentDetail))
def hide(request: Request, document_id: str, body: RevisionIn, principal: Principal = Depends(current_principal_ro)) -> dict[str, Any]:
    """TENANT-DOCUMENTS-2820: take it from the residents; the confirmations stay."""
    return _state(request, principal, document_id, body.revision, "hidden", ("published",), state="hidden")


@router.post("/tenants/documents/{document_id}/show", **wire(W.TenantDocumentDetail))
def show(request: Request, document_id: str, body: RevisionIn, principal: Principal = Depends(current_principal_ro)) -> dict[str, Any]:
    """TENANT-DOCUMENTS-2820: a hidden document is back with the residents."""
    return _state(request, principal, document_id, body.revision, "shown", ("hidden",), state="published")


@router.delete("/tenants/documents/{document_id}", **wire(W.TenantDocumentDetail))
def delete(request: Request, document_id: str, revision: int = Query(ge=1), principal: Principal = Depends(current_principal_ro)) -> dict[str, Any]:
    """TENANT-DOCUMENTS-2820: delete; it can be brought back for `documents.deleted_days`, then it is gone with its files."""
    return _state(request, principal, document_id, revision, "deleted", ("published", "hidden"), state="deleted", deleted_at=docs.now_iso(),
                  deleted_by=principal.user_id)


@router.post("/tenants/documents/{document_id}/restore", **wire(W.TenantDocumentDetail))
def restore(request: Request, document_id: str, body: RevisionIn, principal: Principal = Depends(current_principal_ro)) -> dict[str, Any]:
    """TENANT-DOCUMENTS-2820: bring a deleted document back, hidden from the residents until it is shown."""
    return _state(request, principal, document_id, body.revision, "restored", ("deleted",), state="hidden", deleted_at=None, deleted_by=None)


def _version_state(request: Request, principal: Principal, document_id: str, n: int, revision: int, *, delete: bool) -> dict[str, Any]:
    w = _Write(request, principal)

    def do(desk: docs.Desk) -> str:
        d, r = desk.change_version(document_id, n, revision, deleted=not delete)
        docs.mark_version(desk.conn, d, r["id"], principal.user_id if delete else None)
        w.audit(desk.conn, "version_deleted" if delete else "version_restored", document_id, d["building_id"], version=n)
        return document_id

    return w.run(do)


@router.delete("/tenants/documents/{document_id}/versions/{n}", **wire(W.TenantDocumentDetail))
def delete_version(request: Request, document_id: str, n: int, revision: int = Query(ge=1), confirm: int = Query(),
                   principal: Principal = Depends(current_principal_ro)) -> dict[str, Any]:
    """TENANT-DOCUMENTS-2820: delete one earlier version. `confirm` is the number of the version, said again by a second approval on the screen."""
    if confirm != n:
        raise _error(FieldInvalid("confirm", "mismatch"))
    return _version_state(request, principal, document_id, n, revision, delete=True)


@router.post("/tenants/documents/{document_id}/versions/{n}/restore", **wire(W.TenantDocumentDetail))
def restore_version(request: Request, document_id: str, n: int, body: RevisionIn, principal: Principal = Depends(current_principal_ro)) -> dict[str, Any]:
    """TENANT-DOCUMENTS-2820: bring a deleted version back."""
    return _version_state(request, principal, document_id, n, body.revision, delete=False)
