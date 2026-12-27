"""TENANT-DOCUMENTS-2820 (docs/changes/TENANT-DOCUMENTS-2820.md): documents for residents - the file, the publication, the versions, who
sees what, "I have read it", the reminder, hiding and deleting, the backup and the privacy side.

Every phone number, name and text here is invented. The page pictures need poppler (pdftoppm, pdfinfo), as in the product's image:
without it the tests are skipped, and with SW_REQUIRE_POPPLER=1 (the run on the test server) the run fails instead."""
from __future__ import annotations

import datetime as dt
import io
import json
import os
import shutil

import pytest
from PIL import Image
from tenants_gate_world import API, PHONE_A, PHONE_B, PHONE_C, build_gate, crid

DOCS = f"{API}/tenants/documents"
DANA, ELI, BINA = "דנה לוי", "אלי מזרחי", "בינה כץ"
PDF = "application/pdf"
NO_POPPLER = not (shutil.which("pdftoppm") and shutil.which("pdfinfo"))
if NO_POPPLER and os.environ.get("SW_REQUIRE_POPPLER") == "1":
    raise RuntimeError("SW_REQUIRE_POPPLER=1 but pdftoppm / pdfinfo are missing: these tests must run here, not be skipped")
pytestmark = pytest.mark.skipif(NO_POPPLER, reason="poppler is not installed")


# ---------------------------------------------------------------- the world

def pdf(pages: int = 2, extra: str = "", text: str = "rules") -> bytes:
    """A small real PDF of `pages` pages; `extra` goes into its catalogue."""
    objs = ["", ""]  # 1 catalogue, 2 page tree
    kids = []
    for n in range(pages):
        stream = f"BT /F1 24 Tf 60 700 Td ({text} {n + 1}) Tj ET"
        page_no = len(objs) + 1
        objs.append(f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents {page_no + 1} 0 R "
                    "/Resources << /Font << /F1 << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> >> >> >>")
        objs.append(f"<< /Length {len(stream)} >>\nstream\n{stream}\nendstream")
        kids.append(f"{page_no} 0 R")
    objs[0] = f"<< /Type /Catalog /Pages 2 0 R {extra} >>"
    objs[1] = f"<< /Type /Pages /Kids [{' '.join(kids)}] /Count {pages} >>"
    out, at = b"%PDF-1.4\n", []
    for i, body in enumerate(objs, 1):
        at.append(len(out))
        out += f"{i} 0 obj\n{body}\nendobj\n".encode()
    xref = len(out)
    out += f"xref\n0 {len(objs) + 1}\n0000000000 65535 f \n".encode() + b"".join(f"{a:010d} 00000 n \n".encode() for a in at)
    return out + f"trailer\n<< /Size {len(objs) + 1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n".encode()


def picture(fmt: str = "PNG", size: tuple[int, int] = (300, 200)) -> bytes:
    b = io.BytesIO()
    Image.new("RGB", size, (200, 30, 30)).save(b, fmt)
    return b.getvalue()


@pytest.fixture()
def g(settings, monkeypatch):
    """Dana (tenant, A-5), Eli (tenant, A-9) and Noam (owner without a phone, A-5) in building A; Bina in building B."""
    from smplwise.services.tenants import document_files as df

    monkeypatch.setattr(df, "free_bytes", lambda _folder: df.FREE_MIN, raising=False)  # the test machine's own disk is not judged
    world = build_gate(settings, monkeypatch)
    world.card("a5", "נועם לוי", None, role="owner")
    return world


def upload(g, data: bytes | None = None, name: str = "house rules.pdf", building: str = "building", headers=None, expect: int = 201):
    r = g.c.post(f"{DOCS}/files", params={"building_id": g.ids[building]}, files={"file": (name, pdf() if data is None else data, "text/html")},
                 headers=headers or {})
    assert r.status_code == expect, r.text
    return r.json()["file"] if expect == 201 else r.json()


def publish(g, *, title: str = "תקנון הבית", kind: str = "rules", audience=None, ask: bool = True, notify: bool = False, building: str = "building",
            headers=None, data: bytes | None = None, expect: int = 201):
    f = upload(g, data, building=building, headers=headers)
    base = {"building_id": g.ids[building], "title": title, "audience": audience or {"rule": "all"}, "notify": notify}
    p = g.c.post(f"{DOCS}/preview", json=base, headers=headers or {})
    assert p.status_code == 200, p.text
    r = g.c.post(DOCS, json={**base, "file_id": f["id"], "kind": kind, "ask_read": ask, "token": p.json()["token"]}, headers=headers or {})
    assert r.status_code == expect, r.text
    return r.json()


def new_version(g, doc, *, again: bool, changed: str = "נוספה חניית אורחים", notify: bool = False, pages: int = 3, headers=None):
    d = doc["document"]
    f = upload(g, pdf(pages, text="new"), headers=headers)
    p = g.c.post(f"{DOCS}/preview", json={"document_id": d["id"], "notify": notify}, headers=headers or {})
    assert p.status_code == 200, p.text
    r = g.c.post(f"{DOCS}/{d['id']}/versions", json={"revision": d["revision"], "file_id": f["id"], "what_changed": changed, "ask_again": again,
                                                     "notify": notify, "token": p.json()["token"]}, headers=headers or {})
    assert r.status_code == 200, r.text
    return r.json()


def act(g, doc, what: str, expect: int = 200, headers=None, **body):
    d = doc["document"]
    r = g.c.post(f"{DOCS}/{d['id']}/{what}", json={"revision": d["revision"], **body}, headers=headers or {})
    assert r.status_code == expect, r.text
    return r.json()


def one(g, doc, headers=None, expect: int = 200):
    r = g.c.get(f"{DOCS}/{doc['document']['id']}", headers=headers or {})
    assert r.status_code == expect, r.text
    return r.json()


def phone(g, number: str, building: str = "building"):
    p = g.pair(number, building=building)
    g.session(p)
    return p


def mine(g, p) -> list[dict]:
    r = g.get(p, "/api/documents")
    assert r.status_code == 200, r.text
    return r.json()["documents"]


def confirm(g, p, doc, version: int, expect: int = 200, rid: str | None = None):
    r = g.post(p, f"/api/documents/{doc['document']['id']}/read", {"client_request_id": rid or crid(), "version": version})
    assert r.status_code == expect, r.text
    return r.json()


def not_found(g, p, doc_id: str, version: int = 1) -> None:
    """Every way in answers exactly like an id that does not exist."""
    for path in (f"/api/documents/{doc_id}", f"/api/documents/{doc_id}/versions/{version}/pages/1"):
        r, never = g.get(p, path), g.get(p, path.replace(doc_id, "0123456789abcdef"))
        assert (r.status_code, r.content) == (404, never.content), path
    r = g.post(p, f"/api/documents/{doc_id}/read", {"client_request_id": crid(), "version": version})
    assert r.status_code == 404, r.text


# ---------------------------------------------------------------- the file

def test_a_pdf_becomes_page_pictures_and_keeps_a_safe_name(g):
    f = upload(g, pdf(3), name="../../etc/<b>תקנון\u202e.html")
    assert f["kind"] == "pdf" and f["pages"] == 3 and f["bytes"] == len(pdf(3)) and f["expires_at"]
    assert not set('/\\<>"') & set(f["name"]) and ".." not in f["name"] and "\u202e" not in f["name"] and f["name"].endswith(".pdf")
    folder = g.settings.data_dir / "tenants" / "documents" / f["id"]
    assert sorted(x.name for x in folder.iterdir()) == ["p-001.jpg", "p-002.jpg", "p-003.jpg", "source.pdf"]
    with Image.open(folder / "p-001.jpg") as im:
        assert im.format == "JPEG" and max(im.size) <= 1800


def test_a_picture_is_encoded_again_and_is_one_page(g):
    f = upload(g, picture("PNG", (2400, 1200)), name="notice.png")
    assert f["kind"] == "image" and f["pages"] == 1 and f["name"] == "notice.jpg"
    with Image.open(g.settings.data_dir / "tenants" / "documents" / f["id"] / "p-001.jpg") as im:
        assert im.format == "JPEG" and max(im.size) == 1800


@pytest.mark.parametrize("data, status, code", [
    (b"<html><script>alert(1)</script></html>", 415, "unsupported_format"),
    (b"MZ\x90\x00" + b"\x00" * 200, 415, "unsupported_format"),
    (b"", 415, "unsupported_format"),
    (b"%PDF-1.4\nnothing here", 422, "pdf_invalid"),
    (pdf(1, extra="/OpenAction << /S /JavaScript /JS (app.alert(1)) >>"), 422, "pdf_refused"),
    (b"%PDF-1.4\nbroken\n%%EOF\n", 422, "pdf_invalid"),
    (pdf(1) + b"0" * (10 * 1024 * 1024), 413, "too_large"),
], ids=["html", "program", "empty", "cut", "script", "broken", "large"])
def test_what_the_file_really_is_decides(g, data, status, code):
    r = g.c.post(f"{DOCS}/files", params={"building_id": g.ids["building"]}, files={"file": ("rules.pdf", data, PDF)})
    assert (r.status_code, r.json()["code"]) == (status, code), r.text
    root = g.settings.data_dir / "tenants" / "documents"
    assert not root.exists() or not list(root.iterdir()), "nothing of a refused file stays"
    assert g.rows("SELECT * FROM tenant_document_files") == []


def test_the_size_and_page_settings_are_kept(g):
    g.put_settings({"documents.max_pages": 2, "documents.max_mb": 1})
    r = g.c.post(f"{DOCS}/files", params={"building_id": g.ids["building"]}, files={"file": ("a.pdf", pdf(3), PDF)})
    assert (r.status_code, r.json()["code"], r.json()["details"]["max"]) == (422, "too_many_pages", 2)
    big = pdf(1).replace(b"%PDF-1.4\n", b"%PDF-1.4\n%" + b"x" * (1024 * 1024) + b"\n")
    r = g.c.post(f"{DOCS}/files", params={"building_id": g.ids["building"]}, files={"file": ("a.pdf", big, PDF)})
    assert (r.status_code, r.json()["code"]) == (413, "too_large")


def test_a_file_nobody_published_goes_after_a_day(g):
    from smplwise.services.tenants import document_files as df

    f = upload(g)
    folder = g.settings.data_dir / "tenants" / "documents" / f["id"]
    now = dt.datetime.now(dt.timezone.utc)
    with g.db.connection() as conn:
        df.clean(conn, g.settings.data_dir, now + dt.timedelta(hours=23))
    assert folder.is_dir()
    with g.db.connection() as conn:
        df.clean(conn, g.settings.data_dir, now + dt.timedelta(hours=25))
    assert not folder.exists() and g.rows("SELECT * FROM tenant_document_files") == []


def test_a_person_keeps_ten_unpublished_files_at_most(g, monkeypatch):
    from smplwise.services.tenants import document_files as df

    monkeypatch.setattr(df, "PENDING_MAX", 2)
    kept = publish(g)
    ids = [upload(g, picture())["id"] for _ in range(3)]
    left = {r["id"] for r in g.rows("SELECT id FROM tenant_document_files")}
    assert set(ids[1:]) <= left and ids[0] not in left and len(left) == 3
    assert not (g.settings.data_dir / "tenants" / "documents" / ids[0]).exists()
    assert g.c.get(f"{DOCS}/{kept['document']['id']}/versions/1/pages/1").status_code == 200


def test_a_file_is_used_once_and_only_by_whoever_uploaded_it(g):
    doc = publish(g)
    used = g.rows("SELECT id FROM tenant_document_files")[0]["id"]
    base = {"building_id": g.ids["building"], "title": "שני", "audience": {"rule": "all"}, "notify": False}
    token = g.c.post(f"{DOCS}/preview", json=base).json()["token"]
    r = g.c.post(DOCS, json={**base, "file_id": used, "kind": "guide", "ask_read": True, "token": token})
    assert (r.status_code, r.json()["code"]) == (409, "document_file_gone")
    h = g.bind("moshe", "tenants_manager", "building", g.ids["building"])
    his = upload(g, headers=h)
    r = g.c.post(DOCS, json={**base, "file_id": his["id"], "kind": "guide", "ask_read": True, "token": token})
    assert (r.status_code, r.json()["code"]) == (409, "document_file_gone")
    assert one(g, doc)["document"]["version"] == 1


# ---------------------------------------------------------------- publishing

def test_publishing_twice_with_one_token_makes_one_document(g):
    f = upload(g)
    base = {"building_id": g.ids["building"], "title": "  תקנון   הבית ", "audience": {"rule": "all"}, "notify": False}
    p = g.c.post(f"{DOCS}/preview", json=base).json()
    assert p["people"] == 3 and p["units"] == 2 and p["in_app"] == 0 and p["message"] is None
    body = {**base, "file_id": f["id"], "kind": "rules", "ask_read": True, "token": p["token"]}
    first, again = g.c.post(DOCS, json=body), g.c.post(DOCS, json=body)
    assert first.status_code == 201 and again.status_code == 201, again.text
    assert first.json()["document"]["id"] == again.json()["document"]["id"] and first.json()["document"]["title"] == "תקנון הבית"
    assert len(g.rows("SELECT id FROM tenant_documents")) == 1


def test_an_audience_that_changed_since_the_preview_is_shown_again(g):
    f = upload(g)
    base = {"building_id": g.ids["building"], "title": "תקנון", "audience": {"rule": "all"}, "notify": False}
    token = g.c.post(f"{DOCS}/preview", json=base).json()["token"]
    g.card("a9", "רות אבן", "050-000-0104")
    r = g.c.post(DOCS, json={**base, "file_id": f["id"], "kind": "rules", "ask_read": True, "token": token})
    assert (r.status_code, r.json()["code"]) == (409, "tenants_preview_changed") and r.json()["details"]["preview"]["people"] == 4


def test_the_message_of_a_publication_is_an_ordinary_message(g):
    p = phone(g, PHONE_A)
    publish(g, notify=True, title="תקנון הבית")
    got = g.get(p, "/api/messages").json()["messages"]
    assert len(got) == 1 and "תקנון הבית" in got[0]["title"]
    assert len(g.c.get(f"{API}/tenants/messages").json()["messages"]) == 1


def test_a_building_without_such_residents_yet_may_have_a_document(g):
    doc = publish(g, audience={"rule": "business"}, notify=True)
    assert doc["document"]["state"] == "published" and g.rows("SELECT id FROM tenant_messages") == [], "a message to nobody is not sent"
    assert g.c.get(DOCS).json()["total"] == 1


def test_without_app_and_a_foreign_floor_are_refused(g):
    base = {"building_id": g.ids["building"], "title": "תקנון", "notify": False}
    assert g.c.post(f"{DOCS}/preview", json={**base, "audience": {"rule": "without_app"}}).status_code == 422
    assert g.c.post(f"{DOCS}/preview", json={**base, "audience": {"rule": "all", "floors": [g.ids["floor_b1"]]}}).json()["code"] == "tenants_audience_gone"


# ---------------------------------------------------------------- who sees it

def test_only_the_audience_reaches_a_document_also_by_guessing_its_id(g):
    dana, eli = phone(g, PHONE_A), phone(g, PHONE_B)
    bina = phone(g, PHONE_C, "building_b")
    everybody = publish(g, title="לכולם")
    unit = publish(g, title="לדירה 5", audience={"rule": "all", "units": [g.ids["a5"]]})
    floor = publish(g, title="לקומה 3", audience={"rule": "all", "floors": [g.ids["floor3"]]})
    owners = publish(g, title="לבעלים", audience={"rule": "owners"})
    assert {d["title"] for d in mine(g, dana)} == {"לכולם", "לדירה 5"}
    assert {d["title"] for d in mine(g, eli)} == {"לכולם", "לקומה 3"}
    assert mine(g, bina) == []
    for who, closed in ((dana, (floor, owners)), (eli, (unit, owners)), (bina, (everybody, unit, floor, owners))):
        for doc in closed:
            not_found(g, who, doc["document"]["id"])
    assert g.rows("SELECT * FROM tenant_document_reads") == [], "a refused look writes nothing"


def test_the_audience_is_judged_again_on_every_request(g):
    dana = phone(g, PHONE_A)
    doc = publish(g, audience={"rule": "all", "floors": [g.ids["floor2"]]})
    assert [d["title"] for d in mine(g, dana)] == ["תקנון הבית"]
    with g.db.connection() as conn:
        conn.execute("UPDATE tenant_cards SET unit_id = ? WHERE id = ?", (g.ids["a9"], g.cards[DANA]["id"]))
    assert mine(g, dana) == []
    not_found(g, dana, doc["document"]["id"])
    eli = phone(g, PHONE_B)
    d = one(g, doc)["document"]
    r = g.c.patch(f"{DOCS}/{d['id']}", json={"revision": d["revision"], "audience": {"rule": "all"}})
    assert r.status_code == 200, r.text
    assert len(mine(g, eli)) == 1 and len(mine(g, dana)) == 1


def test_a_resident_who_left_stops_seeing_and_is_not_counted(g):
    from smplwise.services.tenants import activity, privacy

    g.card("a9", "רות אבן", None)
    dana = phone(g, PHONE_A)
    doc = publish(g)
    confirm(g, dana, doc, 1)
    assert (one(g, doc)["document"]["people"], one(g, doc)["document"]["read"]) == (4, 1)
    with g.db.connection() as conn:
        privacy.remove_card_anyway(conn, g.cards[DANA]["id"], activity.SYSTEM)
    assert g.get(dana, "/api/documents").status_code in (401, 404)
    assert g.get(dana, f"/api/documents/{doc['document']['id']}").status_code in (401, 404)
    assert (one(g, doc)["document"]["people"], one(g, doc)["document"]["read"]) == (3, 0)


def test_a_resident_gets_pictures_only_never_the_file_and_never_an_old_version(g):
    dana = phone(g, PHONE_A)
    doc = publish(g)
    did = doc["document"]["id"]
    r = g.get(dana, f"/api/documents/{did}/versions/1/pages/2")
    assert r.status_code == 200 and r.headers["content-type"] == "image/jpeg" and r.content[:3] == b"\xff\xd8\xff"
    for tail in ("versions/1/pages/3", "versions/1/pages/0", "versions/1/pages/x", "versions/2/pages/1", "versions/1/file", "file"):
        assert g.get(dana, f"/api/documents/{did}/{tail}").status_code == 404, tail
    new_version(g, doc, again=False)
    assert g.get(dana, f"/api/documents/{did}/versions/1/pages/1").status_code == 404
    assert g.get(dana, f"/api/documents/{did}/versions/2/pages/3").status_code == 200
    assert "file" not in json.dumps(g.get(dana, f"/api/documents/{did}").json())


# ---------------------------------------------------------------- opened and read

def test_opening_is_not_reading_and_the_first_date_stays(g):
    from smplwise.wire.tenants_resident import ResidentDocument, ResidentDocumentRead, ResidentDocuments

    dana = phone(g, PHONE_A)
    doc = publish(g)
    did = doc["document"]["id"]
    whole = g.get(dana, "/api/documents").json()
    ResidentDocuments.model_validate(whole)
    assert whole["enabled"] is True and whole["waiting"] == 1
    row = whole["documents"][0]
    assert (row["state"], row["waiting"], row["read_at"], row["pages"], row["what_changed"]) == ("new", True, None, 2, "")
    ResidentDocument.model_validate(g.get(dana, f"/api/documents/{did}").json())
    assert mine(g, dana)[0]["state"] == "opened" and mine(g, dana)[0]["waiting"] is True
    d = one(g, doc)["document"]
    assert (d["opened"], d["read"], d["done"], d["counted"]) == (1, 0, 0, "read")
    rid = crid()
    said = confirm(g, dana, doc, 1, rid=rid)
    ResidentDocumentRead.model_validate(said)
    with g.db.connection() as conn:
        conn.execute("UPDATE tenant_document_reads SET read_at = '2026-01-02T03:04:05Z'")
    assert confirm(g, dana, doc, 1)["read_at"] == "2026-01-02T03:04:05Z", "pressed again: the first date"
    assert confirm(g, dana, doc, 1, rid=rid) == said, "the same request again: the same answer"
    row = mine(g, dana)[0]
    assert (row["state"], row["waiting"], row["read_at"]) == ("read", False, "2026-01-02T03:04:05Z")
    log = [r["action"] for r in g.rows("SELECT action FROM tenant_activity WHERE action LIKE 'document.%' ORDER BY id")]
    assert log == ["document.opened", "document.read"]
    kept = g.rows("SELECT * FROM tenant_activity") + g.rows("SELECT * FROM audit_log WHERE action LIKE 'tenants.document%'")
    assert "תקנון" not in json.dumps(kept, ensure_ascii=False, default=str), "never a title in a log"


def test_a_new_version_asks_again_only_when_told_to(g):
    dana = phone(g, PHONE_A)
    doc = publish(g)
    confirm(g, dana, doc, 1)
    doc = new_version(g, doc, again=False, changed="תוקנה טעות כתיב")
    row = mine(g, dana)[0]
    assert (row["version"], row["state"], row["waiting"], row["what_changed"]) == (2, "read", False, "תוקנה טעות כתיב")
    assert one(g, doc)["document"]["read"] == 1
    doc = new_version(g, doc, again=True, changed="שעות הבריכה")
    row = mine(g, dana)[0]
    assert (row["version"], row["state"], row["waiting"], row["read_at"]) == (3, "new", True, None)
    assert one(g, doc)["document"]["read"] == 0
    assert confirm(g, dana, doc, 1, expect=409)["code"] == "document_changed"
    confirm(g, dana, doc, 3)
    assert [v["n"] for v in one(g, doc)["versions"]] == [3, 2, 1]
    assert [v["what_changed"] for v in one(g, doc)["versions"]] == ["שעות הבריכה", "תוקנה טעות כתיב", ""]
    assert g.c.get(f"{DOCS}/{doc['document']['id']}/versions/1/pages/1").status_code == 200, "the management keeps the old version"
    assert len(g.rows("SELECT * FROM tenant_document_reads WHERE read_at IS NOT NULL")) == 2, "the earlier confirmation stays on record"


def test_what_changed_is_required_and_an_old_revision_is_refused(g):
    doc = publish(g)
    d = doc["document"]
    f = upload(g)
    token = g.c.post(f"{DOCS}/preview", json={"document_id": d["id"], "notify": False}).json()["token"]
    body = {"revision": d["revision"], "file_id": f["id"], "what_changed": " ", "ask_again": True, "notify": False, "token": token}
    assert g.c.post(f"{DOCS}/{d['id']}/versions", json=body).status_code == 422
    r = g.c.post(f"{DOCS}/{d['id']}/versions", json={**body, "what_changed": "חניה", "revision": d["revision"] + 5})
    assert (r.status_code, r.json()["code"]) == (409, "tenants_document_moved")


def test_a_new_version_sent_twice_is_one_version(g):
    doc = publish(g)
    d = doc["document"]
    f = upload(g)
    token = g.c.post(f"{DOCS}/preview", json={"document_id": d["id"], "notify": False}).json()["token"]
    body = {"revision": d["revision"], "file_id": f["id"], "what_changed": "חניה", "ask_again": True, "notify": False, "token": token}
    first, again = (g.c.post(f"{DOCS}/{d['id']}/versions", json=body) for _ in range(2))
    assert first.status_code == 200 and again.status_code == 200, again.text
    assert again.json()["document"]["version"] == 2


def test_a_document_that_asks_nothing_counts_openings(g):
    dana = phone(g, PHONE_A)
    doc = publish(g, ask=False, kind="guide")
    row = mine(g, dana)[0]
    assert (row["ask_read"], row["waiting"], row["state"]) == (False, False, "new")
    assert confirm(g, dana, doc, 1, expect=409)["code"] == "not_asked"
    g.get(dana, f"/api/documents/{doc['document']['id']}")
    d = one(g, doc)["document"]
    assert (d["counted"], d["done"], d["opened"], d["read"]) == ("opened", 1, 1, 0)


def test_a_new_holder_of_the_number_does_not_see_the_earlier_confirmation(g):
    dana = phone(g, PHONE_A)
    doc = publish(g)
    confirm(g, dana, doc, 1)
    with g.db.connection() as conn:
        conn.execute("UPDATE tenant_document_reads SET opened_at = '2026-01-01T00:00:00Z', read_at = '2026-01-01T00:00:00Z'")
    card = g.card_now(DANA)
    r = g.c.patch(f"{API}/tenants/cards/{card['id']}", json={"revision": card["revision"], "phone": "050-000-0177"})
    assert r.status_code == 200, r.text
    other = phone(g, "050-000-0177")
    assert (mine(g, other)[0]["state"], mine(g, other)[0]["read_at"]) == ("new", None)
    with g.db.connection() as conn:  # the change happened a day ago
        conn.execute("UPDATE tenant_cards SET phone_changed_at = ? WHERE id = ?",
                     ((dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=1)).strftime("%Y-%m-%dT%H:%M:%SZ"), card["id"]))
    said = confirm(g, other, doc, 1)
    assert said["read_at"] > "2026-01-01T00:00:00Z" and mine(g, other)[0]["read_at"] == said["read_at"]


# ---------------------------------------------------------------- who is missing, the reminder

def test_the_reminder_goes_only_to_whoever_did_not_read(g):
    dana, eli = phone(g, PHONE_A), phone(g, PHONE_B)
    doc = publish(g)
    confirm(g, dana, doc, 1)
    g.get(eli, f"/api/documents/{doc['document']['id']}")
    left = g.c.get(f"{DOCS}/{doc['document']['id']}/missing").json()
    assert {(p["name"], p["state"]) for p in left["people"]} == {(ELI, "opened"), ("נועם לוי", "no_app")} and left["total"] == 2
    assert "phone" not in json.dumps(left)
    p = g.c.post(f"{DOCS}/{doc['document']['id']}/remind/preview").json()
    assert (p["missing"], p["in_app"], p["reminders_left"]) == (2, 1, 3)
    after = act(g, doc, "remind", token=p["token"])
    assert after["document"]["reminders"] == 1 and after["reminders_left"] == 2
    assert len(g.get(eli, "/api/messages").json()["messages"]) == 1
    assert g.get(dana, "/api/messages").json()["messages"] == []
    assert mine(g, eli)[0]["reminded_at"] and mine(g, dana)[0]["reminded_at"] is None
    act(g, doc, "remind", 409, token=p["token"])  # the same press again: the document moved, nobody gets a second message
    assert len(g.get(eli, "/api/messages").json()["messages"]) == 1


def test_the_reminders_have_a_limit_that_a_new_request_resets(g):
    phone(g, PHONE_A)
    doc = publish(g)
    g.put_settings({"documents.reminders_max": 1})
    token = g.c.post(f"{DOCS}/{doc['document']['id']}/remind/preview").json()["token"]
    doc = act(g, doc, "remind", token=token)
    r = g.c.post(f"{DOCS}/{doc['document']['id']}/remind/preview")
    assert (r.status_code, r.json()["code"]) == (409, "tenants_remind_limit")
    doc = new_version(g, doc, again=True)
    assert g.c.post(f"{DOCS}/{doc['document']['id']}/remind/preview").status_code == 200


def test_names_follow_the_receipts_setting(g):
    doc = publish(g)
    h = g.bind("rina", "tenants_committee", "building", g.ids["building"])
    seen = g.c.get(f"{DOCS}/{doc['document']['id']}/missing", headers=h).json()
    assert seen["receipts"] == "counts" and seen["people"] == [] and seen["total"] == 3
    g.put_settings({"messages.receipts": "none"})
    d = one(g, doc)
    assert d["document"]["receipts"] == "none" and d["document"]["read"] is None and d["may_remind"] is False
    r = g.c.post(f"{DOCS}/{doc['document']['id']}/remind/preview")
    assert (r.status_code, r.json()["code"]) == (409, "tenants_receipts_off")
    g.put_settings({"messages.receipts": "counts_all"})
    small = publish(g, title="לדירה 9", audience={"rule": "all", "units": [g.ids["a9"]]})
    d = small["document"]
    assert (d["receipts"], d["opened"], d["read"], d["done"]) == ("small", None, None, None)
    r = g.c.post(f"{DOCS}/{d['id']}/remind/preview")
    assert (r.status_code, r.json()["code"]) == (409, "tenants_receipts_small")


# ---------------------------------------------------------------- the management's own limits

def test_a_worker_of_one_building_reaches_nothing_of_another(g):
    doc = publish(g)
    did = doc["document"]["id"]
    h = g.bind("moshe", "tenants_manager", "building", g.ids["building_b"])
    assert g.c.get(DOCS, headers=h).json()["documents"] == []
    assert [b["id"] for b in g.c.get(f"{DOCS}/compose", headers=h).json()["buildings"]] == [g.ids["building_b"]]
    rev = {"revision": doc["document"]["revision"]}
    calls = [("GET", f"{DOCS}/{did}", None), ("GET", f"{DOCS}/{did}/missing", None), ("GET", f"{DOCS}/{did}/versions/1/pages/1", None),
             ("GET", f"{DOCS}/{did}/versions/1/file", None), ("PATCH", f"{DOCS}/{did}", {**rev, "title": "x"}), ("POST", f"{DOCS}/{did}/hide", rev),
             ("POST", f"{DOCS}/{did}/show", rev), ("POST", f"{DOCS}/{did}/restore", rev), ("DELETE", f"{DOCS}/{did}?revision=1", None),
             ("POST", f"{DOCS}/{did}/remind/preview", None), ("POST", f"{DOCS}/{did}/remind", {**rev, "token": "x"}),
             ("POST", f"{DOCS}/preview", {"document_id": did, "notify": False}),
             ("POST", f"{DOCS}/{did}/versions", {**rev, "file_id": "x", "what_changed": "x", "ask_again": True, "notify": False, "token": "x"}),
             ("GET", f"{DOCS}?building_id={g.ids['building']}", None), ("GET", f"{DOCS}/compose?building_id={g.ids['building']}", None)]
    for method, path, body in calls:
        r = g.c.request(method, path, json=body, headers=h)
        assert (r.status_code, r.json()["code"]) == (404, "not_found"), (method, path, r.text)
    upload(g, headers=h, expect=404)
    v = g.bind("dov", "viewer", "building", g.ids["building"])
    assert g.c.get(f"{DOCS}/{did}", headers=v).status_code == 404


def test_the_committee_changes_only_what_the_committee_published(g):
    doc = publish(g)
    h = g.bind("rina", "tenants_committee", "building", g.ids["building"])
    assert g.c.get(f"{DOCS}/compose", headers=h).json()["may_publish"] is True
    seen = one(g, doc, headers=h)
    assert seen["document"]["may_change"] is False and seen["may_remind"] is False
    assert act(g, doc, "hide", 403, headers=h)["code"] == "tenants_document_not_yours"
    own = publish(g, title="פרוטוקול", kind="minutes", headers=h)
    assert own["document"]["author"] == "committee" and own["document"]["may_change"] is True
    act(g, own, "hide", headers=h)
    g.put_settings(buildings={g.ids["building"]: {"committee.messages": False}})
    assert g.c.get(f"{DOCS}/{own['document']['id']}", headers=h).status_code == 404


def test_the_original_leaves_only_as_a_closed_download(g):
    doc = publish(g)
    r = g.c.get(f"{DOCS}/{doc['document']['id']}/versions/1/file")
    assert r.status_code == 200 and r.content == pdf()
    assert r.headers["content-disposition"].startswith("attachment") and r.headers["x-content-type-options"] == "nosniff"
    assert "sandbox" in r.headers["content-security-policy"] and "no-store" in r.headers["cache-control"]
    page = g.c.get(f"{DOCS}/{doc['document']['id']}/versions/1/pages/1")
    assert page.headers["content-type"] == "image/jpeg" and page.headers["x-content-type-options"] == "nosniff"


# ---------------------------------------------------------------- hide, delete, bring back, switch off

def test_hiding_deleting_and_bringing_back(g):
    from smplwise.services.tenants import document_files as df

    dana = phone(g, PHONE_A)
    doc = publish(g)
    did = doc["document"]["id"]
    confirm(g, dana, doc, 1)
    doc = act(g, doc, "hide")
    assert doc["document"]["state"] == "hidden" and mine(g, dana) == []
    not_found(g, dana, did)
    doc = act(g, doc, "show")
    assert mine(g, dana)[0]["state"] == "read", "the confirmation stayed"
    r = g.c.delete(f"{DOCS}/{did}", params={"revision": doc["document"]["revision"]})
    assert r.status_code == 200 and r.json()["document"]["state"] == "deleted" and r.json()["document"]["purge_at"], r.text
    doc = r.json()
    not_found(g, dana, did)
    assert g.c.get(DOCS).json()["documents"] == []
    assert [d["id"] for d in g.c.get(DOCS, params={"state": "deleted"}).json()["documents"]] == [did]
    act(g, doc, "show", 409)
    doc = act(g, doc, "restore")
    assert doc["document"]["state"] == "hidden" and mine(g, dana) == []
    g.c.delete(f"{DOCS}/{did}", params={"revision": doc["document"]["revision"]})
    now = dt.datetime.now(dt.timezone.utc)
    with g.db.connection() as conn:
        df.clean(conn, g.settings.data_dir, now + dt.timedelta(days=29))
    assert g.rows("SELECT id FROM tenant_documents")
    with g.db.connection() as conn:
        df.clean(conn, g.settings.data_dir, now + dt.timedelta(days=31))
    for t in ("tenant_documents", "tenant_document_versions", "tenant_document_files", "tenant_document_reads"):
        assert g.rows(f"SELECT * FROM {t}") == [], t
    assert list((g.settings.data_dir / "tenants" / "documents").iterdir()) == []


def test_the_switch_of_the_building_closes_everything(g):
    dana = phone(g, PHONE_A)
    doc = publish(g)
    assert "documents" in g.get(dana, "/api/me").json()["features"]
    g.put_settings(buildings={g.ids["building"]: {"documents.enabled": False}})
    assert g.get(dana, "/api/documents").json() == {"enabled": False, "waiting": 0, "documents": []}
    not_found(g, dana, doc["document"]["id"])
    one(g, doc, expect=404)
    upload(g, expect=404)


# ---------------------------------------------------------------- backup, privacy

def test_a_backup_brings_the_documents_back_and_makes_their_pages_again(g):
    from smplwise.services import backup
    from smplwise.services.tenants import document_files as df

    dana = phone(g, PHONE_A)
    doc = publish(g, data=pdf(3))
    did = doc["document"]["id"]
    confirm(g, dana, doc, 1)
    r = g.c.post(f"{API}/backups", json={})
    assert r.status_code in (200, 201), r.text
    path = next((g.settings.data_dir / "backups").glob("*.zip"))
    shutil.rmtree(g.settings.data_dir / "tenants" / "documents")
    with g.db.connection() as conn:
        backup.restore(g.settings, conn, path, mode="replace")
    assert one(g, doc)["document"]["read"] == 1
    assert g.rows("SELECT state FROM tenant_document_files") == [{"state": "waiting"}]
    again = phone(g, PHONE_A)
    r = g.get(again, f"/api/documents/{did}/versions/1/pages/3")
    assert (r.status_code, r.json()["code"]) == (409, "document_preparing")
    assert g.c.get(f"{DOCS}/{did}/versions/1/file").status_code == 409, "not before it was checked again"
    assert df.prepare_waiting(g.db, g.settings.data_dir) == 1
    assert g.get(again, f"/api/documents/{did}/versions/1/pages/3").status_code == 200
    assert g.c.get(f"{DOCS}/{did}/versions/1/file").content == pdf(3)


def test_a_file_that_came_back_with_active_content_is_never_shown(g):
    from smplwise.services.tenants import document_files as df

    doc = publish(g)
    row = g.rows("SELECT id, path FROM tenant_document_files")[0]
    (g.settings.data_dir / row["path"]).write_bytes(pdf(1, extra="/OpenAction << /S /JavaScript /JS (x) >>"))
    with g.db.connection() as conn:
        conn.execute("UPDATE tenant_document_files SET state = 'waiting'")
    df.prepare_waiting(g.db, g.settings.data_dir)
    assert g.rows("SELECT state FROM tenant_document_files") == [{"state": "failed"}]
    assert g.c.get(f"{DOCS}/{doc['document']['id']}/versions/1/file").json()["code"] == "document_unreadable"


def test_an_erased_resident_leaves_no_confirmation_and_the_copy_has_them(g):
    from smplwise.services.tenants import activity, privacy
    from smplwise.services.tenants import gate_privacy_data as pd

    dana = phone(g, PHONE_A)
    doc = publish(g)
    confirm(g, dana, doc, 1)
    card = g.cards[DANA]["id"]
    with g.db.connection() as conn:
        part = pd.build_copy(conn, [{"id": card}])["sections"]["documents"]
        assert len(part) == 1 and part[0]["document"] == {"title": "תקנון הבית", "kind": "rules"} and part[0]["read_at"] and part[0]["version"] == 1
        assert pd.build_copy(conn, [{"id": card}], withheld={"messages"})["sections"]["documents"] == []
        privacy.erase_card(conn, g.settings.data_dir, card, activity.SYSTEM)
    assert g.rows("SELECT * FROM tenant_document_reads") == []
    assert len(g.rows("SELECT * FROM tenant_documents")) == 1


# ---------------------------------------------------------------- the security review of 24.12.2026

def test_changing_the_audience_does_not_tell_who_read_to_whoever_sees_counts_only(g):
    """Taking one apartment out of the audience and looking at the count again would tell whether that apartment read."""
    dana = phone(g, PHONE_A)
    g.put_settings({"messages.receipts": "counts_all"})
    g.card("a9", "גיל כץ", None)
    doc = publish(g, audience={"rule": "all", "units": [g.ids["a5"], g.ids["a9"]]})
    confirm(g, dana, doc, 1)
    assert (one(g, doc)["document"]["receipts"], one(g, doc)["document"]["read"]) == ("counts", 1)
    r = g.c.patch(f"{DOCS}/{doc['document']['id']}", json={"revision": doc["document"]["revision"], "audience": {"rule": "all"}})
    d = r.json()["document"]
    assert (d["people"] >= 3, d["receipts"], d["opened"], d["read"], d["done"], r.json()["may_remind"]) == (True, "small", None, None, None, False)
    assert g.c.get(f"{DOCS}/{d['id']}/missing").json()["total"] is None
    p = g.c.post(f"{DOCS}/{d['id']}/remind/preview")
    assert (p.status_code, p.json()["code"]) == (409, "tenants_receipts_small")
    assert new_version(g, r.json(), again=False)["document"]["receipts"] == "small"
    again = new_version(g, one(g, doc), again=True)["document"]
    assert (again["receipts"], again["read"]) == ("counts", 0), "everybody is asked again: nothing of before is counted"
    g.put_settings({"messages.receipts": "names_management"})
    assert one(g, doc)["document"]["receipts"] == "names"


def test_the_page_pictures_count_in_the_room_and_a_full_disk_stops_an_upload(g, monkeypatch):
    from smplwise.services.tenants import document_files as df

    f = upload(g, pdf(2))
    folder = g.settings.data_dir / "tenants" / "documents" / f["id"]
    drawn = sum(p.stat().st_size for p in folder.glob("p-*.jpg"))
    assert g.rows("SELECT pages_bytes FROM tenant_document_files")[0]["pages_bytes"] == drawn > 0
    monkeypatch.setattr(df, "STORAGE_MAX", f["bytes"] + drawn)
    assert upload(g, expect=409)["code"] == "document_storage_full"
    monkeypatch.undo()


def test_a_disk_without_room_and_pages_that_are_too_heavy_are_refused(g, monkeypatch):
    from smplwise.services.tenants import document_files as df

    with monkeypatch.context() as m:
        m.setattr(df, "PAGES_BYTES_MAX", 1000)
        assert upload(g, expect=422)["code"] == "pages_too_large"
    with monkeypatch.context() as m:
        m.setattr(df, "free_bytes", lambda _folder: df.FREE_MIN - 1)
        assert upload(g, expect=409)["code"] == "document_storage_full"
    root = g.settings.data_dir / "tenants" / "documents"
    assert g.rows("SELECT id FROM tenant_document_files") == [] and (not root.exists() or list(root.iterdir()) == [])


def _wait_all(g):
    with g.db.connection() as conn:
        conn.execute("UPDATE tenant_document_files SET state = 'waiting'")


def test_a_passing_failure_after_a_restore_is_tried_again_and_a_lasting_one_says_so(g, monkeypatch):
    from smplwise.services.docread import pdftext
    from smplwise.services.tenants import document_files as df

    dana = phone(g, PHONE_A)
    doc = publish(g)
    did = doc["document"]["id"]
    _wait_all(g)
    with monkeypatch.context() as m:
        m.setattr(pdftext, "run_limited", lambda *a, **k: pdftext.ChildResult("timeout"))
        assert df.prepare_waiting(g.db, g.settings.data_dir) == 0
    assert g.rows("SELECT state FROM tenant_document_files") == [{"state": "waiting"}]
    assert df.prepare_waiting(g.db, g.settings.data_dir) == 1
    _wait_all(g)
    with monkeypatch.context() as m:
        m.setattr(pdftext, "run_limited", lambda *a, **k: pdftext.ChildResult("timeout"))
        for _ in range(df.TRIES_MAX):
            df.prepare_waiting(g.db, g.settings.data_dir)
    assert g.rows("SELECT state FROM tenant_document_files") == [{"state": "failed"}]
    for r in (g.c.get(f"{DOCS}/{did}/versions/1/file"), g.c.get(f"{DOCS}/{did}/versions/1/pages/1"), g.get(dana, f"/api/documents/{did}/versions/1/pages/1")):
        assert (r.status_code, r.json()["code"]) == (409, "document_unreadable")


def test_one_file_that_breaks_the_preparation_does_not_hold_the_others(g, monkeypatch):
    from smplwise.services.tenants import document_files as df

    first, second = publish(g, title="א"), publish(g, title="ב")
    _wait_all(g)
    real, bad = df._make, g.rows("SELECT file_id FROM tenant_document_versions WHERE document_id = ?", first["document"]["id"])[0]["file_id"]

    def make(folder, *a, **k):
        if folder.name == bad:
            raise ValueError("unexpected")
        return real(folder, *a, **k)

    monkeypatch.setattr(df, "_make", make)
    assert df.prepare_waiting(g.db, g.settings.data_dir) == 1
    assert one(g, second)["versions"][0]["state"] == "ready" and one(g, first)["versions"][0]["state"] == "waiting"


def test_what_a_former_resident_read_goes_with_the_purge(g):
    from smplwise.services.tenants import activity, privacy

    dana, eli = phone(g, PHONE_A), phone(g, PHONE_B)
    doc = publish(g)
    confirm(g, dana, doc, 1)
    confirm(g, eli, doc, 1)
    with g.db.connection() as conn:
        privacy.remove_card_anyway(conn, g.cards[DANA]["id"], activity.SYSTEM)
        assert len(conn.execute("SELECT 1 FROM tenant_document_reads").fetchall()) == 2
        assert privacy.purge_card(conn, g.cards[DANA]["id"], why="left") == 1
    assert g.rows("SELECT card_id FROM tenant_document_reads") == [{"card_id": g.cards[ELI]["id"]}]


def test_an_extra_unit_of_later_does_not_hide_the_document_of_an_extra_unit_of_today(g):
    dana = phone(g, PHONE_A)
    floor = g.rows("SELECT floor_id FROM tenant_units WHERE id = ?", g.ids["a5"])[0]["floor_id"]
    with g.db.connection() as conn:
        for n, (uid, first) in enumerate((("u-later-000000001", "2099-01-01"), ("u-today-000000001", None))):
            conn.execute("INSERT INTO tenant_units(id, floor_id, label, kind, sort_order, created_at, updated_at) VALUES (?, ?, ?, 'apartment', ?, "
                         "'2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z')", (uid, floor, f"9{n}", 90 + n))
            conn.execute("INSERT INTO tenant_card_units(id, card_id, unit_id, lives_from, created_at) VALUES (?, ?, ?, ?, '2026-01-01T00:00:00Z')",
                         (f"l-{uid}", g.cards[DANA]["id"], uid, first))
    publish(g, audience={"rule": "all", "units": ["u-later-000000001", "u-today-000000001"]})
    assert len(mine(g, dana)) == 1
    publish(g, title="רק לדירה שעוד לא", audience={"rule": "all", "units": ["u-later-000000001"]})
    assert len(mine(g, dana)) == 1


def test_a_long_list_of_others_documents_does_not_push_out_the_residents_own(g, monkeypatch):
    from smplwise.services.tenants import gate_document_store as store

    dana = phone(g, PHONE_A)
    publish(g, title="לדירה 5", audience={"rule": "all", "units": [g.ids["a5"]]})
    publish(g, title="לדירה 9", audience={"rule": "all", "units": [g.ids["a9"]]})
    publish(g, title="עוד לדירה 9", audience={"rule": "all", "units": [g.ids["a9"]]})
    monkeypatch.setattr(store, "LIST_MAX", 1)
    assert [d["title"] for d in mine(g, dana)] == ["לדירה 5"]


# ---------------------------------------------------------------- what the committee sees, and deleting one version

def test_the_committee_sees_only_what_is_for_the_whole_building_or_for_the_committee(g):
    h = g.bind("rina", "tenants_committee", "building", g.ids["building"])
    house = publish(g, title="לכולם")
    team = publish(g, title="לוועד", audience={"rule": "committee"})
    flat = publish(g, title="לדירה אחת", audience={"rule": "all", "units": [g.ids["a9"]]})
    owners = publish(g, title="לבעלים", audience={"rule": "owners"})
    hidden = act(g, publish(g, title="מוסתר"), "hide")
    own = publish(g, title="של הוועד", audience={"rule": "all", "units": [g.ids["a5"]]}, headers=h)
    r = g.c.get(DOCS, headers=h).json()
    assert {d["title"] for d in r["documents"]} == {"לכולם", "לוועד", "של הוועד"} and r["total"] == 3 and r["kinds"]["rules"] == 3
    for doc in (house, team, own):
        one(g, doc, headers=h)
    for doc in (flat, owners, hidden):
        did = doc["document"]["id"]
        for path in ("", "/missing", "/versions/1/pages/1", "/versions/1/file"):
            r = g.c.get(f"{DOCS}/{did}{path}", headers=h)
            assert (r.status_code, r.json()["code"]) == (404, "not_found"), path
        act(g, doc, "hide", 404, headers=h)
    house = new_version(g, house, again=False)
    seen = one(g, house, headers=h)
    assert [v["n"] for v in seen["versions"]] == [2]
    assert g.c.get(f"{DOCS}/{house['document']['id']}/versions/1/file", headers=h).status_code == 404
    assert g.c.get(f"{DOCS}/{house['document']['id']}/versions/2/file", headers=h).status_code == 200
    own = new_version(g, own, again=False, headers=h)
    assert [v["n"] for v in one(g, own, headers=h)["versions"]] == [2, 1], "their own earlier versions are theirs"
    g.c.delete(f"{DOCS}/{house['document']['id']}", params={"revision": house["document"]["revision"]})
    assert g.c.get(DOCS, params={"state": "deleted"}, headers=h).json()["documents"] == []
    assert len(g.c.get(DOCS).json()["documents"]) == 5, "the management sees everything"


def test_the_management_deletes_one_earlier_version_and_may_bring_it_back(g):
    from smplwise.services.tenants import document_files as df

    dana = phone(g, PHONE_A)
    doc = publish(g)
    did = doc["document"]["id"]
    confirm(g, dana, doc, 1)
    doc = new_version(g, doc, again=False)
    url = f"{DOCS}/{did}/versions"

    def ask(n, confirm=None, headers=None):
        q = {"revision": doc["document"]["revision"], **({"confirm": confirm} if confirm is not None else {})}
        return g.c.delete(f"{url}/{n}", params=q, headers=headers or {})

    assert ask(1).status_code == 422 and ask(1, confirm=2).status_code == 422, "the number is said twice"
    r = ask(2, confirm=2)
    assert (r.status_code, r.json()["code"]) == (409, "tenants_document_current_version"), "what the residents see now is replaced, not deleted"
    assert ask(7, confirm=7).status_code == 404
    h = g.bind("rina", "tenants_committee", "building", g.ids["building"])
    assert ask(1, confirm=1, headers=h).status_code in (403, 404)
    r = ask(1, confirm=1)
    assert r.status_code == 200, r.text
    doc = r.json()
    v = doc["versions"][1]
    assert v["n"] == 1 and v["deleted_at"] and v["purge_at"] and doc["versions"][0]["deleted_at"] is None
    assert g.c.get(f"{url}/1/file").status_code == 404 and g.c.get(f"{url}/1/pages/1").status_code == 404
    assert mine(g, dana)[0]["state"] == "read", "the confirmation is of the document, not of the file"
    rev = {"revision": doc["document"]["revision"]}
    assert g.c.post(f"{url}/2/restore", json=rev).status_code == 404
    r = g.c.post(f"{url}/1/restore", json=rev)
    assert r.status_code == 200 and r.json()["versions"][1]["deleted_at"] is None, r.text
    assert g.c.get(f"{url}/1/file").status_code == 200
    doc = r.json()
    ask(1, confirm=1)
    now = dt.datetime.now(dt.timezone.utc)
    with g.db.connection() as conn:
        df.clean(conn, g.settings.data_dir, now + dt.timedelta(days=29))
    assert len(g.rows("SELECT id FROM tenant_document_files")) == 2
    with g.db.connection() as conn:
        df.clean(conn, g.settings.data_dir, now + dt.timedelta(days=31))
    assert len(g.rows("SELECT id FROM tenant_document_files")) == 1
    assert len(list((g.settings.data_dir / "tenants" / "documents").iterdir())) == 1
    assert [v["n"] for v in one(g, doc)["versions"]] == [2] and mine(g, dana)[0]["state"] == "read"
    words = [r["action"] for r in g.rows("SELECT action FROM audit_log WHERE action LIKE 'tenants.document.version%'")]
    assert words.count("tenants.document.version_deleted") == 2 and "tenants.document.version_restored" in words and "tenants.document.version_purged" in words
    assert new_version(g, one(g, doc), again=False)["document"]["version"] == 3, "a number is never given twice"


def test_a_choice_of_pages_never_frees_the_committee_of_its_rule(g):
    """PAGE-ACCESS-2770 withdraws a permission when every page that owns it is closed. `tenants.committee` binds its holder: without it, whoever has
    this page alone would read what is meant for certain residents. So the page owns it (page_catalogue.json)."""
    from test_page_access_2770 import _choose

    h = g.bind("rina", "tenants_committee", "building", g.ids["building"])
    publish(g, title="לכולם")
    flat = publish(g, title="לדירה אחת", audience={"rule": "all", "units": [g.ids["a9"]]})
    _choose(g.settings, "user", "dev-rina", mode="only", open=["#/tenants/documents"])
    assert g.c.get("/api/v1/tenants/messages", headers=h).status_code == 403, "the choice is in force"
    r = g.c.get(DOCS, headers=h)
    assert r.status_code == 200 and [d["title"] for d in r.json()["documents"]] == ["לכולם"]
    assert g.c.get(f"{DOCS}/{flat['document']['id']}", headers=h).status_code == 404


def test_the_committee_deletes_no_version_not_even_its_own(g):
    h = g.bind("rina", "tenants_committee", "building", g.ids["building"])
    own = new_version(g, publish(g, headers=h), again=False, headers=h)
    r = g.c.delete(f"{DOCS}/{own['document']['id']}/versions/1", params={"revision": own["document"]["revision"], "confirm": 1}, headers=h)
    assert (r.status_code, r.json()["code"]) == (403, "tenants_document_not_yours")


def test_the_system_administrator_decides_whether_one_version_may_be_deleted(g):
    doc = publish(g)
    doc = new_version(g, doc, again=False)
    did = doc["document"]["id"]

    def may(headers=None):
        return g.c.get(f"{DOCS}/compose", params={"building_id": g.ids["building"]}, headers=headers or {}).json()["may_delete_version"]

    assert may() is True, "one version may be deleted, by default"
    h = g.bind("moshe", "tenants_manager", "building", g.ids["building"])
    m = g.bind("tova", "tenants_manager")
    c = g.bind("rina", "tenants_committee", "building", g.ids["building"])
    assert may(h) is True and may(c) is False, "never the committee"
    for who in (h, m):  # the management of the residents does not change it
        s = g.c.get(f"{API}/tenants/settings", headers=who)
        if s.status_code == 200:
            r = g.c.put(f"{API}/tenants/settings", json={"revision": s.json()["revision"], "values": {"documents.delete_scope": "document"}}, headers=who)
            assert r.status_code == 403, r.text

    def drop(n, headers=None):
        q = {"revision": one(g, doc)["document"]["revision"], "confirm": n}
        return g.c.delete(f"{DOCS}/{did}/versions/{n}", params=q, headers=headers or {})

    assert drop(1).status_code == 200
    g.put_settings({"documents.delete_scope": "document"})
    rows = g.rows("SELECT details_json FROM audit_log WHERE action = 'tenants.settings' ORDER BY rowid DESC LIMIT 1")
    assert "documents.delete_scope" in rows[0]["details_json"] and '"document"' in rows[0]["details_json"], "the log keeps the new value"
    assert may() is False and may(h) is False
    now = {"revision": one(g, doc)["document"]["revision"]}
    r = g.c.post(f"{DOCS}/{did}/versions/1/restore", json=now)
    assert r.status_code == 200 and r.json()["versions"][1]["deleted_at"] is None, "what was deleted before may still be brought back"
    for headers in (None, h):
        r = drop(1, headers)
        assert (r.status_code, r.json()["code"]) == (409, "tenants_document_version_kept")
    assert one(g, doc)["versions"][1]["deleted_at"] is None
    r = g.c.delete(f"{DOCS}/{did}", params={"revision": one(g, doc)["document"]["revision"]})
    assert r.status_code == 200, "the whole document may always be deleted"
    g.put_settings({"documents.delete_scope": "version"})
    act(g, r.json(), "restore")
    assert drop(1).status_code == 200


# ---------------------------------------------------------------- a confirmation belongs to a person, a message to whoever may see (review of 25.12)

def _day(g, days: int) -> str:
    """By the clock of the gate, which in this world is not the computer's."""
    from smplwise.services.tenants import gate_devices

    with g.db.connection(mode="read") as conn:
        return (dt.date.fromisoformat(gate_devices.today(conn)) + dt.timedelta(days=days)).isoformat()


def _ago(days: int) -> str:
    return (dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=days)).strftime("%Y-%m-%dT%H:%M:%SZ")


def _run(g, hour: int = 11) -> int:
    from smplwise.services.tenants import document_arrivals

    return document_arrivals.tell(g.db, hour=hour)


def _titles(g, p) -> list[str]:
    return [m["title"] for m in g.get(p, "/api/messages").json()["messages"]]


def test_the_previous_holders_confirmation_never_becomes_the_new_ones_and_stays_in_the_history(g):
    dana = phone(g, PHONE_A)
    doc = publish(g)
    confirm(g, dana, doc, 1)
    card = g.card_now(DANA)
    r = g.c.patch(f"{API}/tenants/cards/{card['id']}", json={"revision": card["revision"], "phone": "050-000-0177"})
    assert r.status_code == 200, r.text
    with g.db.connection() as conn:  # long after the watch week
        conn.execute("UPDATE tenant_document_reads SET opened_at = ?, read_at = ?", (_ago(40), _ago(40)))
        conn.execute("UPDATE tenant_cards SET phone_changed_at = ? WHERE id = ?", (_ago(30), card["id"]))
    assert one(g, doc)["document"]["read"] == 0 and one(g, doc)["document"]["opened"] == 0
    assert DANA in {p["name"] for p in g.c.get(f"{DOCS}/{doc['document']['id']}/missing").json()["people"]}
    other = phone(g, "050-000-0177")
    assert (mine(g, other)[0]["state"], mine(g, other)[0]["waiting"], mine(g, other)[0]["read_at"]) == ("new", True, None)
    said = confirm(g, other, doc, 1)
    assert said["read_at"] > _ago(1) and one(g, doc)["document"]["read"] == 1
    kept = g.rows("SELECT read_at FROM tenant_document_reads ORDER BY read_at")
    assert len(kept) == 2 and kept[0]["read_at"] < _ago(39) and kept[1]["read_at"] == said["read_at"], "the earlier record stays"
    with g.db.connection() as conn:
        conn.execute("DELETE FROM tenant_document_reads WHERE read_at > ?", (_ago(1),))
        conn.execute("UPDATE tenant_cards SET same_person_at = ? WHERE id = ?", (_ago(29), card["id"]))
    assert one(g, doc)["document"]["read"] == 1 and mine(g, other)[0]["state"] == "read", "the management said it is the same person"


def test_a_second_card_of_whoever_confirmed_is_not_missing(g):
    dana = phone(g, PHONE_A)
    doc = publish(g)
    confirm(g, dana, doc, 1)
    before = one(g, doc)["document"]
    g.card("a9", "דנה לוי, משרד", PHONE_A)
    after = one(g, doc)["document"]
    assert (after["people"], after["opened"], after["read"]) == (before["people"] + 1, before["opened"] + 1, before["read"] + 1)
    left = g.c.get(f"{DOCS}/{doc['document']['id']}/missing").json()["people"]
    assert not [p for p in left if p["name"].startswith(DANA)]
    assert mine(g, dana)[0]["state"] == "read"


def test_only_whoever_may_see_it_now_is_counted_and_told_and_the_others_when_their_day_comes(g):
    dana, eli = phone(g, PHONE_A), phone(g, PHONE_B)
    bina = phone(g, PHONE_C, building="building_b")
    with g.db.connection() as conn:  # Eli's own first day, and an extra unit of Bina here, are ahead
        conn.execute("UPDATE tenant_cards SET lives_from = ? WHERE id = ?", (_day(g, 20), g.cards[ELI]["id"]))
        conn.execute("INSERT INTO tenant_card_units(id, card_id, unit_id, lives_from, created_at) VALUES ('l-bina-0000000001', ?, ?, ?, '2026-01-01T00:00:00Z')",
                     (g.cards[BINA]["id"], g.ids["a9"], _day(g, 20)))
    doc = publish(g, notify=True)
    did = doc["document"]["id"]
    assert doc["document"]["people"] == 2  # Dana and Noam
    assert {p["name"] for p in g.c.get(f"{DOCS}/{did}/missing").json()["people"]} == {DANA, "נועם לוי"}
    assert g.c.post(f"{DOCS}/{did}/remind/preview").json()["missing"] == 2
    assert _titles(g, dana) == ["מסמך חדש: תקנון הבית"] and _titles(g, bina) == []
    assert _run(g) == 0
    g.card("a9", "דייר שנוסף אחר כך", None)
    with g.db.connection() as conn:  # the day came
        conn.execute("UPDATE tenant_cards SET lives_from = ? WHERE id = ? OR name = 'דייר שנוסף אחר כך'", (_day(g, 0), g.cards[ELI]["id"]))
        conn.execute("UPDATE tenant_cards SET created_at = '2099-01-01T00:00:00Z' WHERE name = 'דייר שנוסף אחר כך'")
        conn.execute("UPDATE tenant_card_units SET lives_from = ?", (_day(g, 0),))
    assert one(g, doc)["document"]["people"] == 5
    assert _run(g, hour=3) == 0, "nobody is woken at night"
    act(g, one(g, doc), "hide")
    assert _run(g) == 0, "nobody is told of a hidden document"
    act(g, one(g, doc), "show")
    assert _run(g) == 2 and _run(g) == 0, "each of them once"
    assert _titles(g, eli) == _titles(g, bina) == ["מסמך חדש: תקנון הבית"] and len(_titles(g, dana)) == 1
    names = {r["name"] for r in g.rows("SELECT c.name FROM tenant_message_recipients r JOIN tenant_cards c ON c.id = r.card_id")}
    assert names == {DANA, ELI, BINA, "נועם לוי"}, "whoever was added after the publication finds the document in the app"


def test_whoever_opened_the_document_alone_on_the_first_day_is_not_told_again(g):
    phone(g, PHONE_A)
    with g.db.connection() as conn:
        conn.execute("UPDATE tenant_cards SET lives_from = ? WHERE id = ?", (_day(g, 20), g.cards[ELI]["id"]))
    silent = publish(g, title="בלי הודעה")
    doc = publish(g, notify=True)
    with g.db.connection() as conn:
        conn.execute("UPDATE tenant_cards SET lives_from = ? WHERE id = ?", (_day(g, 0), g.cards[ELI]["id"]))
    eli = phone(g, PHONE_B)
    confirm(g, eli, doc, 1)
    assert _run(g) == 0 and _titles(g, eli) == [] and silent["document"]["title"] in {d["title"] for d in mine(g, eli)}


def test_the_committee_does_not_learn_a_title_from_the_messages(g):
    h = g.bind("rina", "tenants_committee", "building", g.ids["building"])
    house = publish(g, title="לכולם", notify=True)
    secret = publish(g, title="פרוטוקול לבעלים", audience={"rule": "owners"}, notify=True)
    with g.db.connection() as conn:  # an audience of three, so a reminder is possible
        conn.execute("UPDATE tenant_cards SET role = 'owner'")
    p = g.c.post(f"{DOCS}/{secret['document']['id']}/remind/preview").json()
    act(g, one(g, secret), "remind", token=p["token"])
    everything = g.c.get(f"{API}/tenants/messages").json()
    assert everything["total"] == 3
    seen = g.c.get(f"{API}/tenants/messages", headers=h).json()
    assert [m["title"] for m in seen["messages"]] == ["מסמך חדש: לכולם"] and seen["total"] == 1
    for m in everything["messages"]:
        r = g.c.get(f"{API}/tenants/messages/{m['id']}", headers=h)
        assert r.status_code == (200 if "לכולם" in m["title"] else 404), m["title"]
    raw = "".join(g.c.get(f"{API}/tenants/{path}", headers=h).text for path in (f"cards/{g.cards[DANA]['id']}", f"cards/{g.cards[DANA]['id']}/file",
                                                                                "messages", f"messages?building_id={g.ids['building']}"))
    assert "פרוטוקול" not in raw
    act(g, one(g, house), "hide")
    assert g.c.get(f"{API}/tenants/messages", headers=h).json()["total"] == 0
    own = publish(g, title="של הוועד", audience={"rule": "owners"}, notify=True, headers=h)
    assert own["document"]["author"] == "committee"
    assert [m["title"] for m in g.c.get(f"{API}/tenants/messages", headers=h).json()["messages"]] == ["מסמך חדש: של הוועד"]


def test_a_document_that_cannot_be_shown_waits_for_nobody(g):
    dana = phone(g, PHONE_A)
    doc = publish(g)
    with g.db.connection() as conn:
        conn.execute("UPDATE tenant_document_files SET state = 'failed'")
    assert mine(g, dana)[0]["waiting"] is False and g.get(dana, "/api/documents").json()["waiting"] == 0
    assert one(g, doc)["may_remind"] is False
    r = g.c.post(f"{DOCS}/{doc['document']['id']}/remind/preview")
    assert (r.status_code, r.json()["code"]) == (409, "document_unreadable")


# ---------------------------------------------------------------- one count for each version, places that went, heavy pages, a cancelled upload (25.12, second round)

def _remind(g, doc):
    return g.c.post(f"{DOCS}/{doc['document']['id']}/remind/preview")


def test_openings_are_counted_for_each_version_and_a_confirmation_stays(g):
    dana, eli = phone(g, PHONE_A), phone(g, PHONE_B)
    doc = publish(g)
    did = doc["document"]["id"]
    confirm(g, dana, doc, 1)
    g.get(eli, f"/api/documents/{did}")
    d = one(g, doc)["document"]
    assert (d["opened"], d["read"], d["counted"], d["counted_from"]) == (2, 1, "read", 1)
    assert mine(g, dana)[0]["unseen"] is False
    doc = new_version(g, doc, again=False)
    d = doc["document"]
    assert (d["opened"], d["read"], d["done"], d["counted_from"], d["version"]) == (0, 1, 1, 1, 2), "each number is of its own version"
    row = mine(g, dana)[0]
    assert (row["unseen"], row["state"], row["waiting"]) == (True, "read", False) and row["read_at"], "new to her, and nothing to confirm again"
    assert (mine(g, eli)[0]["unseen"], mine(g, eli)[0]["state"], mine(g, eli)[0]["waiting"]) == (True, "new", True)
    assert {(p["name"], p["state"]) for p in g.c.get(f"{DOCS}/{did}/missing").json()["people"]} == {(ELI, "not_opened"), ("נועם לוי", "no_app")}
    assert _titles(g, dana) == [] and _titles(g, eli) == [], "no message that was not asked for"
    assert g.get(dana, f"/api/documents/{did}").json()["document"]["unseen"] is False
    assert (mine(g, dana)[0]["unseen"], mine(g, dana)[0]["state"]) == (False, "read")
    d = one(g, doc)["document"]
    assert (d["opened"], d["read"]) == (1, 1)
    d = new_version(g, one(g, doc), again=True)["document"]
    assert (d["opened"], d["read"], d["counted_from"]) == (0, 0, 3)
    assert (mine(g, dana)[0]["unseen"], mine(g, dana)[0]["state"], mine(g, dana)[0]["waiting"]) == (True, "new", True)


def test_a_document_that_asks_nothing_starts_its_count_again_with_every_version(g):
    dana = phone(g, PHONE_A)
    doc = publish(g, ask=False, kind="guide")
    did = doc["document"]["id"]
    g.get(dana, f"/api/documents/{did}")
    doc = act(g, doc, "remind", token=_remind(g, doc).json()["token"])
    assert (doc["document"]["done"], doc["document"]["reminders"], doc["document"]["counted_from"]) == (1, 1, 1)
    doc = new_version(g, doc, again=False)
    d = doc["document"]
    assert (d["counted"], d["done"], d["opened"], d["counted_from"], d["reminders"], d["reminded_at"], doc["may_remind"]) == ("opened", 0, 0, 2, 0, None, True)
    assert (mine(g, dana)[0]["state"], mine(g, dana)[0]["unseen"], mine(g, dana)[0]["waiting"]) == ("new", True, False)
    assert DANA in {p["name"] for p in g.c.get(f"{DOCS}/{did}/missing").json()["people"]}
    assert _titles(g, dana) == []


def test_no_reminder_while_the_pages_are_being_prepared(g):
    phone(g, PHONE_A)
    doc = publish(g)
    _wait_all(g)
    assert one(g, doc)["may_remind"] is False
    assert (_remind(g, doc).status_code, _remind(g, doc).json()["code"]) == (409, "document_preparing")
    assert one(g, doc)["document"]["reminders"] == 0


def test_a_place_that_was_deleted_blocks_no_edit_and_never_widens_the_audience(g):
    from smplwise.services.tenants import store
    from smplwise.services.tenants.activity import SYSTEM

    with g.db.connection() as conn:
        g.ids["a7"] = store.create_unit(conn, floor_id=g.ids["floor2"], label="7", actor=SYSTEM)["id"]
    g.card("a7", "רות אלון", "050-000-0104")
    dana, ruth = phone(g, PHONE_A), phone(g, "050-000-0104")
    g.card("a9", "גיל כץ", None)
    doc = publish(g, audience={"rule": "all", "units": [g.ids["a5"], g.ids["a9"]]})
    assert [d["id"] for d in mine(g, dana)] == [doc["document"]["id"]] and mine(g, ruth) == []
    url, stored = f"{DOCS}/{doc['document']['id']}", doc["document"]["audience"]
    assert doc["document"]["audience_gone"] == 0

    def patch(expect: int = 200, **body):
        r = g.c.patch(url, json={"revision": one(g, doc)["document"]["revision"], **body})
        assert r.status_code == expect, r.text
        return r.json()["document"] if expect == 200 else r.json()

    def gone(unit: str) -> None:
        with g.db.connection() as conn:
            conn.execute("UPDATE tenant_units SET deleted_at = '2026-12-01T00:00:00Z' WHERE id = ?", (g.ids[unit],))

    gone("a9")
    d = patch(title="שם מתוקן", audience=stored)
    assert (d["title"], d["audience"], d["audience_gone"]) == ("שם מתוקן", stored, 1)
    seen = {p["name"] for p in g.c.get(f"{url}/missing").json()["people"]}
    assert seen == {DANA, "נועם לוי"}
    assert patch(422, audience={"rule": "all", "units": [g.ids["a5"], "no-such-unit-000001"]})["code"] == "tenants_audience_gone"
    assert patch(422, audience={"rule": "all", "units": [g.ids["a5"]], "floors": [g.ids["floor_b1"]]})["code"] == "tenants_audience_gone"
    d = patch(audience={**stored, "rule": "owners"})
    assert d["audience"]["units"] == stored["units"] and d["people"] == 1, "an edit beside the place that went"
    patch(audience=stored)
    gone("a5")
    assert patch(title="עוד תיקון", audience=stored)["people"] == 0 and mine(g, ruth) == [], "nobody, never everybody"
    assert g.get(dana, "/api/documents").status_code == 401, "her home is gone, and her session with it"
    assert patch(409, audience={"rule": "all"})["code"] == "tenants_audience_widens"
    assert patch(409, audience={"rule": "all", "floors": [], "units": []})["code"] == "tenants_audience_widens"
    assert one(g, doc)["document"]["people"] == 0
    d = patch(audience={"rule": "all"}, whole_building=True)
    assert (d["people"], d["audience_gone"]) == (1, 0) and [x["id"] for x in mine(g, ruth)] == [doc["document"]["id"]]


def _noise(size: tuple[int, int]) -> bytes:
    b = io.BytesIO()
    Image.frombytes("RGB", size, os.urandom(size[0] * size[1] * 3)).save(b, "PNG")
    return b.getvalue()


def test_a_heavy_page_is_light_enough_for_a_slow_phone_and_is_made_once(g, monkeypatch):
    from smplwise.services.tenants import document_files as df

    dana = phone(g, PHONE_A)
    doc = publish(g, data=_noise((1600, 1100)))  # nothing is heavier than noise
    url = f"/api/documents/{doc['document']['id']}/versions/1/pages/1"

    def never(*_a, **_k):
        raise AssertionError("a request for a page makes nothing")

    monkeypatch.setattr(df, "_make", never)
    monkeypatch.setattr(df, "_run", never)
    first, again = g.get(dana, url), g.get(dana, url)
    assert first.status_code == again.status_code == 200 and first.content == again.content
    assert len(first.content) <= df.PAGE_LIGHT <= 450_000
    with Image.open(io.BytesIO(first.content)) as im:
        assert max(im.size) >= 1200, "still large enough to read"


def test_a_light_page_keeps_its_full_size(g):
    from smplwise.services.tenants import document_files as df

    f = upload(g, pdf(1))
    with Image.open(g.settings.data_dir / "tenants" / "documents" / f["id"] / "p-001.jpg") as im:
        assert max(im.size) == df.PAGE_PX


def test_a_preparation_that_was_cut_goes_on_from_where_it_stopped(g, monkeypatch):
    from smplwise.services.docread import pdftext
    from smplwise.services.tenants import document_files as df

    publish(g, data=pdf(5))
    _wait_all(g)
    asked, real = [], pdftext.run_limited

    def two_pages_a_round(argv, *, cwd=None, **k):
        if "pdfinfo" in os.path.basename(argv[0]):
            return real(argv, cwd=cwd, **k)
        start = int(argv[argv.index("-f") + 1])
        asked.append(start)
        for n in range(start, min(start + 3, 6)):  # the last of them is cut in the middle
            (cwd / f"raw-{n}.jpg").write_bytes(picture("JPEG") if n < start + 2 or n == 5 else b"\xff\xd8half")
        return pdftext.ChildResult("ok", 0) if start + 2 >= 5 else pdftext.ChildResult("timeout")

    monkeypatch.setattr(pdftext, "run_limited", two_pages_a_round)
    assert df.prepare_waiting(g.db, g.settings.data_dir) == 0 and df.prepare_waiting(g.db, g.settings.data_dir) == 1
    assert asked == [1, 3]
    folder = next((g.settings.data_dir / "tenants" / "documents").iterdir())
    pages = sorted(folder.glob("p-*.jpg"))
    assert [p.name for p in pages] == [f"p-00{n}.jpg" for n in range(1, 6)] and not list(folder.glob("raw-*"))
    for p in pages:
        with Image.open(p) as im:
            im.load()


def test_pages_that_came_with_an_archive_are_never_kept(g):
    from smplwise.services.tenants import document_files as df

    f = publish(g, data=pdf(2))
    folder = next((g.settings.data_dir / "tenants" / "documents").iterdir())
    (folder / "p-001.jpg").write_bytes(b"planted")
    with g.db.connection() as conn:
        conn.execute("UPDATE tenant_document_files SET tries = 3")
        df.after_restore(conn)
    assert f and df.prepare_waiting(g.db, g.settings.data_dir) == 1 and (folder / "p-001.jpg").read_bytes() != b"planted"


def test_a_picture_that_could_not_be_removed_is_not_taken_for_one_made_here(g, monkeypatch):
    from pathlib import Path

    from smplwise.services.tenants import document_files as df

    publish(g, data=pdf(2))
    folder = next((g.settings.data_dir / "tenants" / "documents").iterdir())
    (folder / "p-001.jpg").write_bytes(b"planted")
    _wait_all(g)
    real = Path.unlink

    def held(self, *a, **k):
        if self.name.startswith("p-"):
            raise PermissionError("held")
        return real(self, *a, **k)

    with monkeypatch.context() as m:
        m.setattr(Path, "unlink", held)
        assert df.prepare_waiting(g.db, g.settings.data_dir) == 0
    assert [(r["state"], r["tries"]) for r in g.rows("SELECT state, tries FROM tenant_document_files")] == [("waiting", 0)]
    assert df.prepare_waiting(g.db, g.settings.data_dir) == 1 and (folder / "p-001.jpg").read_bytes() != b"planted"


def test_the_pages_are_drawn_a_few_at_a_time_within_one_time_limit(g, monkeypatch):
    """What the tool draws may be ten times what is kept: only a few such pages lie on the disk together."""
    from smplwise.services.docread import pdftext
    from smplwise.services.tenants import document_files as df

    publish(g, data=pdf(5))
    _wait_all(g)
    monkeypatch.setattr(df, "PAGES_AT_ONCE", 2, raising=False)
    asked, most, real = [], [], pdftext.run_limited

    def draw(argv, *, cwd=None, limits=None, **k):
        if "pdfinfo" in os.path.basename(argv[0]):
            return real(argv, cwd=cwd, limits=limits, **k)
        a, b = (int(argv[argv.index(x) + 1]) for x in ("-f", "-l"))
        asked.append((a, b, limits.timeout_s))
        for n in range(a, b + 1):
            (cwd / f"raw-{n}.jpg").write_bytes(picture("JPEG"))
        most.append(len(list(cwd.glob("raw-*.jpg"))))
        return pdftext.ChildResult("ok", 0)

    monkeypatch.setattr(pdftext, "run_limited", draw)
    assert df.prepare_waiting(g.db, g.settings.data_dir) == 1
    assert [x[:2] for x in asked] == [(1, 2), (3, 4), (5, 5)] and max(most) == 2
    assert df.RENDER_S >= asked[0][2] >= asked[1][2] >= asked[2][2] > 0
    _wait_all(g)
    monkeypatch.setattr(df, "PAGES_BYTES_MAX", 10)
    asked.clear()
    assert df.prepare_waiting(g.db, g.settings.data_dir) == 0 and len(asked) == 1, "a file that is too large is stopped at once"


def test_nobody_is_told_of_a_document_whose_file_still_waits_after_a_restore(g):
    from smplwise.services.tenants import document_files as df

    with g.db.connection() as conn:
        conn.execute("UPDATE tenant_cards SET lives_from = ? WHERE id = ?", (_day(g, 20), g.cards[ELI]["id"]))
    publish(g, notify=True)
    with g.db.connection() as conn:
        conn.execute("UPDATE tenant_cards SET lives_from = ? WHERE id = ?", (_day(g, 0), g.cards[ELI]["id"]))
    _wait_all(g)
    assert _run(g) == 0
    assert df.prepare_waiting(g.db, g.settings.data_dir) == 1 and _run(g) == 1 and _run(g) == 0


def test_an_upload_waits_a_moment_for_its_turn(g, monkeypatch):
    import threading

    from smplwise.services.tenants import document_files as df

    assert df._SLOT.acquire(blocking=False)
    threading.Timer(0.6, df._SLOT.release).start()
    upload(g)
    monkeypatch.setattr(df, "SLOT_WAIT_S", 0.1)
    with df._SLOT:
        assert upload(g, expect=429)["code"] == "busy"


def test_a_cancelled_upload_stops_its_check_and_frees_the_place_at_once(g, monkeypatch):
    """The caller goes away in the middle of the check, as the server tells it: `http.disconnect` after the body."""
    import asyncio
    import time

    import httpx

    from smplwise.services.docread import pdftext

    stopped = []

    def slow(argv, *, cancel=None, **_k):
        end = time.monotonic() + 8
        while time.monotonic() < end and not (cancel and cancel.is_set()):
            time.sleep(0.05)
        stopped.append(bool(cancel and cancel.is_set()))
        return pdftext.ChildResult("cancelled")

    async def leave() -> None:
        r = httpx.Request("POST", f"http://testserver{DOCS}/files?building_id={g.ids['building']}", files={"file": ("a.pdf", pdf(), PDF)}, headers=g.c.headers)
        body, sent = r.read(), []
        scope = {"type": "http", "asgi": {"version": "3.0"}, "http_version": "1.1", "method": "POST", "scheme": "http", "path": f"{DOCS}/files",
                 "raw_path": f"{DOCS}/files".encode(), "query_string": r.url.query, "root_path": "", "headers": [(k.lower(), v) for k, v in r.headers.raw],
                 "client": ("testclient", 50000), "server": ("testserver", 80), "state": {}}

        left = asyncio.Event()

        async def receive():  # as the server does: it waits until the caller left, and from then on answers at once
            if not sent:
                sent.append(1)
                asyncio.get_running_loop().call_later(0.3, left.set)
                return {"type": "http.request", "body": body, "more_body": False}
            await left.wait()
            return {"type": "http.disconnect"}

        async def send(_message) -> None:
            return None

        await g.c.app(scope, receive, send)

    with monkeypatch.context() as m:
        m.setattr(pdftext, "run_limited", slow)
        began = time.monotonic()
        try:
            asyncio.run(leave())
        except Exception:  # noqa: BLE001 - nobody is left to answer
            pass
        assert time.monotonic() - began < 5
    assert stopped == [True]
    root = g.settings.data_dir / "tenants" / "documents"
    assert g.rows("SELECT id FROM tenant_document_files") == [] and (not root.exists() or list(root.iterdir()) == [])
    upload(g)


def test_a_child_that_is_no_longer_wanted_is_killed(tmp_path):
    import sys
    import threading
    import time

    from smplwise.services.docread import pdftext

    cancel = threading.Event()
    threading.Timer(0.5, cancel.set).start()
    began = time.monotonic()
    r = pdftext.run_limited([sys.executable, "-c", "import time; time.sleep(30)"], cwd=tmp_path, limits=pdftext.Limits(timeout_s=25, cpu_s=25), cancel=cancel)
    assert r.status == "cancelled" and time.monotonic() - began < 8
