#!/usr/bin/env python3
"""Self-test of install_removal_check.py (WISKEY-HA-ACCEPT-2600): hermetic, on a tiny SYNTHETIC signed package.

The package is built in a temp directory from a synthetic integration written here (no vendor code) with the Arx reference
builder, and signed with an ed25519 key GENERATED IN THE TEST (never the pinned key; the keys file handed to the check is a
temp file with that test key only). No network, no runner.

  python scripts/wiskey_accept/selftest_install_removal_check.py          (or: python -m pytest that file)

Needs Python 3.12+ with `cryptography` (the Arx verifier's only dependency). Two levels:
  - default (PC and Linux): the verifier path, refusals, the Arx-style extraction and uninstall, the analysis and the report,
    end to end with a FAKE Home Assistant driver (`--driver`, `--isolation none`): the verdict is TEST_* by design;
  - real Home Assistant (the runner, only when it is idle; the check's own busy guard still applies): the REAL driver
    starts Home Assistant on the synthetic integration (clean and leaky variants). Either WKA_REALHA_PYTHON=<python of a
    prebuilt HA 2026.11.1 venv>, or WKA_REALHA_BASE_PYTHON=<Python 3.14.10> + WKA_REALHA_WHEELHOUSE=<dir> +
    WKA_REALHA_LOCK=<lock[:lock]> (the check builds the venv offline itself, per run). WKA_REALHA_ISOLATION=landlock runs
    it in the sandbox (default: none; system-user needs a work root under the system-user layout and is not offered here).
    Skipped otherwise, with that reason.
"""
import asyncio
import functools
import hashlib
import io
import json
import os
import shutil
import stat
import sys
import tempfile
import unittest
import zipfile
from pathlib import Path, PurePosixPath

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import ha_lifecycle_driver as drv  # noqa: E402
import install_removal_check as irc  # noqa: E402

VERIFIER = irc.default_verifier()
SERVICE = HERE.parents[1] / "smplwise_vms" / "backend" / "smplwise" / "services" / "wiskey_package.py"
DOMAIN = "hikvision_intercom"
TEST_KEY_ID = "arx-selftest-key"
VERSION = "0.0.1-selftest.1"

# --- the synthetic integration (real Home Assistant code shape; its leaks are switched by fake_behaviour.json) ------------
SYN_INIT = '''"""Synthetic integration for the Arx install-removal self-test. Not vendor code."""
import asyncio
import json
import pathlib

from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.storage import Store

DOMAIN = "hikvision_intercom"
PLATFORMS = ["sensor"]
BEHAVIOUR = json.loads((pathlib.Path(__file__).parent / "fake_behaviour.json").read_text(encoding="utf-8"))


async def async_setup_entry(hass, entry):
    await Store(hass, 1, f"{DOMAIN}.{entry.entry_id}").async_save({"visits": []})
    hass.data.setdefault(DOMAIN, {})[entry.entry_id] = True

    async def _ping(call):
        return None

    hass.services.async_register(DOMAIN, "ping", _ping)

    async def _poll():
        while True:
            await asyncio.sleep(3600)

    if BEHAVIOUR.get("leak_task"):
        hass.loop.create_task(_poll())
    else:
        entry.async_create_background_task(hass, _poll(), f"{DOMAIN}-poll")
    if BEHAVIOUR.get("leak_entity"):
        er.async_get(hass).async_get_or_create("sensor", DOMAIN, "orphan-selftest-unique-id", suggested_object_id="orphan")
    if BEHAVIOUR.get("unattributed_file"):
        await hass.async_add_executor_job(_write_plain, hass.config.path(".storage", "visits_v2"))
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    return True


def _write_plain(path):
    with open(path, "w", encoding="utf-8") as fh:
        fh.write('{"rows": []}')


async def async_unload_entry(hass, entry):
    ok = await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
    if not BEHAVIOUR.get("leak_service"):
        hass.services.async_remove(DOMAIN, "ping")
    hass.data.get(DOMAIN, {}).pop(entry.entry_id, None)
    if not hass.data.get(DOMAIN):
        hass.data.pop(DOMAIN, None)
    return ok


async def async_remove_entry(hass, entry):
    if not BEHAVIOUR.get("leak_storage"):
        await Store(hass, 1, f"{DOMAIN}.{entry.entry_id}").async_remove()
'''

SYN_SENSOR = '''from homeassistant.components.sensor import SensorEntity
from homeassistant.helpers.device_registry import DeviceInfo

DOMAIN = "hikvision_intercom"


async def async_setup_entry(hass, entry, async_add_entities):
    async_add_entities([SyntheticStatus(entry)])


class SyntheticStatus(SensorEntity):
    _attr_has_entity_name = True
    _attr_name = "Status"
    _attr_should_poll = False

    def __init__(self, entry):
        self._attr_unique_id = f"{entry.entry_id}-status"
        self._attr_native_value = "idle"
        self._attr_device_info = DeviceInfo(identifiers={(DOMAIN, entry.entry_id)}, name="Synthetic station")
'''

SYN_FLOW = '''import voluptuous as vol
from homeassistant import config_entries

DOMAIN = "hikvision_intercom"


class SyntheticFlow(config_entries.ConfigFlow, domain=DOMAIN):
    VERSION = 1

    async def async_step_user(self, user_input=None):
        if user_input is None:
            return self.async_show_form(step_id="user", data_schema=vol.Schema({vol.Required("name"): str}))
        return self.async_create_entry(title=user_input["name"], data={"name": user_input["name"]})
'''

FLOW_JSON = {"source": "user", "steps": [{"user_input": {"name": "Synthetic station"}}]}

# --- a FAKE Home Assistant driver (same CLI and JSON as ha_lifecycle_driver.py; files instead of a real HA) ---------------
FAKE_DRIVER = r'''
import argparse, json, os, pathlib, sys, uuid
ap = argparse.ArgumentParser()
for k in ("--phase", "--config", "--domain", "--out", "--flow"):
    ap.add_argument(k)
ap.add_argument("--settle-s"); ap.add_argument("--drain-timeout-s"); ap.add_argument("--load-timeout-s")
a = ap.parse_args()
cfg = pathlib.Path(a.config); st = cfg / ".storage"; D = a.domain
out = {"driver": "fake", "phase": a.phase, "snapshots": {}, "ok": False, "ha_version": "2026.11.1", "python": "3.14.10"}

def jload(p, default):
    try:
        return json.loads(p.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return default

def jsave(p, doc):
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(doc), encoding="utf-8")

def reg():
    return (jload(st / "core.config_entries", {"data": {"entries": []}}),
            jload(st / "core.entity_registry", {"data": {"entities": [], "deleted_entities": []}}),
            jload(st / "core.device_registry", {"data": {"devices": [], "deleted_devices": []}}))

def snap(phase, services=None, owned=(), modules=(), live=(), states=()):
    ce, er, dr = reg()
    comps = ["homeassistant", "http", "sensor", "core"] + ([D] if phase == "installed" else [])
    return {"phase": phase, "config_entries": ce["data"]["entries"], "entities": er["data"]["entities"],
            "deleted_entities": er["data"]["deleted_entities"], "devices": dr["data"]["devices"],
            "deleted_devices": dr["data"]["deleted_devices"], "live_entities": list(live), "states": list(states),
            "services": dict({"homeassistant": ["restart", "stop"]}, **(services or {})), "components": comps,
            "runtime": {"checked": {"asyncio_tasks": 7, "loop_timers": 3, "bus_listeners": 20, "threads": 4,
                                    "hass_data_keys": 30, "loop_ready_callbacks": 0, "modules": 900},
                        "owned": list(owned), "modules": list(modules)}}

try:
    (cfg / "home-assistant.log").write_text(f"fake HA phase {a.phase}; mentions {D}\n", encoding="utf-8")
    if a.phase == "boot":
        jsave(st / "core.uuid", {"data": {"uuid": "0" * 32}})
        (cfg / ".HA_VERSION").write_text("2026.11.1", encoding="utf-8")
    elif a.phase == "baseline":
        for name, doc in zip(("core.config_entries", "core.entity_registry", "core.device_registry"), reg()):
            jsave(st / name, doc)
        jsave(st / "core.restore_state", {"data": []})
        out["snapshots"]["baseline"] = snap("baseline")
    elif a.phase == "install":
        comp = cfg / "custom_components" / D
        if not (comp / "manifest.json").is_file():
            raise RuntimeError(f"Integration {D} not found")
        beh = json.loads((comp / "fake_behaviour.json").read_text(encoding="utf-8"))
        flow = json.loads(pathlib.Path(a.flow).read_text(encoding="utf-8")) if a.flow else {}
        if not flow.get("steps"):
            raise RuntimeError("config flow form user needs input in FLOW.json: fields name*")
        if beh.get("fail_load"):
            out["entry_id"] = "e" * 26
            out["entry_state_after_setup"] = "setup_error"
            out["snapshots"]["installed"] = snap("installed")
            out["snapshots"]["removed"] = snap("removed")
            out["ok"] = True
            raise SystemExit(0)
        eid = "01SELFTESTENTRY000000000001"
        ent = {"entity_id": "sensor.synthetic_station_status", "platform": D, "config_entry_id": eid,
               "device_id": "dev0000000000000000000000000001", "unique_id": eid + "-status"}
        dev = {"id": "dev0000000000000000000000000001", "identifiers": [[D, eid]], "config_entries": [eid],
               "name": "Synthetic station"}
        ce, er, dr = reg()
        ce["data"]["entries"].append({"entry_id": eid, "domain": D, "title": "Synthetic station", "state": "loaded",
                                      "source": "user"})
        er["data"]["entities"].append(ent); dr["data"]["devices"].append(dev)
        for name, doc in zip(("core.config_entries", "core.entity_registry", "core.device_registry"), (ce, er, dr)):
            jsave(st / name, doc)
        jsave(st / f"{D}.{eid}", {"data": {"visits": []}})
        if beh.get("unattributed_file"):
            jsave(st / "visits_v2", {"rows": []})
        task = {"kind": "task", "name": f"task {D}-poll"}
        out.update({"entry_id": eid, "entry_state_after_setup": "loaded", "flow": [{"type": "form"}, {"type": "create_entry"}],
                    "integration": {"domain": D, "version": json.loads((comp / "manifest.json").read_text())["version"]}})
        out["snapshots"]["installed"] = snap("installed", {D: ["ping"]}, [task], [f"custom_components.{D}"],
                                             [ent["entity_id"]], [ent["entity_id"]])
        # removal
        ce["data"]["entries"] = [e for e in ce["data"]["entries"] if e["entry_id"] != eid]
        if not beh.get("leak_entity"):
            er["data"]["entities"] = []
            er["data"]["deleted_entities"].append(dict(ent, orphaned_timestamp=None))
        if not beh.get("leak_device"):
            dr["data"]["devices"] = []
            dr["data"]["deleted_devices"].append({"id": dev["id"], "identifiers": dev["identifiers"], "config_entries": []})
        for name, doc in zip(("core.config_entries", "core.entity_registry", "core.device_registry"), (ce, er, dr)):
            jsave(st / name, doc)
        if not beh.get("leak_storage"):
            (st / f"{D}.{eid}").unlink()
        out["removal"] = [{"entry_id": eid, "result": "{'require_restart': False}"}]
        out["drained"] = out["drained_again"] = True
        out["snapshots"]["removed"] = snap("removed", {D: ["ping"]} if beh.get("leak_service") else {},
                                           [task] if beh.get("leak_task") else [], [f"custom_components.{D}"])
    elif a.phase == "after_restart":
        mods = [f"custom_components.{D}"] if (cfg / "custom_components" / D).exists() else []
        out["snapshots"]["after_restart"] = snap("after_restart", modules=mods)
    out["ok"] = True
except SystemExit:
    pass
except Exception as e:
    out["error"] = f"{type(e).__name__}: {e}"
pathlib.Path(a.out).write_text(json.dumps(out), encoding="utf-8")
sys.exit(0 if out["ok"] else 1)
'''


def rmtree(p):
    def onerror(func, path, _exc):
        try:
            os.chmod(path, stat.S_IWRITE | stat.S_IREAD | stat.S_IEXEC)
            func(path)
        except OSError:
            pass
    shutil.rmtree(p, onerror=onerror)


@unittest.skipIf(VERIFIER is None, "the Arx verifier is not next to this file nor in the repository")
class Base(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        try:
            cls.pv = irc.load_verifier(VERIFIER)
        except ImportError as e:  # pragma: no cover
            raise unittest.SkipTest(f"verifier needs cryptography: {e}")
        from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
        cls.Ed = Ed25519PrivateKey
        cls.key = Ed25519PrivateKey.generate()          # a TEST key, generated here; never the pinned key

    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp(prefix="irc-selftest-"))
        self.addCleanup(rmtree, self.tmp)
        self.keys = self.tmp / "test-keys.json"
        self.keys.write_text(json.dumps({"keys": [{"key_id": TEST_KEY_ID,
                                                   "public_key": self.pv.public_key_b64(self.key.public_key())}]}),
                             encoding="utf-8")
        self.flow = self.tmp / "flow.json"
        self.flow.write_text(json.dumps(FLOW_JSON), encoding="utf-8")
        self.fake = self.tmp / "fake_driver.py"
        self.fake.write_text(FAKE_DRIVER, encoding="utf-8")

    def package(self, behaviour=None, *, key=None, key_id=TEST_KEY_ID, rollback_safe_to=VERSION, name="pkg"):
        src = self.tmp / name / DOMAIN
        src.mkdir(parents=True)
        (src / "manifest.json").write_text(json.dumps({
            "domain": DOMAIN, "name": "Synthetic intercom (Arx self-test)", "version": VERSION, "config_flow": True,
            "codeowners": [], "dependencies": [], "documentation": "https://example.invalid/arx-selftest",
            "iot_class": "local_push", "requirements": [], "integration_type": "hub"}, indent=2), encoding="utf-8")
        (src / "__init__.py").write_text(SYN_INIT, encoding="utf-8")
        (src / "sensor.py").write_text(SYN_SENSOR, encoding="utf-8")
        (src / "config_flow.py").write_text(SYN_FLOW, encoding="utf-8")
        (src / "fake_behaviour.json").write_text(json.dumps(behaviour or {}), encoding="utf-8")
        meta = {"channel": "lab", "git_sha": "a" * 40, "git_tag": f"v{VERSION}", "built_at": "2026-12-09T10:00:00Z",
                "ha_min": "2026.11.0", "ha_tested": ["2026.11.1"], "arx_min": "2.60.0", "bridge_min": "0.10.0",
                "rollback_safe_to": rollback_safe_to, "migrations": "none",
                "changelog": {"he": "חבילת בדיקה סינתטית", "en": "synthetic test package"},
                "acceptance": {"suite": "synthetic", "passed": 1, "failed": 0, "not_run": 0,
                               "report_sha256": hashlib.sha256(b"synthetic").hexdigest()},
                "key_id": key_id}
        fname, data = self.pv.build_package(src, meta, key or self.key)
        out = self.tmp / f"{name}-out"
        out.mkdir()
        (out / fname).write_bytes(data)
        return out / fname

    def run_check(self, pkg, *extra, flow=True, driver=True):
        work = self.tmp / "runs"
        args = [str(pkg), "--work-root", str(work), "--verifier", str(VERIFIER), "--test-keys", str(self.keys),
                "--key-id", TEST_KEY_ID, "--isolation", "none", "--insecure-no-isolation", "--allow-busy",
                "--ha-python", sys.executable, "--settle-s", "0", "--phase-timeout-min", "2"]
        if driver:
            args += ["--driver", str(self.fake)]
        if flow:
            args += ["--flow", str(self.flow)]
        rc = irc.main(args + list(extra))
        run = sorted(work.iterdir())[-1]
        res = json.loads((run / "result" / "RESULT.json").read_text(encoding="utf-8"))
        return rc, res, run


class TestVerification(Base):
    def test_clean_package_verifies_and_installs_the_arx_way(self):
        rc, res, run = self.run_check(self.package(), "--verify-only")
        self.assertEqual(rc, irc.EXIT_PASS)
        self.assertEqual(res["verdict"], "VERIFIED_NOT_RUN")
        self.assertTrue(res["package"]["ok"])
        self.assertTrue(res["verifier"]["test_key"])
        self.assertEqual(res["install"]["integrity"], "match")
        self.assertTrue(res["install"]["staging_used"].startswith(irc.STAGING_PREFIX))
        verify = (run / "result" / "VERIFY.txt").read_text(encoding="utf-8")
        self.assertIn("site: lab", verify)
        self.assertTrue(verify.rstrip().endswith("OK"))

    def _refused(self, pkg, code):
        rc, res, run = self.run_check(pkg)
        self.assertEqual(rc, irc.EXIT_REFUSED)
        self.assertEqual(res["verdict"], "REFUSED")
        self.assertIn(code, {f["code"] for f in res["package"]["findings"]})
        self.assertFalse((run / "box" / "config").exists(), "a refused package must never be installed")
        self.assertNotIn("phases", res)
        self.assertTrue((run / "result" / "VERIFY.txt").read_text(encoding="utf-8").rstrip().endswith("REFUSED"))

    def test_wrong_signing_key_is_refused(self):
        self._refused(self.package(key=self.Ed.generate()), "signature_bad")

    def test_unpinned_key_id_is_refused(self):
        self._refused(self.package(key_id="someone-else"), "unknown_key_id")

    def test_tampered_file_is_refused(self):
        pkg = self.package()
        buf = io.BytesIO()
        with zipfile.ZipFile(pkg) as zin, zipfile.ZipFile(buf, "w") as zout:
            for info in zin.infolist():
                body = zin.read(info)
                if info.filename.endswith("sensor.py"):
                    body = body.replace(b'"idle"', b'"evil"')
                zout.writestr(info, body, compress_type=zipfile.ZIP_DEFLATED)
        pkg.write_bytes(buf.getvalue())
        self._refused(pkg, "hash_mismatch")

    def test_empty_rollback_safe_to_is_refused_by_policy(self):
        self._refused(self.package(rollback_safe_to=""), "rollback_safe_to_empty")

    def test_the_real_pinned_key_must_be_pinned(self):
        bad = self.tmp / "no-keys.json"
        bad.write_text('{"keys": []}', encoding="utf-8")
        rc = irc.main([str(self.package()), "--work-root", str(self.tmp / "r2"), "--verifier", str(VERIFIER),
                       "--pinned-keys", str(bad), "--verify-only"])
        self.assertEqual(rc, irc.EXIT_ENV)

    def test_default_is_the_pinned_wiskey_key(self):
        a = irc.parse_args(["x.zip", "--work-root", "w"])
        self.assertEqual(a.key_id, "wiskey-2026-12")
        self.assertIsNone(a.test_keys)
        keys_file = Path(VERIFIER).with_name("wiskey_package_keys.json")
        self.assertIn("wiskey-2026-12", self.pv.load_pinned_keys(keys_file))


class TestEndToEndFakeHA(Base):
    def test_clean_removal(self):
        rc, res, run = self.run_check(self.package())
        self.assertEqual(res["verdict"], "TEST_PASS", res.get("reasons"))
        self.assertEqual(rc, irc.EXIT_PASS)
        for key in irc.ROW_ORDER:
            self.assertEqual(res["rows"][key]["result"], "PASS", (key, res["rows"][key]))
            self.assertTrue(res["rows"][key]["evidence"], key)
        self.assertEqual(res["install_check"]["result"], "PASS")
        self.assertEqual(res["install_check"]["entities_created"], ["sensor.synthetic_station_status"])
        self.assertTrue(res["uninstall"]["removed"])
        notes = res["rows"]["entities"]["after_restart"]["notes"]
        self.assertTrue(any("deleted-entity record" in n for n in notes))
        summary = (run / "result" / "SUMMARY.md").read_text(encoding="utf-8")
        for he, en in irc.ROW_TITLES.values():
            self.assertIn(he, summary)
            self.assertIn(en, summary)
        self.assertIn("TEST MODE", summary)
        for name, sha in res["evidence"].items():
            self.assertEqual(sha, irc.rva.sha256_file(run / "result" / name))
        self.assertTrue(res["package_unchanged"])
        self.assertFalse((run / "box" / "config" / "custom_components" / DOMAIN).exists())

    def test_storage_leak_fails_and_names_the_file_and_stage(self):
        rc, res, _run = self.run_check(self.package({"leak_storage": True}))
        self.assertEqual(rc, irc.EXIT_FAIL)
        self.assertEqual(res["verdict"], "FAIL")
        row = res["rows"]["storage"]
        self.assertEqual(row["result"], "FAIL")
        item = row["after_restart"]["items"][0]
        self.assertIn(f".storage/{DOMAIN}.", item["item"])
        self.assertEqual(item["created_in"], "install")

    def test_persisted_entity_and_device_fail(self):
        _rc, res, _run = self.run_check(self.package({"leak_entity": True, "leak_device": True}))
        self.assertEqual(res["rows"]["entities"]["result"], "FAIL")
        self.assertEqual(res["rows"]["devices"]["result"], "FAIL")
        self.assertEqual(res["verdict"], "FAIL")

    def test_runtime_only_leaks_clear_after_restart(self):
        _rc, res, _run = self.run_check(self.package({"leak_service": True, "leak_task": True}))
        self.assertEqual(res["rows"]["services"]["result"], "PASS_AFTER_RESTART")
        self.assertEqual(res["rows"]["background_tasks"]["result"], "PASS_AFTER_RESTART")
        self.assertEqual(res["verdict"], "TEST_PASS")

    def test_unattributed_file_needs_review(self):
        rc, res, _run = self.run_check(self.package({"unattributed_file": True}))
        self.assertEqual(res["rows"]["storage"]["result"], "REVIEW")
        self.assertEqual(res["verdict"], "REVIEW")
        self.assertEqual(rc, irc.EXIT_FAIL)

    def test_flow_without_input_fails_with_the_field_names(self):
        rc, res, _run = self.run_check(self.package(), flow=False)
        self.assertEqual(rc, irc.EXIT_FAIL)
        self.assertEqual(res["verdict"], "FAIL")
        self.assertIn("name*", " ".join(res["reasons"]))

    def test_integration_that_does_not_load_fails(self):
        _rc, res, _run = self.run_check(self.package({"fail_load": True}))
        self.assertEqual(res["install_check"]["result"], "FAIL")
        self.assertEqual(res["verdict"], "FAIL")


class TestPieces(unittest.TestCase):
    def test_staging_names_match_the_arx_installer(self):
        if not SERVICE.is_file():
            self.skipTest("Arx service file not in this checkout")
        text = SERVICE.read_text(encoding="utf-8")
        self.assertIn(f'STAGING_PREFIX = "{irc.STAGING_PREFIX}"', text)
        self.assertIn(f'OLD_PREFIX = "{irc.OLD_PREFIX}"', text)

    def test_registry_tombstones_are_not_storage_leftovers(self):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "core.entity_registry"
            p.write_text(json.dumps({"data": {"entities": [], "deleted_entities": [{"platform": DOMAIN}]}}),
                         encoding="utf-8")
            self.assertEqual(irc.scan_refs(p, {"d": DOMAIN}), [])
            p.write_text(json.dumps({"data": {"entities": [{"platform": DOMAIN}]}}), encoding="utf-8")
            self.assertEqual(irc.scan_refs(p, {"d": DOMAIN}), ["d"])

    def test_core_store_is_attributed_to_its_core_integration(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            (root / ".storage").mkdir()
            for n in ("repairs.issue_registry", "mystery"):
                (root / ".storage" / n).write_text("{}", encoding="utf-8")
            after = irc.file_snapshot(root)
            storage, code, un, core = irc.classify_files({".storage": {"t": "d", "size": 0}}, after, root,
                                                         {"d": DOMAIN}, DOMAIN, {"repairs"})
            self.assertEqual(storage, [])
            self.assertEqual(code, [])
            self.assertEqual(len(core), 1)
            self.assertEqual(len(un), 1)

    def test_lock_filter_drops_the_integrations_own_distribution(self):
        with tempfile.TemporaryDirectory() as d:
            lp = Path(d) / "lock.txt"
            lp.write_bytes(b"homeassistant==2026.11.1\nHikvision_Intercom==2.0.1\naiohttp==3.14.5\n")
            keep, dropped = irc.filtered_lock([lp], {DOMAIN})
            self.assertEqual(keep, ["homeassistant==2026.11.1", "aiohttp==3.14.5"])
            self.assertEqual(dropped, ["Hikvision_Intercom==2.0.1"])

    @unittest.skipUnless(hasattr(os, "symlink") and os.name == "posix", "symlinks: POSIX only")
    def test_read_only_mount_is_the_resolved_interpreter_only(self):
        with tempfile.TemporaryDirectory() as d:
            real = Path(d) / "uv" / "cpython-3.14.10" / "bin"
            real.mkdir(parents=True)
            (real / "python3.14").write_text("", encoding="utf-8")
            harness = Path(d) / "wiskey-accept" / "bin"
            harness.mkdir(parents=True)
            os.symlink(real / "python3.14", harness / "python3.14.10")
            dirs = irc.read_only_dirs(str(harness / "python3.14.10"), prebuilt=False)
            self.assertEqual(dirs, [(Path(d) / "uv" / "cpython-3.14.10").resolve()])
            venv = Path(d) / "ha-venv" / "bin"
            venv.mkdir(parents=True)
            os.symlink(real / "python3.14", venv / "python")
            dirs = irc.read_only_dirs(str(venv / "python"), prebuilt=True)
            self.assertIn(Path(d) / "ha-venv", dirs)
            self.assertNotIn(Path(d) / "wiskey-accept", dirs)

    def test_busy_guard_ignores_its_own_unit(self):
        listing = ("wkha-rm-outer.service loaded active running /usr/bin/python3 ...\n"
                   "wkha-rc21-outer.service loaded active running /usr/bin/python3 ...\n")
        own = "0::/user.slice/user-1000.slice/user@1000.service/app.slice/wkha-rm-outer.service\n"
        self.assertEqual(irc.foreign_units(listing, own), ["wkha-rc21-outer.service"])
        self.assertEqual(irc.foreign_units(listing, "0::/user.slice/session-3.scope\n"),
                         ["wkha-rm-outer.service", "wkha-rc21-outer.service"])

    def test_row_result(self):
        self.assertEqual(irc.row_result([], []), "PASS")
        self.assertEqual(irc.row_result(["x"], []), "PASS_AFTER_RESTART")
        self.assertEqual(irc.row_result([], ["x"]), "FAIL")
        self.assertEqual(irc.row_result([], None), "NOT_RUN")

    def test_driver_ownership_of_callbacks_tasks_and_timers(self):
        with tempfile.TemporaryDirectory() as d:
            comp = Path(d) / "custom_components" / DOMAIN
            comp.mkdir(parents=True)
            fn = str(comp / "worker.py")
            ns = {}
            exec(compile("import asyncio\n"
                         "def cb(*a):\n    return None\n"
                         "async def poll():\n    await asyncio.sleep(3600)\n"
                         "class Thing:\n    def m(self):\n        return None\n", fn, "exec"), ns)
            owner = drv.Owner(d, DOMAIN)
            self.assertTrue(drv.owned(owner, ns["cb"]))
            self.assertTrue(drv.owned(owner, functools.partial(ns["cb"], 1)))
            self.assertTrue(drv.owned(owner, ns["Thing"]().m))
            self.assertTrue(drv.owned(owner, (None, ns["cb"])))
            self.assertFalse(drv.owned(owner, json.dumps))
            self.assertFalse(drv.owned(owner, functools.partial(print, 1)))
            self.assertTrue(owner.module_name(f"custom_components.{DOMAIN}.sensor"))
            self.assertFalse(owner.module_name(f"custom_components.{DOMAIN}x"))
            loop = asyncio.new_event_loop()
            try:
                h = loop.call_later(100, ns["cb"])
                self.assertTrue(drv.owned(owner, h))
                h.cancel()
                task = loop.create_task(ns["poll"]())
                loop.run_until_complete(asyncio.sleep(0))
                self.assertTrue(drv.owned(owner, task))
                task.cancel()
                try:
                    loop.run_until_complete(task)
                except asyncio.CancelledError:
                    pass
                other = loop.create_task(asyncio.sleep(3600))
                loop.run_until_complete(asyncio.sleep(0))
                self.assertFalse(drv.owned(owner, other))
                other.cancel()
                try:
                    loop.run_until_complete(other)
                except asyncio.CancelledError:
                    pass
            finally:
                loop.close()

    def test_system_user_phase_command(self):
        argv = irc.rva.build_command("system-user", ["py", "driver.py"], unit="wkha-rm-x-install", run_dir=PurePosixPath("/srv/b"),
                                     memory_max="4G", swap_max="0", timeout_s=900, ro=[PurePosixPath("/py")],
                                     rw=[PurePosixPath("/srv/b")], net="no-low-ports", env={"HOME": "/srv/b/home"},
                                     python_for_sandbox="/usr/bin/python3", system_user="wiskeyrun")
        text = " ".join(argv)
        for want in ("--uid=wiskeyrun", "ProtectHome=tmpfs", "ProtectSystem=strict", "NoNewPrivileges=yes",
                     "IPAddressDeny=any", "RestrictSUIDSGID=yes", "BindReadOnlyPaths=/py"):
            self.assertIn(want, text)


REAL_HA = os.environ.get("WKA_REALHA_PYTHON") or os.environ.get("WKA_REALHA_BASE_PYTHON")


@unittest.skipUnless(REAL_HA, "real Home Assistant: set WKA_REALHA_PYTHON (a prebuilt HA venv) or WKA_REALHA_BASE_PYTHON + "
                              "WKA_REALHA_WHEELHOUSE + WKA_REALHA_LOCK (runner, idle only)")
class TestRealHomeAssistant(Base):
    def real(self, behaviour):
        iso = os.environ.get("WKA_REALHA_ISOLATION", "none")
        work = self.tmp / "runs"
        args = [str(self.package(behaviour)), "--work-root", str(work), "--verifier", str(VERIFIER),
                "--test-keys", str(self.keys), "--key-id", TEST_KEY_ID,
                "--flow", str(self.flow), "--settle-s", "3", "--isolation", iso]
        if os.environ.get("WKA_REALHA_PYTHON"):
            args += ["--ha-python", os.environ["WKA_REALHA_PYTHON"]]
        else:
            args += ["--python", os.environ["WKA_REALHA_BASE_PYTHON"], "--wheelhouse", os.environ["WKA_REALHA_WHEELHOUSE"]]
            for lp in os.environ["WKA_REALHA_LOCK"].split(os.pathsep):
                args += ["--lock", lp]
        if iso == "none":
            args.append("--insecure-no-isolation")
        irc.main(args)                                  # no --allow-busy: the check's own runner guard applies
        run = sorted(work.iterdir())[-1]
        res = json.loads((run / "result" / "RESULT.json").read_text(encoding="utf-8"))
        if res["verdict"] == "NOT_RUN":
            self.skipTest("NOT_RUN: " + "; ".join(res["reasons"]))
        print(f"\nreal HA {behaviour}: {res['verdict']} rows "
              + ", ".join(f"{k}={res['rows'][k]['result']}" for k in irc.ROW_ORDER if res.get("rows")))
        return res

    def test_clean(self):
        res = self.real({})
        self.assertEqual(res["verdict"], "TEST_PASS", res.get("reasons"))
        self.assertEqual(res["install_check"]["entry_state"], "loaded")
        self.assertIn("sensor.synthetic_station_status", res["install_check"]["entities_created"])

    def test_leaky(self):
        res = self.real({"leak_storage": True, "leak_entity": True, "leak_service": True, "leak_task": True})
        self.assertEqual(res["verdict"], "FAIL")
        self.assertEqual(res["rows"]["storage"]["result"], "FAIL")
        self.assertEqual(res["rows"]["entities"]["result"], "FAIL")
        self.assertIn(res["rows"]["services"]["result"], ("PASS_AFTER_RESTART",))
        self.assertIn(res["rows"]["background_tasks"]["result"], ("PASS_AFTER_RESTART", "FAIL"))


if __name__ == "__main__":
    unittest.main(verbosity=2)
