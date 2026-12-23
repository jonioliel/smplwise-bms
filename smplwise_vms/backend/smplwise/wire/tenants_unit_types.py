"""Response models of routers/tenants_unit_types.py (UNIT-TYPES-2780; docs/changes/UNIT-TYPES-2780.md): the unit types an installation
has - the product's and the administrator's own - and what a unit may be called."""
from __future__ import annotations

from typing import Literal

from . import ExactModel
from .tenants import UnitName
from .tenants_structure import TenantsStructureEditor

# routes without a JSON body
NO_JSON: frozenset[str] = frozenset()
# JSON routes without a model yet (counted by scripts/wire_ratchet.py)
UNMODELLED: frozenset[str] = frozenset()

UnitBase = Literal["apartment", "shop", "office", "storage", "parking"]  # services/tenants/unit_types.BASES


class TenantUnitWord(ExactModel):
    """A type's word for one unit and for many."""
    one: str
    many: str


class TenantUnitType(ExactModel):
    """One unit type. `base`: the kind it behaves like (payments by kind, message audiences, the residents' app); `one` / `many`: its words
    in every language (a missing translation holds the Hebrew word); `own`: the words the administrator wrote himself, by language (empty
    for a built-in type with the product's words); `units`: the live units of the caller's buildings that have it."""
    key: str
    base: UnitBase
    builtin: bool
    icon: str
    one: UnitName
    many: UnitName
    own: dict[str, TenantUnitWord]
    units: int
    revision: int


class TenantUnitTypeLimits(ExactModel):
    types: int
    name: int


class TenantUnitTypes(ExactModel):
    """GET /tenants/unit-types: the types that can be chosen, in the order of the screens; `icons`: the icons a type may carry;
    `can_manage`: this caller adds, changes and removes types (`tenants.configure` at the installation)."""
    types: list[TenantUnitType]
    icons: list[str]
    can_manage: bool
    limits: TenantUnitTypeLimits


class TenantUnitTypeSaved(TenantUnitTypes):
    """A type after a write (`key`; `moved`: the units a removal gave another type), and the list as it is now."""
    key: str
    moved: int = 0


class TenantUnitsTyped(ExactModel):
    """POST /tenants/units/type: how many of the units changed, and the building's structure."""
    changed: int
    structure: TenantsStructureEditor
