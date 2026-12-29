"""CR-BUILD-GUARDS-2438: no debug source map ships in the add-on (07:F7, owner Q-CODE-3 a) and the design-debt ratchet
(owner Q-CODE-4 a) blocks only a count that went up. Fake trees under tmp_path; the real repository is covered by
test_release_check.py (run_checks on the checkout)."""
from __future__ import annotations

import importlib.util
import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]


def _load(name: str, rel: str):
    spec = importlib.util.spec_from_file_location(name, ROOT / rel)
    mod = importlib.util.module_from_spec(spec)
    assert spec.loader
    spec.loader.exec_module(mod)
    return mod


rc = _load("release_check_2438", "scripts/release_check.py")
dr = _load("design_ratchet_2438", "scripts/design_ratchet.py")

CLEAN = """import { css, html } from 'lit';
// a comment with #fff and 12px and window.confirm( is not counted
/* nor here: overflow: auto; <table> */
export const s = css`.a { color: var(--sw-text); gap: var(--sw-gap); }`;
export const t = html`<sw-toggle></sw-toggle>`;
"""
TOKENS = ":root { --sw-text: #111; --sw-gap: 4px; }\n"


def _tree(tmp_path: Path, files: dict[str, str]) -> Path:
    root = tmp_path / "repo"
    for rel, text in files.items():
        p = root / "frontend" / "src" / rel
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(text, encoding="utf-8")
    return root


# ---- source maps (07:F7)

def test_shipped_maps_are_findings(tmp_path):
    addon = tmp_path / "smplwise_vms"
    (addon / "www" / "assets").mkdir(parents=True)
    (addon / "www-public" / "assets").mkdir(parents=True)
    (addon / "www" / "assets" / "index-a.js").write_text("a();\n", encoding="utf-8")
    assert rc.shipped_source_maps(addon) == []
    (addon / "www" / "assets" / "index-a.js.map").write_text("{}", encoding="utf-8")
    (addon / "www-public" / "assets" / "p.js").write_text("p();\n//# sourceMappingURL=p.js.map\n", encoding="utf-8")
    assert rc.shipped_source_maps(addon) == ["www/assets/index-a.js.map", "www-public/assets/p.js (sourceMappingURL comment)"]


def test_the_residents_page_bundle_is_checked_like_the_handler_page(tmp_path, monkeypatch):
    """TENANTS-PAGE-2690 (security review L5): the residents' gate serves smplwise_vms/www-resident. A release without its build (only
    the README placeholder) is red, a source map there is a finding, the image ignores one, and the build stamp covers the page's own
    entry and build config (its sources are under frontend/src already), so a page changed after the rebuild is red too."""
    addon = tmp_path / "smplwise_vms"
    res = addon / "www-resident"
    (res / "assets").mkdir(parents=True)
    (res / "README.txt").write_text("placeholder until npm run build:addon\n", encoding="utf-8")
    assert rc.resident_bundle_present(addon) is False
    (res / "index.html").write_text("<html></html>", encoding="utf-8")
    assert rc.resident_bundle_present(addon) is False  # an index without the page's entry script is not a build
    (res / "assets" / "resident-AbCd1234.js").write_text("r();\n", encoding="utf-8")
    assert rc.resident_bundle_present(addon) is True
    assert rc.shipped_source_maps(addon) == []
    (res / "assets" / "resident-AbCd1234.js.map").write_text("{}", encoding="utf-8")
    assert rc.shipped_source_maps(addon) == ["www-resident/assets/resident-AbCd1234.js.map"]
    ignore = (ROOT / "smplwise_vms" / ".dockerignore").read_text(encoding="utf-8").split()
    assert "www-resident/**/*.map" in ignore
    paths = rc.stamp_input_paths(ROOT)
    assert "frontend/resident.html" in paths and "frontend/vite.resident.config.ts" in paths
    monkeypatch.setenv("SW_RESULTS_DIR", str(tmp_path / "no-results-here"))
    names = [c["name"] for c in rc.run_checks(ROOT)["checks"]]
    assert "residents' page bundle present in the add-on (www-resident)" in names
    assert "no debug source map shipped in the add-on (www, www-public, www-resident)" in names


def test_the_checkout_ships_no_map():
    assert rc.shipped_source_maps(ROOT / "smplwise_vms") == []


def test_build_addon_moves_the_maps_out():
    pkg = json.loads((ROOT / "frontend" / "package.json").read_text(encoding="utf-8"))
    script = pkg["scripts"]["build:addon"]
    # after both Vite builds (GATE-TRUST-2540 appends the build stamp as the very last step, see test_release_build_stamp_2540.py)
    assert "&& node scripts/sourcemaps-archive.mjs" in script
    assert script.index("node scripts/sourcemaps-archive.mjs") > script.rindex("vite build")
    assert (ROOT / "frontend" / "scripts" / "sourcemaps-archive.mjs").exists()
    ignore = (ROOT / "smplwise_vms" / ".dockerignore").read_text(encoding="utf-8").split()
    assert "www/**/*.map" in ignore and "www-public/**/*.map" in ignore


# ---- design-debt ratchet

def test_comments_are_not_counted_and_defined_tokens_are_fine(tmp_path):
    root = _tree(tmp_path, {"screens/a.ts": CLEAN, "design/tokens.css": TOKENS})
    t = dr.totals(dr.scan(root))
    assert t == {m: 0 for m in dr.METRICS}, t


def test_each_metric_counts(tmp_path):
    bad = """export const s = css`.a { color: #ff0000; background: rgba(0,0,0,.4); width: 12px; overflow-y: auto;
      color: var(--sw-nowhere); border: var(--sw-text); }`;
    export const t = html`<select></select><table></table><input type="checkbox"><div role="switch"></div>`;
    export function go() { if (window.confirm('x')) return; const ok = confirm('y'); }
    class K { confirm() { return 1; } }
    """
    root = _tree(tmp_path, {"screens/a.ts": bad, "design/tokens.css": TOKENS + ".x { color: #abc; width: 3px; }"})
    t = dr.totals(dr.scan(root))
    assert t == {"color-literal": 2, "px-literal": 1, "undefined-token": 1, "native-dialog": 2, "native-select": 1,
                 "native-table": 1, "hand-switch": 2, "scroll-container": 1, "option-old-mark": 0, "option-half-marked": 0}, t


def test_the_shared_primitives_are_exempt(tmp_path):
    root = _tree(tmp_path, {"components/sw-table.ts": "html`<table></table>`", "components/sw-toggle.ts": "html`<div role=\"switch\"></div>`"})
    t = dr.totals(dr.scan(root))
    assert t["native-table"] == 0 and t["hand-switch"] == 0


def test_the_owner_kept_switches_are_not_counted(tmp_path):
    # HAND-SWITCH-2480 (owner N12): the home `.hsw` and the settings row switch stay; any other hand-built switch still counts
    kept = 'html`<button class="hsw" role="switch" aria-checked="true"><i></i></button><button type="button" class="sw" role="switch">x</button>`'
    other = 'html`<button type="button" class="sb" role="switch"></button><span class="sw" role="switch"></span><input type="checkbox">`'
    root = _tree(tmp_path, {"home/a.ts": kept, "screens/b.ts": other})
    per = dr.scan(root)
    assert per["hand-switch"] == {"screens/b.ts": 3}, per["hand-switch"]


def test_ratchet_fails_only_when_a_count_goes_up(tmp_path):
    root = _tree(tmp_path, {"screens/a.ts": "css`.a { width: 10px; height: 20px; }`", "design/tokens.css": TOKENS})
    counts, refused = dr.update(root, allow_raise=True)
    assert counts["px-literal"] == 2 and refused == []
    assert dr.check(root, base=None)["ok"]
    # down: still green, and it says the baseline may be lowered
    (root / "frontend" / "src" / "screens" / "a.ts").write_text("css`.a { width: 10px; }`", encoding="utf-8")
    res = dr.check(root, base=None)
    assert res["ok"] and res["down"] == ["px-literal"]
    # update lowers, never raises without --allow-raise
    assert dr.update(root, allow_raise=False)[0]["px-literal"] == 1
    (root / "frontend" / "src" / "screens" / "b.ts").write_text("css`.b { width: 1px; color: #123456; }`", encoding="utf-8")
    res = dr.check(root, base=None)
    assert not res["ok"] and set(res["up"]) == {"px-literal", "color-literal"}, res
    counts, refused = dr.update(root, allow_raise=False)
    assert counts["px-literal"] == 1 and set(refused) == {"px-literal", "color-literal"}
    assert not dr.check(root, base=None)["ok"]


def _list(options: str) -> str:
    # in an sw-field, as every list is written: a bare one is refused by native-select
    return "export const t = (h) => html`<sw-field><select @change=${(e) => h.set(e.target.value)}>" + options + "</select></sw-field>`;\n"


OLD_LIST = _list('<option value="" ?selected=${!h.x}>-</option>${h.all.map((o) => html`<option value=${`u:${o.id}`} ?selected=${o.id === h.x}>${o.name}</option>`)}')
LIVE_LIST = OLD_LIST.replace("?selected=${!h.x}", ".selected=${live(!h.x)}").replace("?selected=${o.id === h.x}", ".selected=${live(o.id === h.x)}")


def test_a_new_list_in_the_old_writing_is_refused_and_one_with_live_passes(tmp_path):
    """LIST-RATCHET-2850: an option picked by hand no longer follows `?selected`, so a new list sets the property against what it shows."""
    root = _tree(tmp_path, {"screens/a.ts": OLD_LIST})
    assert dr.update(root, allow_raise=True)[0]["option-old-mark"] == 2
    new = root / "frontend" / "src" / "screens" / "b.ts"
    new.write_text(LIVE_LIST, encoding="utf-8")
    assert dr.check(root, base=None)["ok"]
    new.write_text(OLD_LIST, encoding="utf-8")
    res = dr.check(root, base=None)
    assert not res["ok"] and res["up"] == ["option-old-mark"], res
    assert ".selected=${live(" in res["detail"]  # the failure says how to write it
    # an option that is built away from its list counts too, wherever its attribute stands
    new.write_text("export const o = (x, on) => html`<option value=${on(() => x > 1)} ?selected=${x > 2}></option>`;", encoding="utf-8")
    assert dr.check(root, base=None)["up"] == ["option-old-mark"]


def test_a_list_with_only_some_options_marked_is_refused(tmp_path):
    root = _tree(tmp_path, {"screens/a.ts": LIVE_LIST})
    assert dr.update(root, allow_raise=True)[0]["option-half-marked"] == 0
    new = root / "frontend" / "src" / "screens" / "b.ts"
    for ok in (LIVE_LIST, _list('<option value="a">a</option><option value="selected">b</option>'), _list('<option value="" selected>-</option><option .selected=${live(h.x)}>b</option>')):
        new.write_text(ok, encoding="utf-8")
        assert dr.check(root, base=None)["ok"], ok
    new.write_text(LIVE_LIST.replace(" .selected=${live(!h.x)}", ""), encoding="utf-8")
    res = dr.check(root, base=None)
    assert res["up"] == ["option-half-marked"] and ".selected=${live(" in res["detail"], res


def test_ratchet_names_the_changed_file(tmp_path):
    root = _tree(tmp_path, {"screens/a.ts": "css`.a { width: 10px; }`"})

    def git(*a):
        subprocess.run(["git", "-C", str(root), *a], check=True, capture_output=True)
    git("init", "-q", "-b", "main")
    git("-c", "user.email=t@t", "-c", "user.name=t", "add", "-A")
    dr.update(root, allow_raise=True)
    git("add", "-A")
    git("-c", "user.email=t@t", "-c", "user.name=t", "commit", "-qm", "base")
    git("branch", "base")
    (root / "frontend" / "src" / "screens" / "a.ts").write_text("css`.a { width: 10px; height: 4px; }`", encoding="utf-8")
    res = dr.check(root, base="base")
    assert not res["ok"]
    assert res["where"]["px-literal"] == [{"file": "screens/a.ts", "base": 1, "now": 2}]


def test_no_frontend_is_not_applicable_and_a_missing_baseline_fails(tmp_path):
    assert dr.check(tmp_path, base=None)["ok"]
    root = _tree(tmp_path, {"screens/a.ts": CLEAN})
    assert not dr.check(root, base=None)["ok"]


def test_the_checkout_is_at_or_below_its_baseline():
    res = rc.design_ratchet(ROOT)
    assert res["ok"], res["detail"]
