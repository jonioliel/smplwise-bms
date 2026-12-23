"""Response models of routers/tenants_structure.py (TENANTS-STRUCT-2690; design docs/changes/CR-TENANTS-2690.md sections 8.1, 13).
The structure editor: the editor view, the plans of the wizard and of a floor copy (dry run and apply), unit edits, a missing floor added
to the tree, and the file import's preview and apply. A preview never carries a full phone number (`phone_masked` only)."""
from __future__ import annotations

from typing import Literal

from . import ExactModel
from .tenants import TenantUnit, UnitKind, UnitName

# routes without a JSON body
NO_JSON: frozenset[str] = frozenset({"GET /tenants/import/template"})  # TENANTS-IMPORT-TEMPLATE-2740: an xlsx / csv file
# JSON routes without a model yet (counted by scripts/wire_ratchet.py)
UNMODELLED: frozenset[str] = frozenset()


class TenantsEditorFloor(ExactModel):
    """One floor of the site's tree with its units in their place order. `cards`: the people on it, each once."""
    id: str
    name: str
    level: int
    cards: int
    removable: bool  # review F-03: an empty floor this screen added - offered for removal (the removal checks that nothing else uses it)
    units: list[TenantUnit]
    default_type: str | None = None  # UNIT-TYPES-2780: the type a new unit gets on this floor; null = the building's


class TenantsEditorLimits(ExactModel):
    """The editor's bounds (the server refuses beyond them): units per floor, floors added in one run, the floor levels, a label."""
    per_floor: int
    add_floors: int
    level_min: int
    level_max: int
    label_max: int
    import_bytes: int
    import_rows: int


class TenantsStructureEditor(ExactModel):
    """GET /tenants/buildings/{id}/structure/editor: the building's floors (from the tree) and units, the revision token every plan is
    checked against, and what this caller may do here (`can_edit`: the structure; `can_manage`: cards - an import of cards needs it)."""
    building_id: str
    building_name: str
    site_kind: Literal["residential", "commercial", "mixed"]
    revision: str
    can_edit: bool
    can_manage: bool
    units: int
    cards: int
    floors: list[TenantsEditorFloor]
    limits: TenantsEditorLimits
    default_type: str | None = None  # UNIT-TYPES-2780: the type a new unit gets in this building; null = nobody chose one: `fallback_type`
    fallback_type: str = "apartment"


class TenantsPlanUnit(ExactModel):
    """One unit of a plan: an existing one (`id`) or a new one (`id` null). `action`: create / keep (unchanged) / change (new label or
    kind) / remove / blocked (would be removed but holds cards: it stays). `from_label` / `from_kind`: what an existing unit had."""
    id: str | None
    label: str
    kind: UnitKind
    cards: int
    action: Literal["create", "keep", "change", "remove", "blocked"]
    from_label: str | None
    from_kind: UnitKind | None
    type: str | None  # UNIT-TYPES-2780: what it is called, beside what it behaves like
    from_type: str | None
    unit_name: UnitName


class TenantsPlanFloor(ExactModel):
    """One floor of a plan: a tree floor (`floor_id`) or a floor to add to the tree (`new`, `floor_id` null)."""
    floor_id: str | None
    level: int
    name: str
    new: bool
    units: list[TenantsPlanUnit]


class TenantsPlanTotals(ExactModel):
    floors_added: int
    created: int
    changed: int
    renamed: int
    removed: int
    blocked: int
    units_after: int


class TenantsStructurePlan(ExactModel):
    """POST .../structure/wizard and POST /tenants/units/copy-floor: the dry run (`applied` false) or the written plan (`applied` true,
    with the stored `structure`). `revision` and `plan` go back with the apply; a stale revision answers 409 tenants_structure_moved,
    a plan the same input no longer produces 409 tenants_plan_changed."""
    applied: bool
    revision: str
    plan: str
    totals: TenantsPlanTotals
    floors: list[TenantsPlanFloor]
    structure: TenantsStructureEditor | None = None


class TenantsFloorRef(ExactModel):
    id: str
    name: str
    level: int


class TenantsFloorAdded(ExactModel):
    """POST /tenants/buildings/{id}/floors: the floor added to the tree, and the structure."""
    floor: TenantsFloorRef
    structure: TenantsStructureEditor


class TenantsUnitAnswer(ExactModel):
    """A unit write (add, edit, merge): the unit as stored now, the cards a merge moved, and the structure."""
    unit: TenantUnit
    moved: int | None = None
    merged: int | None = None  # TENANTS-ANSWERS-B-2690 Q25: duplicate cards a merge folded into the target's card
    structure: TenantsStructureEditor


class TenantsUnitRemoved(ExactModel):
    """DELETE /tenants/units/{id}: removed; `moved` cards went to the `move_to` unit first."""
    ok: bool
    id: str
    moved: int
    structure: TenantsStructureEditor


class TenantsFloorRemoved(ExactModel):
    """DELETE /tenants/floors/{id}: an empty floor this screen added, removed from the site's tree."""
    ok: bool
    id: str
    structure: TenantsStructureEditor


class TenantsImportFile(ExactModel):
    kind: Literal["csv", "xlsx"]
    rows: int
    sheet: str | None


class TenantsImportColumn(ExactModel):
    """One column of the file: its header and the field it was read as (null = not imported)."""
    index: int
    header: str
    field: Literal["building", "floor", "unit", "kind", "entrance", "name", "phone", "role", "lang", "wa_consent", "marketing_consent", "note",
                   "extra_units", "area"] | None


class TenantsImportTotals(ExactModel):
    rows: int
    floors_new: int
    units_new: int
    cards_new: int
    cards_updated: int
    unchanged: int
    errors: int
    warnings: int
    consents: int = 0  # TENANTS-ANSWERS-B-2690 Q24: rows that set a consent
    notes: int = 0  # ... and rows that set a card's note
    links: int = 0  # TENANTS-MULTI-UNIT: extra units the import adds to cards
    same_file_links: int = 0  # TENANTS-IMPORT-SAME-FILE-UNITS-2730: of those, links to an apartment the same file creates
    areas: int = 0  # TENANTS-IMPORT-AREA-COLUMN-2730: units whose area the import sets or changes


class TenantsImportNeeds(ExactModel):
    """What applying needs: `structure` (floors or units are created) and `manage` (cards are created or updated)."""
    structure: bool
    manage: bool


class TenantsImportFloor(ExactModel):
    level: int
    name: str


class TenantsImportUnit(ExactModel):
    level: int
    label: str
    kind: UnitKind
    type: str | None  # UNIT-TYPES-2780
    unit_name: UnitName


class TenantsImportDependency(ExactModel):
    """TENANTS-IMPORT-SAME-FILE-UNITS-2730: an extra unit that this file creates - its label and the line of the row that creates it."""
    unit: str
    unit_name: UnitName | None = None  # UNIT-TYPES-2780
    row: int


class TenantsImportUnknownKind(ExactModel):
    """UNIT-TYPES-2780: a word of the file's type column that is no unit type, once per word, with the rows that say it. `type`: what the
    caller answered (`kind_map`; a type or `vacant`), null while it waits for an answer; `suggestion`: the type the word looks like."""
    word: str
    rows: int
    type: str | None
    suggestion: str | None


class TenantsImportRow(ExactModel):
    """One row of the file (`row`: its line number, the header is 1). `action`: create / update / unchanged / error; `creates`: what
    this row adds (floor, unit, card); `errors` / `warnings`: closed codes. The number is masked."""
    row: int
    floor: str
    unit: str
    unit_name: UnitName | None = None  # UNIT-TYPES-2780: a good row's unit as the screens will call it
    name: str
    phone_masked: str | None
    role: str | None
    action: Literal["create", "update", "unchanged", "error"]
    creates: list[Literal["floor", "unit", "card"]]
    errors: list[str]
    warnings: list[str]
    # Q24: the card fields this row sets (never their values); TENANTS-MULTI-UNIT: "extra_units" when it adds one
    sets: list[Literal["wa_consent", "marketing_consent", "note", "extra_units", "area"]] = []  # "area": TENANTS-IMPORT-AREA-COLUMN-2730
    depends_on: list[TenantsImportDependency] = []  # TENANTS-IMPORT-SAME-FILE-UNITS-2730: the rows that must create an extra unit first


class TenantsImportPreview(ExactModel):
    """POST /tenants/import/preview: what the file will create and which rows are wrong - nothing is stored. `plan_id` is applied by
    POST /tenants/import/apply within `expires_in` seconds, by the same person; `can_apply` says whether this caller holds what
    `needs` asks. `rows` lists every row with an error (up to 1000) and the first 300 good ones."""
    plan_id: str
    expires_in: int
    building_id: str
    file: TenantsImportFile
    columns: list[TenantsImportColumn]
    totals: TenantsImportTotals
    needs: TenantsImportNeeds
    can_apply: bool
    floors_new: list[TenantsImportFloor]
    units_new: list[TenantsImportUnit]
    unknown_kinds: list[TenantsImportUnknownKind] = []
    rows: list[TenantsImportRow]
    rows_shown: int


class TenantsImportApplied(ExactModel):
    """POST /tenants/import/apply: written; the totals of the preview and the stored structure."""
    applied: bool
    totals: TenantsImportTotals
    structure: TenantsStructureEditor
