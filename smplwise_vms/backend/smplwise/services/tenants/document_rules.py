"""TENANT-DOCUMENTS-2820: what a committee member who does not manage the building sees of the residents' documents, and which message belongs to
which document (docs/changes/TENANT-DOCUMENTS-2820.md). Plain SQL and text, so messages.py and documents.py both read it."""
from __future__ import annotations

# What the committee published, and the published documents for the whole building or for the committee (never one apartment's or one floor's,
# never a hidden or a deleted one). `d` is tenant_documents.
COMMITTEE_SEES = ("(d.author_kind = 'committee' OR (d.state = 'published' AND CASE WHEN json_valid(d.audience_json) THEN "
                  "json_array_length(d.audience_json, '$.floors') = 0 AND json_array_length(d.audience_json, '$.units') = 0 AND "
                  "(json_extract(d.audience_json, '$.rule') = 'committee' OR (json_extract(d.audience_json, '$.rule') = 'all' AND "
                  "(json_array_length(d.audience_json, '$.roles') = 0 OR json_extract(d.audience_json, '$.roles') = '[\"committee\"]'))) ELSE 0 END))")

# A message about a document carries the document's title. Its one-time send key names the document, so no column is needed:
# document:<id>:<version> of a publication, with one more part for a reminder or for whoever moved in later.
_KEY = "document:"

# `m` is tenant_messages: any other message, or one about a document this committee member may open (a purged document: no)
MESSAGE_SEEN = (f"(COALESCE(m.send_key, '') NOT GLOB '{_KEY}*' OR EXISTS (SELECT 1 FROM tenant_documents d WHERE "
                f"d.id = substr(m.send_key, {len(_KEY) + 1}, instr(substr(m.send_key, {len(_KEY) + 1}), ':') - 1) AND {COMMITTEE_SEES}))")


def message_key(document_id: str, version: int, more: str = "") -> str:
    return f"{_KEY}{document_id}:{version}" + (f":{more}" if more else "")


def message_keys(document_id: str) -> tuple[str, str]:
    """The range of the keys of one document's messages: >= the first, < the second."""
    return f"{_KEY}{document_id}:", f"{_KEY}{document_id};"
