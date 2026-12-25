"""The body of `PATCH` of a form that two people may have open at once (LOST-EDITS-REST-2830)."""
from __future__ import annotations

from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class FormChange(BaseModel):
    """What one form changed, and what each of those fields was when the form was opened (services/shared_edit.merge)."""
    model_config = ConfigDict(extra="forbid")
    changes: dict[str, Any] = Field(min_length=1, max_length=40)
    was: dict[str, Any] = Field(max_length=40)
