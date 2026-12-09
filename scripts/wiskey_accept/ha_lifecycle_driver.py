#!/usr/bin/env python3
"""One Home Assistant lifecycle phase for install_removal_check.py (WISKEY-HA-ACCEPT-2600). Runs INSIDE the sandbox, with the
Python of a throwaway Home Assistant virtualenv, on a synthetic config directory. Stdlib + Home Assistant only; HA is imported
inside the functions, so this file also loads without HA (the PC self-test uses its pure helpers).

    python ha_lifecycle_driver.py --phase boot|baseline|install|after_restart --config DIR --domain D --out FILE.json
                                  [--flow FLOW.json] [--settle-s 15] [--drain-timeout-s 120] [--load-timeout-s 120]

  boot           start, settle, stop (the first start writes HA's own first-run files; not compared)
  baseline       start, settle, snapshot "baseline", stop
  install        start, add the integration through its config flow (FLOW.json), wait for LOADED, settle, snapshot
                 "installed", remove the config entry, drain the background tasks, snapshot "removed", stop
  after_restart  start (the integration's files are gone by then), settle, snapshot "after_restart", stop

FLOW.json (operator-supplied, never from the package): {"source": "user", "data": {...} (optional, the init data),
"steps": [{"user_input": {...}}, {"next_step_id": "..."}, ...]}. A form without a supplied step is submitted empty only when
it has no required field; otherwise the phase fails with the form's step id and field names (no guessing).

The snapshot (JSON) lists everything the checklist asks about: config entries, entity registry (+ HA's own deleted-entity
records), device registry (+ deleted-device records), live entity-platform entities, states, services, loaded components,
hass.data keys, and the runtime: asyncio tasks (HA's tracked + background + all loop tasks), loop timers, ready callbacks,
bus listeners, threads, imported modules. A runtime item belongs to the integration when any code object reachable from it
(callback, coroutine chain, HassJob target, partial, bound method, class) was defined in <config>/custom_components/<domain>
or in a module named custom_components.<domain>. The counts of every inspected kind are recorded ("which handles were
checked"). Exit codes: 0 phase done (the JSON says what happened), 1 phase failed (the JSON carries the error), 64 usage.
"""
import argparse
import asyncio
import functools
import json
import os
import sys
import threading
import time
import traceback
import types

MAX_ITEMS = 2000


# --- ownership (pure; unit-tested on the PC) ------------------------------------------------------------------------------
class Owner:
    """Decides whether a code object / module name belongs to the integration under test."""

    def __init__(self, config_dir, domain):
        self.domain = domain
        self.module = f"custom_components.{domain}"
        base = os.path.join(config_dir, "custom_components", domain)
        self.roots = {os.path.normcase(os.path.abspath(base)), os.path.normcase(os.path.realpath(base))}

    def file(self, path):
        if not isinstance(path, str) or not path:
            return False
        p = os.path.normcase(os.path.abspath(path))
        return any(p == r or p.startswith(r + os.sep) for r in self.roots)

    def module_name(self, name):
        return isinstance(name, str) and (name == self.module or name.startswith(self.module + "."))


def _ga(obj, name):
    """getattr that never raises (inspection only)."""
    try:
        return getattr(obj, name, None)
    except Exception:  # noqa: BLE001
        return None


def code_origins(obj, depth=4, _seen=None):
    """(filenames, module names) of the code reachable from a callable / coroutine / handle / tuple. Never calls anything
    except Task.get_coro()."""
    files, mods = set(), set()
    seen = _seen if _seen is not None else set()
    if obj is None or depth < 0 or id(obj) in seen:
        return files, mods
    seen.add(id(obj))

    def more(o):
        f, m = code_origins(o, depth - 1, seen)
        files.update(f)
        mods.update(m)

    if isinstance(obj, (str, bytes, int, float, bool, dict, set, frozenset)):
        return files, mods
    if isinstance(obj, (tuple, list)):
        for x in list(obj)[:8]:
            more(x)
        return files, mods
    code = _ga(obj, "__code__")
    if isinstance(code, types.CodeType):
        files.add(code.co_filename)
    for attr in ("cr_code", "gi_code", "ag_code"):
        c = _ga(obj, attr)
        if isinstance(c, types.CodeType):
            files.add(c.co_filename)
    for attr in ("cr_frame", "gi_frame", "ag_frame"):
        fr = _ga(obj, attr)
        while fr is not None:
            files.add(fr.f_code.co_filename)
            fr = fr.f_back
    for attr in ("cr_await", "gi_yieldfrom", "ag_await"):
        nxt = _ga(obj, attr)
        if nxt is not None:
            more(nxt)
    if isinstance(obj, type):
        mods.add(obj.__module__)
        return files, mods
    mod = _ga(obj, "__module__")
    if isinstance(mod, str):
        mods.add(mod)
    if isinstance(obj, functools.partial):
        more(obj.func)
        more(obj.args)
        for v in list((obj.keywords or {}).values())[:8]:
            more(v)
    if isinstance(obj, types.MethodType):
        more(obj.__func__)
        more(type(obj.__self__))
    if not isinstance(obj, (types.FunctionType, types.BuiltinFunctionType, types.CoroutineType, types.GeneratorType,
                            types.MethodType, functools.partial)):
        cls = type(obj)
        if cls.__module__ != "builtins":
            mods.add(cls.__module__)
        # HassJob.target, asyncio handles (_callback/_args), Thread._target, wrapped callables
        for attr in ("target", "_target", "_callback", "__wrapped__", "func", "_args"):
            v = _ga(obj, attr)
            if v is not None and v is not obj:
                more(v)
        if isinstance(obj, asyncio.Future) and callable(_ga(obj, "get_coro")):
            try:
                more(obj.get_coro())
            except Exception:  # noqa: BLE001 - inspection only
                pass
    return files, mods


def owned(owner, obj):
    files, mods = code_origins(obj)
    return any(owner.file(f) for f in files) or any(owner.module_name(m) for m in mods)


def describe(obj):
    try:
        r = repr(obj)
    except Exception:  # noqa: BLE001
        r = f"<{type(obj).__name__}>"
    return r[:300]


# --- the snapshot ---------------------------------------------------------------------------------------------------------
def _enum(v):
    return getattr(v, "value", v)


def _listener_objects(listeners):
    """Flatten HA's bus listener table (its shape changes between releases) into the stored objects."""
    out = []
    for event_type, rows in (listeners or {}).items():
        for row in list(rows or [])[:MAX_ITEMS]:
            out.append((str(event_type), row))
    return out


def runtime(hass, owner, loop):
    """The runtime inspection: what is still scheduled / running and belongs to the integration."""
    checked = {}
    found = []

    def add(kind, obj, name=None):
        found.append({"kind": kind, "name": (name or describe(obj))[:300]})

    tasks = set()
    for attr in ("_tasks", "_background_tasks"):
        tasks |= set(getattr(hass, attr, set()) or set())
    tasks |= set(asyncio.all_tasks(loop))
    me = asyncio.current_task(loop)
    tasks.discard(me)
    checked["asyncio_tasks"] = len(tasks)
    for t in tasks:
        if not t.done() and owned(owner, t):
            add("task", t, f"task {t.get_name()}: {describe(t.get_coro())}")
    timers = [h for h in list(getattr(loop, "_scheduled", []) or []) if not h.cancelled()]
    checked["loop_timers"] = len(timers)
    for h in timers:
        if owned(owner, h):
            add("timer", h)
    ready = [h for h in list(getattr(loop, "_ready", []) or []) if not h.cancelled()]
    checked["loop_ready_callbacks"] = len(ready)
    for h in ready:
        if owned(owner, h):
            add("ready_callback", h)
    rows = _listener_objects(getattr(hass.bus, "_listeners", None))
    checked["bus_listeners"] = len(rows)
    for event_type, row in rows:
        if owned(owner, row):
            add("bus_listener", row, f"listener on {event_type}: {describe(row)}")
    threads = [t for t in threading.enumerate() if t is not threading.current_thread()]
    checked["threads"] = len(threads)
    for t in threads:
        if t.is_alive() and (owned(owner, getattr(t, "_target", None)) or owned(owner, type(t)) or owner.domain in t.name):
            add("thread", t, f"thread {t.name}")
    keys = list(getattr(hass, "data", {}).keys())
    checked["hass_data_keys"] = len(keys)
    for k in keys:
        if str(k) == owner.domain or str(k).startswith(owner.domain + "_") or str(k).startswith(owner.domain + "."):
            add("hass_data", k, f"hass.data[{str(k)[:80]!r}]")
    mods = sorted(m for m in list(sys.modules) if owner.module_name(m))
    checked["modules"] = len(sys.modules)
    return {"checked": checked, "owned": found[:MAX_ITEMS], "modules": mods[:MAX_ITEMS]}


def snapshot(hass, owner, loop, phase):
    from homeassistant.helpers import device_registry as dr
    from homeassistant.helpers import entity_registry as er

    snap = {"phase": phase, "time": time.time()}
    snap["config_entries"] = [{"entry_id": e.entry_id, "domain": e.domain, "title": str(e.title)[:200],
                               "state": str(_enum(e.state)), "source": str(e.source),
                               "reason": str(getattr(e, "reason", "") or "")[:300]}
                              for e in hass.config_entries.async_entries()]
    ent = er.async_get(hass)
    snap["entities"] = [{"entity_id": e.entity_id, "platform": e.platform, "config_entry_id": e.config_entry_id,
                         "device_id": e.device_id, "unique_id": str(e.unique_id)[:200]}
                        for e in list(ent.entities.values())[:MAX_ITEMS]]
    snap["deleted_entities"] = [{"entity_id": getattr(e, "entity_id", None), "platform": getattr(e, "platform", None),
                                 "config_entry_id": getattr(e, "config_entry_id", None),
                                 "unique_id": str(getattr(e, "unique_id", ""))[:200]}
                                for e in list(getattr(ent, "deleted_entities", {}).values())[:MAX_ITEMS]]
    dev = dr.async_get(hass)
    snap["devices"] = [{"id": d.id, "identifiers": sorted([list(map(str, i)) for i in d.identifiers]),
                        "config_entries": sorted(d.config_entries), "name": str(d.name)[:200]}
                       for d in list(dev.devices.values())[:MAX_ITEMS]]
    snap["deleted_devices"] = [{"id": getattr(d, "id", None),
                                "identifiers": sorted([list(map(str, i)) for i in getattr(d, "identifiers", set())]),
                                "config_entries": sorted(getattr(d, "config_entries", set()) or [])}
                               for d in list(getattr(dev, "deleted_devices", {}).values())[:MAX_ITEMS]]
    live = []
    try:
        from homeassistant.helpers.entity_platform import async_get_platforms
        for p in async_get_platforms(hass, owner.domain):
            live += list(getattr(p, "entities", {}).keys())
    except Exception as e:  # noqa: BLE001 - recorded, not fatal
        snap["live_entities_error"] = f"{type(e).__name__}: {e}"[:300]
    snap["live_entities"] = sorted(live)[:MAX_ITEMS]
    snap["states"] = sorted(s.entity_id for s in hass.states.async_all())[:MAX_ITEMS * 5]
    snap["services"] = {d: sorted(v) for d, v in hass.services.async_services().items()}
    snap["components"] = sorted(hass.config.components)
    snap["runtime"] = runtime(hass, owner, loop)
    return snap


# --- the config flow ------------------------------------------------------------------------------------------------------
def _schema_fields(result):
    schema = result.get("data_schema")
    fields = []
    for k in list(getattr(schema, "schema", {}) or {}):
        req = type(k).__name__ == "Required"
        fields.append({"name": str(getattr(k, "schema", k)), "required": req})
    return fields


async def run_flow(hass, domain, flow):
    source = flow.get("source", "user")
    steps = list(flow.get("steps", []))
    log = []
    kwargs = {"context": {"source": source}}
    if "data" in flow:
        kwargs["data"] = flow["data"]
    result = await hass.config_entries.flow.async_init(domain, **kwargs)
    for _ in range(32):
        rtype = str(_enum(result.get("type")))
        log.append({"type": rtype, "step_id": result.get("step_id"), "reason": result.get("reason"),
                    "errors": result.get("errors")})
        if rtype == "create_entry":
            entry = result.get("result")
            return getattr(entry, "entry_id", None), log
        if rtype == "abort":
            raise RuntimeError(f"config flow aborted: {result.get('reason')}")
        if rtype == "menu":
            if not steps or "next_step_id" not in steps[0]:
                raise RuntimeError(f"config flow menu {result.get('step_id')} needs a next_step_id step in FLOW.json; "
                                   f"options {result.get('menu_options')}")
            result = await hass.config_entries.flow.async_configure(result["flow_id"], steps.pop(0))
            continue
        if rtype == "form":
            if steps:
                step = steps.pop(0)
                user_input = step.get("user_input", {}) if isinstance(step, dict) else {}
            else:
                fields = _schema_fields(result)
                if any(f["required"] for f in fields):
                    raise RuntimeError(f"config flow form {result.get('step_id')} needs input in FLOW.json: fields "
                                       + ", ".join(f["name"] + ("*" if f["required"] else "") for f in fields))
                user_input = {}
            result = await hass.config_entries.flow.async_configure(result["flow_id"], user_input)
            continue
        if rtype in ("external", "external_done", "progress", "progress_done", "show_progress", "show_progress_done"):
            await hass.async_block_till_done()
            result = await hass.config_entries.flow.async_configure(result["flow_id"])
            continue
        raise RuntimeError(f"config flow returned {rtype}")
    raise RuntimeError("config flow did not finish in 32 steps")


# --- the lifecycle --------------------------------------------------------------------------------------------------------
def _new_loop():
    try:
        from homeassistant import runner
        pol = getattr(runner, "HassEventLoopPolicy", None)
        if pol is not None:
            try:
                return pol(False).new_event_loop()
            except TypeError:
                return pol().new_event_loop()
    except Exception:  # noqa: BLE001 - fall back to the stdlib loop
        pass
    return asyncio.new_event_loop()


async def _block(hass, timeout, background):
    try:
        coro = hass.async_block_till_done(wait_background_tasks=background)
    except TypeError:
        coro = hass.async_block_till_done()
    try:
        await asyncio.wait_for(coro, timeout)
        return True
    except TimeoutError:
        return False


async def lifecycle(args, out):
    from homeassistant import bootstrap, runner
    from homeassistant.const import __version__ as ha_version

    owner = Owner(args.config, args.domain)
    loop = asyncio.get_running_loop()
    import dataclasses
    names = {f.name for f in dataclasses.fields(runner.RuntimeConfig)}
    kw = {"config_dir": args.config, "skip_pip": True}
    for k, v in (("log_no_color", True), ("recovery_mode", False), ("safe_mode", False)):
        if k in names:
            kw[k] = v
    out["ha_version"] = ha_version
    out["python"] = sys.version.split()[0]
    t0 = time.monotonic()
    hass = await bootstrap.async_setup_hass(runner.RuntimeConfig(**kw))
    if hass is None:
        raise RuntimeError("Home Assistant setup returned nothing (configuration error)")
    if getattr(hass.config, "recovery_mode", False) or getattr(hass.config, "safe_mode", False):
        raise RuntimeError("Home Assistant started in recovery mode")
    await hass.async_start()
    out["start_seconds"] = round(time.monotonic() - t0, 1)
    try:
        await _block(hass, args.load_timeout_s, False)
        await asyncio.sleep(args.settle_s)
        try:
            from homeassistant import loader
            custom = await loader.async_get_custom_components(hass)
            out["custom_integrations"] = sorted(custom)
            if args.domain in custom:
                i = custom[args.domain]
                out["integration"] = {"domain": args.domain, "version": str(getattr(i, "version", "")),
                                      "path": str(getattr(i, "file_path", ""))}
        except Exception as e:  # noqa: BLE001
            out["custom_integrations_error"] = f"{type(e).__name__}: {e}"[:300]
        if args.phase in ("baseline", "after_restart"):
            out["snapshots"][args.phase] = snapshot(hass, owner, loop, args.phase)
        if args.phase == "install":
            flow = {}
            if args.flow:
                with open(args.flow, encoding="utf-8") as fh:
                    flow = json.load(fh)
            entry_id, flog = await run_flow(hass, args.domain, flow)
            out["flow"] = flog
            out["entry_id"] = entry_id
            entry = hass.config_entries.async_get_entry(entry_id) if entry_id else None
            deadline = time.monotonic() + args.load_timeout_s
            while entry is not None and str(_enum(entry.state)) not in ("loaded", "setup_error", "setup_retry",
                                                                         "migration_error", "failed_unload") \
                    and time.monotonic() < deadline:
                await asyncio.sleep(0.5)
            out["entry_state_after_setup"] = str(_enum(entry.state)) if entry else None
            out["entry_reason"] = str(getattr(entry, "reason", "") or "")[:300] if entry else None
            await asyncio.sleep(args.settle_s)
            await _block(hass, args.drain_timeout_s, False)
            out["snapshots"]["installed"] = snapshot(hass, owner, loop, "installed")
            entries = [e.entry_id for e in hass.config_entries.async_entries(args.domain)]
            removed = []
            for eid in entries:
                r = await hass.config_entries.async_remove(eid)
                removed.append({"entry_id": eid, "result": describe(r)})
            out["removal"] = removed
            out["drained"] = await _block(hass, args.drain_timeout_s, True)
            await asyncio.sleep(2)
            out["drained_again"] = await _block(hass, args.drain_timeout_s, True)
            out["snapshots"]["removed"] = snapshot(hass, owner, loop, "removed")
    finally:
        t1 = time.monotonic()
        try:
            await asyncio.wait_for(hass.async_stop(), args.drain_timeout_s + 60)
        except TypeError:
            await hass.async_stop(0)
        out["stop_seconds"] = round(time.monotonic() - t1, 1)


def parse_args(argv):
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--phase", required=True, choices=["boot", "baseline", "install", "after_restart"])
    ap.add_argument("--config", required=True)
    ap.add_argument("--domain", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--flow")
    ap.add_argument("--settle-s", type=float, default=15.0)
    ap.add_argument("--drain-timeout-s", type=float, default=120.0)
    ap.add_argument("--load-timeout-s", type=float, default=120.0)
    a = ap.parse_args(argv)
    a.config = os.path.abspath(a.config)
    return a


def main(argv=None):
    a = parse_args(argv)
    out = {"driver": "ha_lifecycle_driver", "phase": a.phase, "domain": a.domain, "config": a.config, "snapshots": {},
           "ok": False}
    loop = _new_loop()
    asyncio.set_event_loop(loop)
    rc = 0
    try:
        loop.run_until_complete(lifecycle(a, out))
        out["ok"] = True
    except BaseException as e:  # noqa: BLE001 - every failure is reported in the JSON
        out["error"] = f"{type(e).__name__}: {e}"[:2000]
        out["traceback"] = traceback.format_exc()[-6000:]
        rc = 1
    finally:
        try:
            loop.run_until_complete(loop.shutdown_asyncgens())
        except Exception:  # noqa: BLE001
            pass
        loop.close()
    tmp = a.out + ".tmp"
    with open(tmp, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=1, sort_keys=True, default=str)
    os.replace(tmp, a.out)
    print(f"ha_lifecycle_driver: phase {a.phase} {'ok' if rc == 0 else 'FAILED: ' + out.get('error', '')}", flush=True)
    return rc


if __name__ == "__main__":
    sys.exit(main())
