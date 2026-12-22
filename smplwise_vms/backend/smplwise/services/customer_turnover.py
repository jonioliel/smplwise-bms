"""CUSTOMER-TURNOVER-2780: the contract only - the rules come with the next commits (docs/changes/CUSTOMER-TURNOVER-2780.md)."""
from __future__ import annotations

from collections.abc import Mapping
from typing import Any

from .customers import Reach


def preview(reach: Reach, settings: Any, customer_id: str, body: Mapping[str, Any]) -> dict[str, Any]:
    raise NotImplementedError


def save(reach: Reach, settings: Any, customer_id: str, body: Mapping[str, Any], request_id: str | None) -> dict[str, Any]:
    raise NotImplementedError


def listing(reach: Reach, customer_id: str) -> list[dict[str, Any]]:
    raise NotImplementedError


def undo(reach: Reach, settings: Any, customer_id: str, turnover_id: str, request_id: str | None) -> dict[str, Any]:
    raise NotImplementedError
