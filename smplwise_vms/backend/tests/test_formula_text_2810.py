"""FORMULA-TEXT-2810 (docs/changes/FORMULA-TEXT-2810.md): the text of an account formula, read again, is the same formula."""
from __future__ import annotations

import itertools
from collections.abc import Iterator
from fractions import Fraction
from typing import Any

import pytest

from smplwise.services import energy_formula as fx

NAMES = {f"m{i}": f"מונה {i}" for i in range(8)}
VALUE = dict(zip(NAMES, map(Fraction, (2, 3, 5, 7, 11, 13, 17, 19))))
Ast = dict[str, Any]


def shapes(depth: int) -> Iterator[Ast]:
    """Every formula of this depth or less, the leaves without a meter yet."""
    yield {"m": ""}
    if depth:
        for inner in shapes(depth - 1):
            yield {"neg": inner}
        for op, a, b in itertools.product("+-*/", tuple(shapes(depth - 1)), tuple(shapes(depth - 1))):
            yield {"op": op, "args": [a, b]}


def named(a: Ast, ids: Iterator[str]) -> Ast:
    if "m" in a:
        return {"m": next(ids)}
    return {"neg": named(a["neg"], ids)} if "neg" in a else {"op": a["op"], "args": [named(x, ids) for x in a["args"]]}


def worth(a: Ast) -> Fraction:
    if "m" in a:
        return VALUE[a["m"]]
    if "neg" in a:
        return -worth(a["neg"])
    x, y = (worth(i) for i in a["args"])
    return x + y if a["op"] == "+" else x - y if a["op"] == "-" else x * y if a["op"] == "*" else x / y


def result(a: Ast) -> Fraction | None:
    try:
        return worth(a)
    except ZeroDivisionError:
        return None


@pytest.mark.parametrize("text, wrong", [("[A] - ([B] + [C])", "[A] - [B] + [C]"), ("[A] - ([B] + [C] + [D])", "[A] - [B] + [C] + [D]"), ("2 * ([A] - ([B] + [C]))", "2 * ([A] - [B] + [C])")])
def test_what_is_taken_off_together_stays_in_its_brackets(text, wrong):
    names = {i: i for i in "ABCD"}
    assert fx.to_text(fx.parse_text(text, names), names) == text != wrong


@pytest.mark.parametrize("text", ["[A] + [B] + [C]", "[A] - [B] - [C]", "[A] - ([B] - [C])", "[A] + ([B] - [C])", "0.3 * ([A] + [B])", "[A] / (2 * 3)", "-([A] + [B])"])
def test_a_text_that_was_right_is_as_it_was(text):
    names = {i: i for i in "ABC"}
    assert fx.to_text(fx.parse_text(text, names), names) == text


def test_every_shape_reads_back_with_the_same_result():
    seen = 0
    for shape in shapes(3):
        ast = named(shape, iter(NAMES))
        text = fx.to_text(ast, NAMES)
        assert result(fx.parse_text(text, NAMES)) == result(ast), text
        seen += 1
    assert seen == 91356
