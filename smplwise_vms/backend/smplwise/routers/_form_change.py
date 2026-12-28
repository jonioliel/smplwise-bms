"""The body of `PATCH` of a form that two people may have open at once (LOST-EDITS-REST-2830)."""
from __future__ import annotations

from collections.abc import Iterable, Mapping
from typing import Any

from pydantic import BaseModel, ConfigDict, Field, ValidationError

from ..error_text import tpl
from ..errors import ApiError, field_error


class FormChange(BaseModel):
    """What one form changed, and what each of those fields was when the form was opened (services/shared_edit.merge)."""
    model_config = ConfigDict(extra="forbid")
    changes: dict[str, Any] = Field(min_length=1, max_length=40)
    was: dict[str, Any] = Field(max_length=40)


def not_valid(refused: ValidationError | Iterable[str], names: Mapping[str, str]) -> ApiError:
    """422 about the fields of a form whose value cannot be stored. The first one is said by its name on the screen; all of them are in `details.fields`."""
    fields = sorted({str(e["loc"][0]) for e in refused.errors() if e["loc"]} if isinstance(refused, ValidationError) else set(refused))
    return field_error(tpl("הערך אינו תקין: {field_text}", field_text=next((names[f] for f in fields if f in names), ", ".join(fields))), fields)
