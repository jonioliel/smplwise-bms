"""scripts/fixture_job.py and its spec list (frontend/tests/fixtures/fixture_specs.json), shared with the release gate."""
from __future__ import annotations

import importlib.util
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]


def _load(name: str, rel: str):
    spec = importlib.util.spec_from_file_location(name, ROOT / rel)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


fj = _load("fixture_job", "scripts/fixture_job.py")
GROUPS = fj.load_specs()


def test_every_listed_spec_and_script_exists():
    for g in GROUPS.values():
        assert g["script"] is None or (ROOT / g["script"]).is_file()   # null: a mocked group, no backend (GATE-FIXTURE-LANE-2530)
        if g.get("seed"):
            assert (ROOT / g["seed"]).is_file()
        for name in g["specs"]:
            assert (ROOT / "frontend" / "tests" / name).is_file(), name


def test_a_spec_in_several_groups_runs_there_with_another_env():
    """GATE-FIXTURE-LANE-2530: a spec may sit in more than one group (evidence-nvrless-cameras-2412: modes b / a on one backend,
    d on the recorder fixture; the media spec per house) - but never twice with the same backend and env."""
    seen = {}
    for gname, g in GROUPS.items():
        for n in g["specs"]:
            key = (n, g["script"], json.dumps(fj.stages(g), sort_keys=True))
            assert key not in seen, f"{n}: groups {seen.get(key)} and {gname} run it identically"
            seen[key] = gname


def test_the_gate_and_the_job_agree():
    gate = _load("release_gate", "scripts/gate/release_gate.py")
    # CURVEDGATE-297: the two curved-wall specs joined the gate (same fake backend as the camera card); GATE-FIXTURE-LANE-2530: the
    # fixture lane - the specs every released gate used to skip, each with its own fixture backend (or none)
    expected = {"evidence-camera-card.spec.ts", "evidence-curved-walls.spec.ts", "evidence-curve-points.spec.ts",
                "evidence-floorstrip.spec.ts", "evidence-nvrless-cameras-2412.spec.ts", "devpolish-2331-shoot.spec.ts",
                "hand-switch-home-personal-2500-shots.spec.ts", "hand-switch-home-edit-2500-shots.spec.ts",
                # HOME-SCROLL-FIX-2530 question 1 = a (RELEASE-2530-TRAIN): the home screen's scroll is fixed, the spec joined the gate
                "evidence-home-screen.spec.ts",
                # STALE-FIXTURE-SPECS-2530: the media spec settled against the merged players server (both houses), the three WisKey
                # specs rewritten for the native people screen (CR-036 S7), the people spec's part 1 on the no-HA backend
                "evidence-media-players-live.spec.ts", "evidence-wiskey-people.spec.ts", "evidence-wiskey-editor.spec.ts",
                "evidence-wiskey-capture.spec.ts",
                # FIX-SECURITY2-2570 (deep review 2.57 SA2-05 c): the second factor, Arx-user and administrator-default specs (group arx);
                # CAL-MINE-SPECS-2580: -sessions (own users ofer / ron) and -remote (sturdy sign-out) joined: 5 of 5 green on the runner
                "evidence-arx-second-factor.spec.ts", "evidence-local-user-create-2438.spec.ts", "evidence-arx-admin-default.spec.ts",
                "evidence-arx-sessions.spec.ts", "evidence-arx-remote.spec.ts"}
    assert fj.gate_specs({k: GROUPS[k] for k in ("wiskey", "media_ma", "media_sonos", "no_ha")}) == {
        "evidence-media-players-live.spec.ts", "evidence-wiskey-people.spec.ts", "evidence-wiskey-editor.spec.ts", "evidence-wiskey-capture.spec.ts"}
    assert GROUPS["devices"]["specs"]["evidence-home-screen.spec.ts"]["gate"]
    assert gate.FIXTURE_SPECS == fj.gate_specs(GROUPS) == expected
    assert {n for g in gate.fixture_groups(ROOT / "frontend").values() for n in g["specs"]} == expected


def test_the_built_in_default_is_the_devices_fallback():
    """GATE-FIXTURE-LANE-2530: the engine reads the groups from the WORKTREE under test (fixture_groups), so the ~/ copy on the
    runner runs whatever groups the branch declares; the built-in FIXTURE_SPECS literal is only the fallback for a worktree without
    the JSON: the devices backend and its three original gate specs, all still "gate": true in the devices group."""
    import ast
    import re

    src = (ROOT / "scripts" / "gate" / "release_gate.py").read_text(encoding="utf-8")
    m = re.search(r"^FIXTURE_SPECS = (\{[^}]*\})", src, re.M)
    legacy = ast.literal_eval(m.group(1))
    devices = GROUPS["devices"]
    assert legacy <= {n for n, s in devices["specs"].items() if s.get("gate")}
    gate = _load("release_gate_fb", "scripts/gate/release_gate.py")
    assert gate.FIXTURE_DEFAULT_GROUP["script"] == devices["script"] and gate.FIXTURE_DEFAULT_GROUP["pw_env"] == devices["pw_env"]


def test_the_four_specs_are_covered():
    names = {n for g in GROUPS.values() for n in g["specs"]}
    assert {"evidence-arx-second-factor.spec.ts", "evidence-arx-sessions.spec.ts", "evidence-custom-roles.spec.ts", "evidence-plan-package.spec.ts"} <= names


def test_norm_accepts_paths_and_bare_names():
    assert fj.norm("frontend/tests/evidence-arx-sessions.spec.ts") == "evidence-arx-sessions.spec.ts"
    assert fj.norm("evidence-arx-sessions") == "evidence-arx-sessions.spec.ts"
    assert fj.norm("tests" + chr(92) + "x.spec.ts") == "x.spec.ts"


def test_plan_picks_groups_and_projects():
    todo, unknown = fj.plan(GROUPS, ["evidence-arx-second-factor"], [])
    assert unknown == [] and [g for g, _ in todo] == ["arx"]
    assert todo[0][1] == [(("desktop",), ["evidence-arx-second-factor.spec.ts"])]
    todo, _ = fj.plan(GROUPS, ["evidence-arx-second-factor.spec.ts"], ["mobile"])
    assert todo[0][1][0][0] == ("mobile",)
    todo, unknown = fj.plan(GROUPS, ["nope.spec.ts"], [])
    assert unknown == ["nope.spec.ts"] and todo == []
    allg, _ = fj.plan(GROUPS, [], [])
    assert {g for g, _ in allg} == set(GROUPS)


def test_free_ports_range_is_free():
    import socket

    p = fj.free_ports(2)
    for i in range(3):
        s = socket.socket()
        s.bind(("127.0.0.1", p + i))
        s.close()


def test_judge_refuses_all_skipped_and_failures():
    assert fj.judge(0, {"expected": 3, "skipped": 0, "unexpected": 0, "flaky": 0}) == "PASS"
    assert fj.judge(0, {"expected": 0, "skipped": 4, "unexpected": 0}).startswith("FAIL (nothing ran")
    assert fj.judge(1, {"expected": 2, "unexpected": 1}).startswith("FAIL")
    assert fj.judge(0, None).startswith("FAIL")
    assert json.dumps(fj.judge(0, {"expected": 1}))


# ---------------------------------------------------------------- GATE-FIXTURE-LANE-2530: the fixture lane


def test_placeholders_expand_the_same_in_the_job_and_the_gate():
    gate = _load("release_gate_ph", "scripts/gate/release_gate.py")
    for v in ("{port}", "http://127.0.0.1:{port+1}", "{port+10}/x/{port}", "{out}/shots", "plain", "1"):
        assert gate.fixture_expand(v, 4100, "/tmp/o") == fj.expand(v, 4100, "/tmp/o")
    assert fj.expand("http://127.0.0.1:{port+1}", 4100, "") == "http://127.0.0.1:4101"
    assert fj.expand("{out}", 1, "/a/b") == "/a/b"


def test_every_placeholder_in_the_json_is_known_and_the_ports_fit():
    import re

    for gname, g in GROUPS.items():
        for benv, penv in fj.stages(g):
            for v in list(benv.values()) + list(penv.values()):
                left = re.sub(r"\{port(\+\d+)?\}|\{out\}|\{data\}", "", str(v))   # {data}: the job alone, see NIGHTLY-SPECS-2850 below
                assert "{" not in left, f"{gname}: unknown placeholder in {v!r}"
                for n in re.findall(r"\{port\+(\d+)\}", str(v)):
                    assert int(n) <= int(g.get("extra_ports", 1)), f"{gname}: {v!r} is above its extra_ports"


def test_stages_merge_the_then_env_over_the_group():
    g = GROUPS["nvrless_cameras"]
    st = fj.stages(g)
    assert [b["SW_WEBRTC"] for b, _ in st] == ["1", "0"]
    assert [p["SW_EVID2412"] for _, p in st] == ["b", "a"] and all(p["SW_LIVE"] == "1" for _, p in st)
    gate = _load("release_gate_st", "scripts/gate/release_gate.py")
    assert gate.fixture_stages(g) == [tuple(x) for x in st]


def test_the_gate_runs_one_pool_job_per_fixture_group():
    gate = _load("release_gate_cls", "scripts/gate/release_gate.py")
    cls = gate.classify(ROOT / "frontend", "L")
    assert set(cls["fixture_groups"]) == {k for k, g in GROUPS.items() if any(s.get("gate") for s in g["specs"].values())}
    assert cls["fixture_groups"]["shots_home_edit"] == {"hand-switch-home-edit-2500-shots.spec.ts": ["desktop"]}
    # FIX-SECURITY2-2570 (SA2-05 c): the arx group joined the gate, desktop only
    # CAL-MINE-SPECS-2580: + sessions and remote
    assert cls["fixture_groups"]["arx"] == {n: ["desktop"] for n in ("evidence-arx-second-factor.spec.ts", "evidence-local-user-create-2438.spec.ts",
                                                                      "evidence-arx-admin-default.spec.ts", "evidence-arx-sessions.spec.ts",
                                                                      "evidence-arx-remote.spec.ts")}
    # STALE-FIXTURE-SPECS-2530: a spec in two groups runs in each with that group's projects (the people spec: wiskey on desktop, no_ha on
    # desktop + mobile)
    assert cls["fixture_groups"]["no_ha"] == {"evidence-wiskey-people.spec.ts": ["desktop", "mobile"]}
    assert cls["fixture_groups"]["wiskey"]["evidence-wiskey-people.spec.ts"] == ["desktop"]
    jobs = [j for j in gate.v2_jobs(cls, {}, "L", False) if j["kind"] == "fixture"]
    assert sorted(j["group"] for j in jobs) == sorted(cls["fixture_groups"])
    by = {j["group"]: j for j in jobs}
    assert by["shots_devpolish"]["workers"] == 1 and by["nvrless_recorder"]["workers"] == 2   # a backend + a browser weigh two slots
    assert by["nvrless_cameras"]["est"] > by["nvrless_recorder"]["est"]               # the `then` stage runs the spec again
    assert gate.classify(ROOT / "frontend", "M")["fixture_groups"] == {}              # below tier L no fixture group runs (as before)


def test_the_gate_falls_back_to_the_devices_group_without_the_json(tmp_path):
    gate = _load("release_gate_nojson", "scripts/gate/release_gate.py")
    got = gate.fixture_groups(tmp_path)
    assert list(got) == ["devices"] and set(got["devices"]["specs"]) == gate.FIXTURE_SPECS


def test_the_selection_keeps_only_the_selected_fixture_specs():
    gate = _load("release_gate_sel", "scripts/gate/release_gate.py")
    cls = gate.classify(ROOT / "frontend", "L")
    sel = {"frontend": {"selected": ["evidence-nvrless-cameras-2412.spec.ts"], "dropped": ["x"]}, "full": {}}
    out = gate.filter_classification(cls, sel)
    three = ["desktop", "tablet", "mobile"]
    assert out["fixture_groups"] == {"nvrless_cameras": {"evidence-nvrless-cameras-2412.spec.ts": three},
                                     "nvrless_recorder": {"evidence-nvrless-cameras-2412.spec.ts": three}}


def test_the_list_names_the_groups_without_a_backend(monkeypatch, capsys):
    monkeypatch.setattr(fj, "load_specs", lambda: GROUPS)
    assert fj.main(["--list"]) == 0
    listed = capsys.readouterr().out
    assert "shots_devpolish (no backend)" in listed and "wiskey frontend/tests/fixtures/wiskey_fake_ha.py" in listed


# ---------------------------------------------------------------- NIGHTLY-SPECS-2850: the specs that run only on request


def test_the_nightly_specs_are_never_in_a_gate():
    """The gate reads "gate" only; the keys and the placeholder that this job alone knows stay out of every group the gate runs."""
    gate = _load("release_gate_night", "scripts/gate/release_gate.py")
    night = fj.only(GROUPS, "nightly")
    assert sum(len(g["specs"]) for g in night.values()) == 16
    assert not {n for g in night.values() for n in g["specs"]} & fj.gate_specs(GROUPS)
    assert not set(night) & set(gate.fixture_groups(ROOT / "frontend"))
    for name, g in fj.only(GROUPS, "gate").items():
        assert not {"server", "script_args"} & set(g) and "{data}" not in json.dumps(g), name
    for g in night.values():   # one size each: a picture in three sizes is three times the night
        assert all(len(s["projects"]) == 1 and s["gate"] is False for s in g["specs"].values())


def test_the_data_folder_is_known_to_the_job_only():
    assert fj.expand("{data}/smplwise.db", 1, "/o", "/d") == "/d/smplwise.db"
    assert fj.expand_env({"A": "{port}", "B": "{data}/x", "C": "{out}"}, 7, "/o", "/d") == {"A": "7", "B": "/d/x", "C": "/o"}


def test_the_list_of_the_files_nobody_runs_only_gets_shorter():
    """frontend/scripts/on-request-rule.mjs reports a new one; a file that is gone or in a group is not on the list."""
    known = json.loads((ROOT / "frontend" / "tests" / "on-request-known.json").read_text(encoding="utf-8"))["files"]
    assert known == sorted(set(known)) and len(known) <= 109
    assert not [n for n in known if not (ROOT / "frontend" / "tests" / n).is_file()]
    assert not set(known) & {n for g in GROUPS.values() for n in g["specs"]}


def _main_with(monkeypatch, tmp_path, run_group, secs: str) -> int:
    (tmp_path / "dist").mkdir()
    (tmp_path / "dist" / "index.html").write_text("x", encoding="utf-8")
    monkeypatch.setattr(fj, "FE", tmp_path)
    monkeypatch.setattr(fj, "load_specs", lambda: GROUPS)
    monkeypatch.setattr(fj, "run_group", run_group)
    monkeypatch.setattr(fj.signal, "signal", lambda *_: None)
    monkeypatch.setattr(fj.tempfile, "mkdtemp", lambda **_: str(tmp_path))
    monkeypatch.setenv("FIXTURE_TOTAL_SECS", secs)
    return fj.main(["--nightly", "--no-build"])


def test_an_interrupted_run_ends_the_browsers_it_started(monkeypatch, tmp_path):
    stopped = []

    def cut(*_):
        fj.STARTED.append(4242)
        raise KeyboardInterrupt

    monkeypatch.setattr(fj, "STARTED", [])
    monkeypatch.setattr(fj, "stop_group", stopped.append)
    assert _main_with(monkeypatch, tmp_path, cut, "3000") == 1 and stopped == [4242]


def test_a_group_that_has_no_time_left_is_said_and_fails(monkeypatch, tmp_path, capsys):
    ran = []
    assert _main_with(monkeypatch, tmp_path, lambda name, *_: ran.append(name) or True, "0") == 1
    assert ran == [] and capsys.readouterr().out.count("FAIL (not run, out of time)") == 5
