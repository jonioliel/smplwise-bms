"""SPEC-LANE-CHECK-2850: scripts/gate/lint_spec_lane.py - a spec goes to the server that has its page, and the two copies of the size budget of the
public page say the same. In the full gate of 2.83 both came out after four hours; here the tree is read in seconds. Nothing is started."""
from __future__ import annotations

import importlib.util
import re
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[3]
GATE = ROOT / "scripts" / "gate"
if not (GATE / "lint_spec_lane.py").is_file() or not (ROOT / "frontend" / "tests").is_dir():
    pytest.skip("the repository is not here (an add-on image)", allow_module_level=True)

_spec = importlib.util.spec_from_file_location("lint_spec_lane", GATE / "lint_spec_lane.py")
assert _spec and _spec.loader
L = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(L)

HARNESS = "export const EL = 'el-screen';\nexport async function open(page) {\n  await page.goto(`/tests/electricity-harness/index.html?x=1`);\n}\nexport const label = (t) => t.trim();\n"
SIZES = "//   --project=desktop --project=tablet --project=mobile\n"
RULES = """test('the page fits', () => {
  for (const f of files) {
    if (/^doc-(page|text)[-.]/.test(f)) doc += n; // its own cap
    else if (/^lang-(ar|ru)[-.]/.test(f)) lang[f.slice(5, 7)] += n;
    else gz += n;
  }
  expect(gz).toBeLessThanOrEqual(62 * 1024);
  expect(doc).toBeLessThanOrEqual(4 * 1024);
  expect(lang.ar).toBeLessThanOrEqual(6 * 1024);
});
test('another', () => { expect(doc).toBeLessThanOrEqual(99 * 1024); });
"""


@pytest.fixture()
def tree(tmp_path: Path):
    """tree({name: text}) writes files under frontend/ and answers what the check finds, line by line."""

    def run(files: dict[str, str], *args: str, capsys=None) -> list[str]:
        for name, text in {"tests/electricity-ui.ts": HARNESS, "tests/a.spec.ts": "test('x', () => undefined);\n", **files}.items():
            f = tmp_path / "frontend" / name
            f.parent.mkdir(parents=True, exist_ok=True)
            f.write_text(text, encoding="utf-8")
        rc = L.main([*args, "--root", str(tmp_path)])
        lines = capsys.readouterr().out.splitlines()
        assert rc == (1 if len(lines) > 1 else 0)
        return lines[:-1]

    return run


def test_a_page_of_the_dev_server_without_the_words_is_found(tree, capsys):
    found = tree({"tests/bill.spec.ts": "import { open } from './electricity-ui';\ntest('x', async ({ page }) => { await open(page); });\n"}, capsys=capsys)
    assert len(found) == 1 and found[0].startswith("build   bill.spec.ts: through electricity-ui.ts: open")


@pytest.mark.parametrize("body", [
    "await page.goto('/tests/widget-break-harness/index.html');",
    "await page.evaluate(() => import('/src/map/geometry.ts'));",
    "await page.addScriptTag({ url: `${base}/tests/electricity-harness/` });",
])
def test_the_spec_itself_asks_for_it(tree, capsys, body):
    spec = f"test('x', async ({{ page }}) => {{ {body} }});\n"
    found = tree({"tests/own.spec.ts": spec}, "own.spec.ts", capsys=capsys)
    # the gate itself knows the import of /src/ and sends it to the dev server: there only the sizes are missing
    assert len(found) == 1 and found[0].split()[0] == ("desktop" if "/src/" in body else "build")


def test_a_helper_of_a_helper_under_another_name(tree, capsys):
    found = tree({"tests/helpers/bills.ts": "import { open as openEl } from '../electricity-ui';\nexport async function bill(page) {\n  await openEl(page);\n}\n",
                  "tests/far.spec.ts": "import { bill as go } from './helpers/bills';\ntest('x', async ({ page }) => { await go(page); });\n"}, capsys=capsys)
    assert found and "through helpers/bills.ts: bill" in found[0]


@pytest.mark.parametrize("spec", [
    "import { EL, label } from './electricity-ui';\ntest('x', () => { label(EL); });\n",                               # nothing that opens the page
    "// like open() of electricity-ui, /tests/electricity-harness/index.html\ntest('x', () => undefined);\n",          # said in a comment
    "import { read } from '../src/api/client';\ntest('x', () => { read(); });\n",                                      # product code in Node
    "import { short } from './helpers/names';\ntest('x', () => { short('a'); });\n",                                    # a path of a file, not an address
])
def test_what_does_not_need_the_dev_server_is_left_alone(tree, capsys, spec):
    names = "export const short = (s) => (s.includes('/src/api') ? s.split('/src/')[1] : s);\n"
    assert tree({"tests/helpers/names.ts": names, "tests/fine.spec.ts": spec}, capsys=capsys) == []


def test_the_words_count_only_in_the_first_seventy_lines_and_the_sizes_are_asked_of_a_new_file(tree, capsys):
    use = "import { open } from './electricity-ui';\ntest('x', async ({ page }) => { await open(page); });\n"
    words = "// Needs the vite dev server.\n"
    assert tree({"tests/s.spec.ts": words + SIZES + use}, "s.spec.ts", capsys=capsys) == []
    assert tree({"tests/s.spec.ts": use + "\n" * 70 + words + SIZES}, "s.spec.ts", capsys=capsys)[0].startswith("build")
    assert tree({"tests/s.spec.ts": words + use}, capsys=capsys) == []   # an older file: counted, not refused
    assert tree({"tests/s.spec.ts": words + use}, "s.spec.ts", capsys=capsys)[0].startswith("desktop")
    assert tree({"tests/s.spec.ts": words + "// one project: the sizes do not change it\n" + use}, "s.spec.ts", capsys=capsys) == []
    assert tree({"tests/s.spec.ts": "// spec-lane: ok - it skips itself on a build\n" + use}, "s.spec.ts", capsys=capsys) == []


def test_the_two_budgets_of_the_public_page_say_the_same(tree, capsys):
    unit, ui5, page = "tests/unit-public-ticket.spec.ts", "tests/evidence-public-ui5.spec.ts", "src/public-ticket/main.ts"
    files = {unit: RULES, ui5: RULES, page: "void import('./doc/doc-page');\nvoid import('./claim/claim-step');\n"}
    assert tree(files, capsys=capsys) == []
    alone = RULES.replace("else if (/^lang", "else if (/^report-page[-.]/.test(f)) report += n;\n    else if (/^lang")
    alone = alone.replace("  expect(lang.ar)", "  expect(report).toBeLessThanOrEqual(12.5 * 1024);\n  expect(lang.ar)")
    assert tree({**files, unit: alone}, capsys=capsys) == ["budget  evidence-public-ui5.spec.ts: no rule /^report-page[-.]/, which is in unit-public-ticket.spec.ts"]
    assert "4 KB in unit-public-ticket.spec.ts, 5 KB" in tree({**files, ui5: RULES.replace("(4 *", "(5 *")}, capsys=capsys)[0]
    assert "has no cap" in tree({**files, ui5: RULES.replace("  expect(doc).toBeLessThanOrEqual(4 * 1024);\n", "")}, capsys=capsys)[0]
    assert "the chunk poll-page (src/public-ticket/main.ts) has no rule" in tree({**files, page: "void import('./poll/poll-page');\n"}, capsys=capsys)[0]
    assert "has to be taught" in tree({**files, ui5: "test('x', () => undefined);\n"}, capsys=capsys)[0]


def test_it_sorts_as_the_gate_does():
    engine = (GATE / "release_gate.py").read_text(encoding="utf-8")
    assert f'DEV_HDR = re.compile(r"{L.DEV_HDR.pattern}", re.I)' in engine
    assert f'SRC_IMPORT = re.compile(r"""{L.SRC_IMPORT.pattern}""")' in engine
    assert re.search(rf"splitlines\(\)\[:{L.HEADER}\]", engine)


def test_the_tree_itself(capsys):
    rc = L.main(["--root", str(ROOT)])
    assert rc == 0, capsys.readouterr().out
