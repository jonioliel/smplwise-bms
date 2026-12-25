"""BASE-IMAGE-2810: the add-on image runs CPython 3.14 while the release gate runs this suite on 3.12, so code that only 3.14 refuses
would pass the gate and fail on a site. This file reads the product's source (only the last test imports a module of it) for what 3.13 and 3.14 removed or
changed without an error on 3.12 (https://docs.python.org/3.14/whatsnew/3.14.html and 3.13.html):

- a standard-library module or name that is gone;
- `asyncio.get_event_loop()` outside a coroutine: 3.14 raises where 3.12 made a loop;
- named SQL placeholders with a sequence of values: 3.14 raises ProgrammingError;
- `extract()` / `extractall()` of a tar archive without `filter=`: 3.14 changed the default to "data";
- `multiprocessing` / `ProcessPoolExecutor` without a context: the start method on Linux became forkserver;
- `return`, `break` or `continue` that leaves a `finally` block: a SyntaxWarning in 3.14;
- BASE-IMAGE-2820: `fromisoformat()` of a time or an instant as a check of a text: 3.14 takes "24:00" (as the next midnight), so the text
  needs a pattern of its own; more than one path for `relative_to()`; `urlopen(cafile=...)`; a `functools.partial` as a class attribute,
  which is a method in 3.14.

A static check: what it cannot see (SQL built at run time, a dependency) is covered by the suite on the image's own Python
(scripts/addon_image/backend_suite_in_image.sh)."""
from __future__ import annotations

import ast
import re
from pathlib import Path

import pytest

PRODUCT = Path(__file__).resolve().parents[1] / "smplwise"
GONE_MODULES = set("aifc asynchat asyncore audioop cgi cgitb chunk crypt distutils imghdr imp lib2to3 mailcap msilib nis nntplib ossaudiodev "
                   "pipes smtpd sndhdr spwd sunau telnetlib uu xdrlib".split())
GONE_NAMES = {f"{m}.{n}" for m, names in {
    "ast": "Num Str Bytes NameConstant Ellipsis",
    "asyncio": "AbstractChildWatcher FastChildWatcher MultiLoopChildWatcher PidfdChildWatcher SafeChildWatcher ThreadedChildWatcher "
               "get_child_watcher set_child_watcher",
    "importlib.abc": "ResourceReader Traversable TraversableResources",
    "locale": "resetlocale",
    "pkgutil": "find_loader get_loader",
    "pty": "master_open slave_open",
    "sqlite3": "version version_info",
    "typing": "io re",
    "unittest": "findTestCases getTestCaseNames makeSuite",
    "urllib.parse": "Quoter",
    "urllib.request": "FancyURLopener URLopener",
}.items() for n in names.split()}
# only a file that can hold one of them is parsed (plain text search first: about four files in ten)
SIGNS = [f"{w} {m}" for m in sorted(GONE_MODULES) for w in ("import", "from")] + sorted(
    {n.rsplit(".", 1)[1] for n in GONE_NAMES} - {"version", "io", "re"}) + [
    "sqlite3.version", "typing.io", "typing.re", "get_event_loop", "finally:", "tarfile", "multiprocessing", "ProcessPoolExecutor", "relative_to(", "cafile=", "capath=", "partial("]
# read by hand: the text passes a pattern that stops at 23:59 before it is read
CHECKED_BY_A_PATTERN = {"smplwise/services/presence_values.py", "smplwise/services/turnover_hour.py"}
CLOCK = re.compile(r"^\s*(?:\w+\.)*datetime\.fromisoformat\(|\btime\.fromisoformat\(|^\s*from datetime import [^\n]*\btime\b", re.M)
NAMED = re.compile(r"(?<![:\w]):[A-Za-z_]\w*|[@$][A-Za-z_]\w*")


def _dotted(node: ast.AST) -> str:
    parts: list[str] = []
    while isinstance(node, ast.Attribute):
        parts.append(node.attr)
        node = node.value
    return ".".join([node.id, *reversed(parts)]) if isinstance(node, ast.Name) else ""


class _Reader(ast.NodeVisitor):
    def __init__(self) -> None:
        self.names: dict[str, str] = {}   # local name -> what it is ("aio" -> "asyncio", "dumps" -> "json.dumps")
        self.functions: list[ast.AST] = []
        self.found: list[tuple[int, str]] = []

    def _hit(self, node: ast.AST, what: str) -> None:
        self.found.append((getattr(node, "lineno", 0), what))

    def _full(self, node: ast.AST) -> str:
        head, _, rest = _dotted(node).partition(".")
        known = self.names.get(head, "")
        return known + ("." + rest if rest else "") if known else ""

    def visit_Import(self, node: ast.Import) -> None:
        for a in node.names:
            if a.name.split(".")[0] in GONE_MODULES:
                self._hit(node, f"module {a.name} is gone")
            self.names[a.asname or a.name.split(".")[0]] = a.name if a.asname else a.name.split(".")[0]

    def visit_ImportFrom(self, node: ast.ImportFrom) -> None:
        if node.level or not node.module:
            return
        if node.module.split(".")[0] in GONE_MODULES:
            self._hit(node, f"module {node.module} is gone")
        for a in node.names:
            full = f"{node.module}.{a.name}"
            self.names[a.asname or a.name] = full
            if full in GONE_NAMES:
                self._hit(node, f"{full} is gone")

    def _function(self, node: ast.AST) -> None:
        self.functions.append(node)
        self.generic_visit(node)
        self.functions.pop()

    def visit_Expr(self, node: ast.Expr) -> None:   # the answer is thrown away: only the text is checked
        if isinstance(node.value, ast.Call) and self._full(node.value.func) == "datetime.datetime.fromisoformat":
            self._hit(node, "fromisoformat() as a check takes 24:00")
        self.generic_visit(node)

    def visit_ClassDef(self, node: ast.ClassDef) -> None:
        for stmt in node.body:
            if isinstance(stmt, ast.Assign) and isinstance(stmt.value, ast.Call) and self._full(stmt.value.func) == "functools.partial":
                self._hit(stmt, "functools.partial as a class attribute")
        self.generic_visit(node)

    visit_FunctionDef = visit_AsyncFunctionDef = visit_Lambda = _function

    def visit_Attribute(self, node: ast.Attribute) -> None:
        if self._full(node) in GONE_NAMES:
            self._hit(node, f"{self._full(node)} is gone")
        self.generic_visit(node)

    def visit_Call(self, node: ast.Call) -> None:
        full, name = self._full(node.func), node.func.attr if isinstance(node.func, ast.Attribute) else ""
        keywords = {k.arg for k in node.keywords}
        if full == "asyncio.get_event_loop" and not (self.functions and isinstance(self.functions[-1], ast.AsyncFunctionDef)):
            self._hit(node, "asyncio.get_event_loop() outside a coroutine")
        if full in ("multiprocessing.Process", "multiprocessing.Pool", "multiprocessing.Queue", "multiprocessing.Manager") or (
                full.endswith(".ProcessPoolExecutor") and "mp_context" not in keywords):
            self._hit(node, f"{full} without a start method")
        if full == "datetime.time.fromisoformat":
            self._hit(node, "time.fromisoformat() takes 24:00")
        if name in ("relative_to", "is_relative_to") and len(node.args) > 1:
            self._hit(node, f"{name}() with more than one path")
        if full == "urllib.request.urlopen" and keywords & {"cafile", "capath", "cadefault"}:
            self._hit(node, "urlopen() with a certificate file")
        if name in ("extract", "extractall") and "filter" not in keywords and any(v.split(".")[0] == "tarfile" for v in self.names.values()):
            self._hit(node, f"tar {name}() without filter=")
        if name in ("execute", "executemany") and len(node.args) > 1 and isinstance(node.args[1], (ast.Tuple, ast.List)):
            sql = node.args[0]
            rows = node.args[1].elts if name == "executemany" else [node.args[1]]
            if isinstance(sql, ast.Constant) and isinstance(sql.value, str) and NAMED.search(re.sub(r"'(?:[^']|'')*'", "''", sql.value)) \
                    and any(isinstance(r, (ast.Tuple, ast.List)) for r in rows):
                self._hit(node, "named SQL placeholders with a sequence")
        self.generic_visit(node)

    def visit_Try(self, node: ast.Try) -> None:
        def leaves(n: ast.AST, in_loop: bool) -> bool:
            if isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef, ast.Lambda, ast.ClassDef)):
                return False
            if isinstance(n, ast.Return) or (isinstance(n, (ast.Break, ast.Continue)) and not in_loop):
                return True
            return any(leaves(c, in_loop or isinstance(n, (ast.For, ast.AsyncFor, ast.While))) for c in ast.iter_child_nodes(n))

        for stmt in node.finalbody:
            if leaves(stmt, False):
                self._hit(stmt, "return / break / continue leaves a finally block")
        self.generic_visit(node)

    visit_TryStar = visit_Try


def worth_reading(source: str) -> bool:
    return any(sign in source for sign in SIGNS) or CLOCK.search(source) is not None or ("execute" in source and re.search(r"[\s=(,][:@$][A-Za-z_]", source) is not None)


def refused(source: str) -> list[tuple[int, str]]:
    reader = _Reader()
    reader.visit(ast.parse(source))
    return reader.found


@pytest.mark.parametrize("source", [
    "import telnetlib",
    "from cgi import FieldStorage",
    "import ast\nast.Num",
    "from urllib.request import URLopener",
    "import sqlite3 as s\ns.version_info",
    "import asyncio\ndef f():\n    return asyncio.get_event_loop()",
    "import asyncio\nasync def f():\n    return (lambda: asyncio.get_event_loop())",
    "c.execute('SELECT * FROM t WHERE a = :a', (1,))",
    "c.executemany('INSERT INTO t VALUES (:a)', [(1,), (2,)])",
    "import tarfile\ntarfile.open('x').extractall('y')",
    "import multiprocessing as mp\nmp.Process(target=print)",
    "from concurrent.futures import ProcessPoolExecutor\nProcessPoolExecutor()",
    "def f():\n    try:\n        g()\n    finally:\n        return 1",
    "for x in y:\n    try:\n        g()\n    finally:\n        continue",
    "import datetime as dt\ndt.time.fromisoformat(x)",
    "from datetime import time as t\nt.fromisoformat(x)",
    "import datetime as dt\ntry:\n    dt.datetime.fromisoformat(x)\nexcept ValueError:\n    pass",
    "from datetime import datetime\ndatetime.fromisoformat(x)",
    "p.relative_to(a, b)",
    "from urllib.request import urlopen\nurlopen(u, cafile=c)",
    "from functools import partial\nclass A:\n    f = partial(g, 1)",
])
def test_the_check_sees_what_only_314_refuses(source):
    assert len(refused(source)) == 1


@pytest.mark.parametrize("source", [
    "import asyncio\nasync def f():\n    return asyncio.get_event_loop().time()",
    "c.execute('SELECT * FROM t WHERE a = :a', {'a': 1})",
    "c.execute(\"SELECT strftime('%H:%M', t) FROM t WHERE a = ?\", (1,))",
    "import tarfile\ntarfile.open('x').extractall('y', filter='data')",
    "import zipfile\nzipfile.ZipFile('x').extractall('y')",
    "import sqlite3\nsqlite3.sqlite_version",
    "from .crypt import seal",
    "import datetime as dt\nat = dt.datetime.fromisoformat(x)",
    "import datetime as dt\ndt.date.fromisoformat(x)",
    "p.relative_to(a)",
    "from functools import partial\ndef f():\n    return partial(g, 1)",
    "try:\n    g()\nfinally:\n    for x in y:\n        break",
    "def f():\n    try:\n        g()\n    finally:\n        def h():\n            return 1",
])
def test_the_check_leaves_what_314_accepts(source):
    assert refused(source) == []


def test_the_product_holds_nothing_that_only_314_refuses():
    files = sorted(PRODUCT.rglob("*.py"))
    assert len(files) > 1000, "the product's source was not found"
    found = []
    for path in files:
        source = path.read_text(encoding="utf-8-sig")
        if worth_reading(source):
            found += [f"{path.relative_to(PRODUCT.parent).as_posix()}:{line}: {what}" for line, what in refused(source)
                      if not (what.endswith("24:00") and path.relative_to(PRODUCT.parent).as_posix() in CHECKED_BY_A_PATTERN)]
    assert found == []


@pytest.mark.parametrize("clock,good", [("00:00:00", True), ("23:59:59", True), ("23:59:59.5", True), ("24:00:00", False), ("29:00:00", False)])
def test_the_presence_instant_stops_at_the_last_second_of_the_day_by_its_pattern(clock, good):
    """3.12 refused hour 24 while reading it, 3.14 reads it as the next midnight; the text is stored as it was sent."""
    from smplwise.services import presence_values

    text = f"2026-12-25T{clock}Z"
    assert (presence_values._INSTANT_RE.fullmatch(text) is not None) is good
    assert presence_values.SHAPES["app_state"]["last_seen"][0](text) is good
