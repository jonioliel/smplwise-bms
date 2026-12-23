"""VIRTUAL-METER-2810 (docs/changes/VIRTUAL-METER-2810.md): the contract of the virtual meters."""
from __future__ import annotations

import json
import re
from pathlib import Path

from smplwise.routers import energy_virtual as router
from smplwise.wire import energy_virtual as W

DOC = Path(__file__).resolve().parents[3] / "docs" / "changes" / "VIRTUAL-METER-2810.md"


# ---------------------------------------------------------------- the contract

def test_every_example_of_the_change_note_fits_its_model():
    models = {"list": W.VirtualMeterList, "one": W.VirtualMeter, "check": W.VirtualCheck, "offers": W.VirtualOffers, "lines": W.VirtualLines, "history": W.VirtualHistory}
    bodies = {"create-body": router.VirtualCreate, "patch-body": router.VirtualPatch, "leave-out-body": router.VirtualPatch, "check-body": router.VirtualCheckIn}
    found = re.findall(r"```json ([\w-]+)\n(.*?)```", DOC.read_text(encoding="utf-8"), re.S)
    assert {name for name, _ in found} == {*models, *bodies}
    for name, text in found:
        body = json.loads(text)
        assert (models | bodies)[name].model_validate(body).model_dump(exclude_unset=True) == body
