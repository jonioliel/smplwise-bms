"""TENANTS-ANDROID-2690: repository checks of the residents' Android app (docs/changes/CR-TENANTS-2690.md 10.2-10.5, 13 "Android app";
docs/security/TENANTS_RESIDENT_GATE.md section 9, T7, T9, T16).

The app itself is tested by JVM unit tests under mobile/android-shell/app/src/testResident (run by Gradle). These checks hold what a
JVM test cannot see: the two flavors and their source sets, the manifest, the signing configuration that reads the owner's key from the
environment only, that no key is ever in the repository, and that the app's constants are the server's and the page's. Plus the
building hand-off experiment's tool (an address in the APK signing block). No real package and no key anywhere: every package here is
a small zip made in the test."""
from __future__ import annotations

import importlib.util
import re
import struct
import subprocess
import zipfile
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[3]
SHELL = ROOT / "mobile" / "android-shell"
APP = SHELL / "app"
SRC = APP / "src"
GRADLE = APP / "build.gradle.kts"
RES_PKG = SRC / "resident" / "java" / "com" / "smplwise" / "resident"
MAIN_PKG = SRC / "main" / "java" / "com" / "smplwise" / "arx" / "app"
OPERATOR_ONLY = ("ServersActivity", "ServerStore", "ServerCheck", "DeepLinks", "DeviceKey", "BridgeScript", "WebActivity", "AppLock",
                 "LockedActivity", "SiteForget", "ServersGesture", "ArxApplication")


def _text(p: Path) -> str:
    return p.read_text(encoding="utf-8")


def _kotlin(dirpath: Path) -> dict[str, str]:
    return {p.name: _text(p) for p in sorted(dirpath.rglob("*.kt"))}


def _code(src: str) -> str:
    """Kotlin source without its comments (block and line comments; strings are left as they are)."""
    return re.sub(r"//[^\n]*", "", re.sub(r"/\*.*?\*/", "", src, flags=re.S))


def _kotlin_const(name: str, source: str) -> str:
    m = re.search(rf'const val {name}\s*=\s*"((?:[^"\\]|\\.)*)"', source)
    assert m, f"{name} not found"
    return m.group(1).encode("utf-8").decode("unicode_escape") if "\\u" in m.group(1) else m.group(1)


def _kotlin_regex(name: str, source: str) -> str:
    m = re.search(rf'val {name}\s*=\s*Regex\("((?:[^"\\]|\\.)*)"\)', source)
    assert m, f"{name} not found"
    return m.group(1).replace("\\\\", "\\")


# ================================================================ flavors and source sets

def test_two_flavors_with_their_own_application_ids():
    from smplwise.services.tenants import app_release

    g = _text(GRADLE)
    assert 'flavorDimensions += "audience"' in g
    op = g[g.index('create("operator")'):g.index('create("resident")')]
    res = g[g.index('create("resident")'):]
    assert 'applicationId = "com.smplwise.arx.app"' in op
    assert f'applicationId = "{app_release.APPLICATION_ID}"' in res[:800]
    # the default config no longer names an application id: each flavor carries its own
    default = g[g.index("defaultConfig {"):g.index("}", g.index("defaultConfig {"))]
    assert "applicationId" not in default


def test_the_shared_source_set_holds_only_generic_code():
    names = sorted(p.name for p in MAIN_PKG.glob("*.kt"))
    assert names == ["ServerUrls.kt", "ShellPolicies.kt", "WebPolicy.kt"]
    for name, src in _kotlin(SRC / "main").items():
        code = _code(src)
        for op in OPERATOR_ONLY:
            assert not re.search(rf"\b{op}\b", code), (name, op)
        assert "import android." not in code, name  # pure: runs as a JVM test in both flavors
    res = SRC / "main" / "res"
    assert sorted(p.relative_to(res).as_posix() for p in res.rglob("*") if p.is_file()) == [
        "xml/backup_rules.xml", "xml/data_extraction_rules.xml", "xml/network_security_config.xml"]
    manifest = _text(SRC / "main" / "AndroidManifest.xml")
    assert "<activity" not in manifest and "RECORD_AUDIO" not in manifest and 'android:allowBackup="false"' in manifest


def test_the_operator_code_lives_in_the_operator_source_set():
    op = SRC / "operator" / "java" / "com" / "smplwise" / "arx" / "app"
    for name in ("ServersActivity.kt", "ServerStore.kt", "ServerCheck.kt", "DeepLinks.kt", "DeviceKey.kt", "BridgeScript.kt",
                 "WebActivity.kt", "AppLock.kt", "OperatorPolicies.kt"):
        assert (op / name).is_file(), name
    assert (SRC / "testOperator" / "java" / "com" / "smplwise" / "arx" / "app" / "XsecFollow297Test.kt").is_file()
    assert not (SRC / "test").exists() or not any((SRC / "test").rglob("*.kt"))


def test_the_resident_source_set_has_no_server_list_and_no_operator_code():
    files = _kotlin(SRC / "resident")
    assert files, "no residents' source set"
    for name, src in files.items():
        for op in OPERATOR_ONLY:
            assert not re.search(rf"\b{op}\b", _code(src)), (name, op)
        assert "arx://" not in src, name
        assert "addJavascriptInterface(" not in src, name
        assert "ServerUrls.normalize(" not in src or name == "ResidentOrigin.kt", name
    layouts = {p.name for p in (SRC / "resident" / "res").rglob("*.xml")}
    assert not {"activity_servers.xml", "item_server.xml", "dialog_server.xml", "dialog_offer.xml"} & layouts


def test_the_resident_manifest():
    m = _text(SRC / "resident" / "AndroidManifest.xml")
    download_page = _text(ROOT / "frontend" / "src" / "resident" / "download-page.ts")
    scheme = re.search(r"APP_SCHEME = '([^']+)'", download_page).group(1)
    assert scheme == "smplwise-resident"
    assert f'android:scheme="{scheme}"' in m and 'android:host="open"' in m
    assert "android.permission.REQUEST_INSTALL_PACKAGES" in m
    assert 'android:scheme="arx"' not in m
    for bad in ("RECORD_AUDIO", "READ_SMS", "RECEIVE_SMS", "BIND_ACCESSIBILITY_SERVICE", "BIND_NOTIFICATION_LISTENER_SERVICE",
                "READ_CONTACTS", "ACCESS_FINE_LOCATION", "CAMERA", "UPDATE_PACKAGES_WITHOUT_USER_ACTION", "QUERY_ALL_PACKAGES"):
        assert bad not in m, bad
    # exactly one exported component: the screen (launcher + the hand-off address)
    assert m.count('android:exported="true"') == 1
    assert 'android:label="${residentLabel}"' in m


def test_the_resident_flavor_has_its_own_icon_and_theme():
    res = SRC / "resident" / "res"
    assert (res / "mipmap-anydpi" / "ic_launcher.xml").is_file()
    assert (res / "values" / "themes.xml").is_file()
    assert (res / "values" / "strings.xml").is_file() and (res / "values-en" / "strings.xml").is_file()
    # every translatable string in both languages; a string marked translatable="false" (the app's name, owner answer Q61 of 16.12)
    # has one value for every language and is never repeated in values-en
    he = re.findall(r'<string name="([a-z_]+)">', _text(res / "values" / "strings.xml"))
    en = re.findall(r'<string name="([a-z_]+)">', _text(res / "values-en" / "strings.xml"))
    fixed = re.findall(r'<string name="([a-z_]+)" translatable="false">', _text(res / "values" / "strings.xml"))
    assert he and sorted(he) == sorted(en)
    assert not set(fixed) & set(re.findall(r'<string name="([a-z_]+)"', _text(res / "values-en" / "strings.xml")))


# ================================================================ signing: the owner's key, from the environment only

def test_release_signing_reads_the_residents_key_from_the_environment_only():
    g = _text(GRADLE)
    for var in ("RESIDENT_KEYSTORE_FILE", "RESIDENT_KEYSTORE_PASSWORD", "RESIDENT_KEY_ALIAS", "RESIDENT_KEY_PASSWORD"):
        assert f'System.getenv("{var}")' in g, var
    res_block = g[g.index("residentSigning"):]
    assert "keystore.properties" not in res_block[:600]
    # the release build type itself signs nothing: each flavor brings its own key, so the operator key can never sign the residents' app
    types = g[g.index("buildTypes {"):]
    rel = types[types.index('getByName("release") {'):]
    rel = rel[:rel.index("\n        }\n")]
    assert "signingConfig" not in rel
    assert "checkResidentReleaseKey" in g and "guardsResidentRelease(" in g  # which builds: the next test
    assert "GradleException" in g



def _release_key_check(g: str) -> str:
    block = g[g.index('tasks.register("checkResidentReleaseKey")'):]
    return block[:block.index("\ntasks.matching")]


def test_the_sdk_debug_key_is_refused_by_its_fingerprint_not_its_name():
    """Security review 2026-12-16 L6: a renamed copy of the SDK debug key must not pass. The check compares the certificate's SHA-256
    with this machine's SDK debug certificate (read from its debug keystore at build time: it differs per machine, so it is never
    written into the repository), and with the operator app's; and once the owner's key exists, a pinned fingerprint is the only
    accepted one."""
    g = _text(GRADLE)
    check = _release_key_check(g)
    assert '"androiddebugkey"' not in check, "a refusal by alias name only"
    assert "fun sdkDebugCertSha256s()" in g and "debug.keystore" in g
    assert "fingerprint in sdkDebugCertSha256s()" in check
    assert "fingerprint == operatorCertSha256" in check
    # the positive pin: the owner's public fingerprint (gradle property residentCertSha256 or RESIDENT_CERT_SHA256), once set, is the
    # only certificate accepted
    assert 'findProperty("residentCertSha256")' in g and 'System.getenv("RESIDENT_CERT_SHA256")' in g
    assert "fingerprint != residentCertSha256" in check


def test_operator_only_libraries_stay_out_of_the_residents_package():
    """Security review 2026-12-16 L5: the biometric library adds USE_BIOMETRIC / USE_FINGERPRINT to the merged manifest and the
    splash screen is the operator app's: both are dependencies of the operator flavor only."""
    g = _text(GRADLE)
    deps = g[g.index("\ndependencies {"):]
    deps = deps[:deps.index("\n}\n")]
    for lib in ("androidx.biometric:biometric:", "androidx.core:core-splashscreen:"):
        line = next(l for l in deps.splitlines() if lib in l)
        assert line.strip().startswith('"operatorImplementation"('), line
    res = _kotlin(SRC / "resident")
    for name, src in res.items():
        assert "androidx.biometric" not in src and "splashscreen" not in src.lower(), name


def test_the_gate_page_policy_keeps_every_connection_on_the_gate():
    """Security review 2026-12-16 L1: the app's request rule cannot see WebSocket, WebRTC, DNS prefetch or the redirect hops of
    sub-resources (Android WebView never passes them through shouldInterceptRequest; an image's redirect hop - emulator run 2,
    follow-up review A-I4). For those the residents' app relies on the gate page's Content-Security-Policy, which every
    gate answer carries (public_http.final_headers): connections only to the gate itself, scripts only from the gate (no inline, no
    eval), no frames, no form posts elsewhere. A change here needs this row's review."""
    from smplwise.services.tickets import public_http

    directives = {d.split()[0]: d.split()[1:] for d in (x.strip() for x in public_http.CSP.split(";")) if d}
    assert directives["default-src"] == ["'none'"]
    assert directives["connect-src"] == ["'self'"]  # fetch, XHR, EventSource, WebSocket (same-origin ws/wss only)
    assert directives["script-src"] == ["'self'"]   # no 'unsafe-inline' / 'unsafe-eval': no injected script to open a socket
    assert "frame-src" not in directives and "child-src" not in directives and "worker-src" not in directives  # fall back: none / self
    assert directives["form-action"] == ["'none'"] and directives["base-uri"] == ["'none'"]
    for d, values in directives.items():
        for v in values:
            assert v not in ("*", "ws:", "wss:", "https:", "http:", "data:"), (d, v)
    gate = _text(ROOT / "smplwise_vms" / "backend" / "smplwise" / "services" / "tenants" / "gate_app.py")
    assert "headers = final_headers(" in gate


def test_the_screen_asks_before_binding_and_wipes_everything_when_moving():
    """Security review 2026-12-16 M1 / M2 / L1 / L2, as wired in the screen (the decisions themselves are JVM-tested: HandOffTest,
    SiteSwitchTest)."""
    act = _code(_text(RES_PKG / "ResidentActivity.kt"))
    assert "HandOff.decide(" in act
    assert "store.bind(" not in act.split("HandOff.decide(")[0]  # nothing is bound before the decision
    assert "SiteSwitch(" in act
    assert "deleteAllData()" in act and "deleteOrigin(" not in act
    assert "removeAllCookies(null)" not in act and "removeAllCookies {" in act
    assert "clearCache(true)" in act
    # no WebView without the service-worker hook either (L1): it is treated like an outdated WebView
    start = act[act.index("override fun onCreate"):act.index("override fun onNewIntent")]
    assert "SERVICE_WORKER_SHOULD_INTERCEPT_REQUEST" in start or "webViewUsable()" in start
    # the recents thumbnail does not show the resident's data (L2)
    assert "setRecentsScreenshotEnabled(false)" in act and "FLAG_SECURE" in act


def test_a_move_restarts_the_app_and_wipes_the_webview_folder_before_any_webview():
    """Lead decision 2026-12-16 (the M2 gap of emulator run 2): the move marks the new site as pending and restarts the app; the next
    start deletes the WebView's data folder before anything touches a WebView, and opens nothing when that fails (the logic is
    JVM-tested: MoveWipeTest, WebViewDataTest)."""
    act = _code(_text(RES_PKG / "ResidentActivity.kt"))
    start = act[act.index("override fun onCreate"):act.index("override fun onNewIntent")]
    assert ".atStart(" in start and "wipeForMove()" in start
    wipe = act[act.index("private fun wipeForMove("):]
    wipe = wipe[:wipe.index("\n    }\n")]
    # the WebView's folders, the old site's device key and the temporary files - nothing of a WebView itself
    assert "WebViewData.wipe(" in wipe and "HardwareKeys(this).reset()" in wipe and "Updater.wipe(" in wipe
    assert "webViewUsable" not in wipe and "CookieManager" not in wipe and "WebStorage" not in wipe
    before = start[:start.index(".atStart(")]
    for touch in ("webViewUsable()", "WebView", "CookieManager", "WebStorage", "arrive("):
        assert touch not in before, touch  # nothing of the WebView runs before the wipe in this process
    assert "webViewStarted = true" in start[start.index(".atStart("):]
    assert "MoveWipe.Start.WipeFailed" in start and "MoveWipe.Start.Restart" in start
    move = act[act.index("private fun switchSite"):act.index("private fun open(")]
    assert ".begin(" in move and "restartApp()" in move
    assert "store.bind(" not in move  # the new site is bound only after the wipe, at the next start
    restart = _code(_text(RES_PKG / "RestartActivity.kt"))
    assert "killProcess(" in restart and "FLAG_ACTIVITY_CLEAR_TASK" in restart
    # follow-up review A-M1: every other way into the screen honours a pending move too, and every WebView start is known
    def body(name: str) -> str:
        i = act.index(name)
        nxt = act.find("\n    private fun ", i + 1)
        nxt2 = act.find("\n    override fun ", i + 1)
        ends = [x for x in (nxt, nxt2) if x != -1]
        return act[i:min(ends)] if ends else act[i:]
    for entry in ("private fun arrive(", "private fun open(", "override fun onResume("):
        assert "entryBlocked()" in body(entry), entry
    gate = body("private fun entryBlocked(")
    assert ".atEntry(" in gate and "restartApp(" in gate
    for touch in ("private fun webViewUsable(", "private fun buildWebView(", "private fun userAgent("):
        assert "webViewStarted = true" in body(touch), touch
    # the move's completion clears any stored credential in the same write as the new binding
    store = _code(_text(RES_PKG / "ResidentStore.kt"))
    complete = store[store.index("override fun complete("):]
    complete = complete[:complete.index("return e.commit()")]
    assert "VAULT_PREFIX" in complete and "remove(" in complete
    # the host in the three dialogs is a left-to-right island (A-L4)
    assert act.count("HandOff.isolated(step.host)") == 3
    m = _text(SRC / "resident" / "AndroidManifest.xml")
    block = m[m.index('android:name="com.smplwise.resident.RestartActivity"'):]
    block = block[:block.index("/>")]
    assert 'android:exported="false"' in block and 'android:process=":restart"' in block
    assert m.count('android:exported="true"') == 1


def test_the_release_key_check_guards_every_non_debug_residents_build_and_needs_the_pin():
    """Follow-up review A-L5: the key check is not tied to one task name - every residents' build type except debug runs it (a build
    type added later too) - and a release needs the pinned certificate, except the very first one, with an explicit flag."""
    g = _text(GRADLE)
    assert 'it.name == "preResidentReleaseBuild"' not in g
    m = re.search(r'Regex\("(\^preResident[^"]+)"\)', g)
    assert m, "the residents' variant matcher"
    rx = re.compile(m.group(1).replace("\\\\", "\\"))
    guarded = [n for n in ("preResidentReleaseBuild", "preResidentBenchmarkReleaseBuild", "preResidentNonMinifiedReleaseBuild",
                           "preResidentDebugBuild", "preResidentDebugUnitTestBuild", "preResidentReleaseUnitTestBuild",
                           "preOperatorReleaseBuild") if rx.match(n)]
    fn = g[g.index("fun guardsResidentRelease("):]
    fn = fn[:fn.index("\n}\n")]
    assert '"Debug"' in fn and "UnitTest" in fn and "AndroidTest" in fn
    assert "preOperatorReleaseBuild" not in guarded
    assert {"preResidentReleaseBuild", "preResidentBenchmarkReleaseBuild"} <= set(guarded)
    assert "tasks.matching { guardsResidentRelease(it.name) }" in g
    check = g[g.index('tasks.register("checkResidentReleaseKey")'):]
    assert "residentFirstRelease" in check and "residentCertSha256.isEmpty()" in check
    guide = _text(ROOT / "docs" / "operations" / "RESIDENT_APP_HE.md")
    assert "-PresidentFirstRelease=true" in guide


def test_the_operations_guide_never_shows_the_key_password():
    """Security review 2026-12-16 L7: the password is read masked and the key variables are removed at the end."""
    guide = _text(ROOT / "docs" / "operations" / "RESIDENT_APP_HE.md")
    for line in guide.splitlines():
        if "RESIDENT_KEYSTORE_PASSWORD" in line and "Read-Host" in line:
            assert "-AsSecureString" in line or "-MaskInput" in line, line
    assert "Remove-Item Env:RESIDENT_*" in guide

def test_no_key_or_package_is_tracked():
    out = subprocess.run(["git", "-C", str(ROOT), "ls-files", "--", "*.jks", "*.keystore", "*.p12", "*.pfx", "*.pem", "*.apk", "*.aab",
                          "*.idsig", "keystore.properties", "*/keystore.properties"], capture_output=True, text=True, check=True)
    # TENANTS-RESIDENT-KEY-2730: the residents' package itself is the one exception - by exact path, with its description, and only while
    # the server's own check accepts it (the recorded certificate); every site builds the add-on from the public branch
    tracked = set(out.stdout.split())
    placed = "smplwise_vms/downloads/SmplWiseResident.apk"
    if placed in tracked:
        from smplwise.services.tenants import app_release

        assert app_release.status(ROOT / "smplwise_vms" / "downloads").problem is None
        tracked.discard(placed)
    assert tracked == set()
    ignore = _text(SHELL / ".gitignore")
    for pat in ("*.jks", "*.keystore", "*.p12", "*.apk", "keystore.properties"):
        assert pat in ignore.splitlines(), pat


# ================================================================ the app's constants are the server's and the page's

def test_protocol_constants_match_the_gate():
    from smplwise.services.tenants import gate_crypto, gate_pairing, gate_session
    from smplwise.services.tenants import settings_doc as sd

    proto = _text(RES_PKG / "GateProtocol.kt")
    origin = _text(RES_PKG / "ResidentOrigin.kt")
    assert _kotlin_const("SIGN_LABEL", proto) == gate_session.SIGN_LABEL
    assert _kotlin_const("CREDENTIAL_PREFIX", proto) == gate_crypto.CREDENTIAL_PREFIX
    label = _kotlin_const("DEVICE_LABEL", proto)
    assert gate_pairing.device_label(label) == label != gate_pairing.LABEL_OTHER
    assert _kotlin_regex("PREFIX", origin) == sd.GATE_PREFIX_RE.pattern
    assert re.search(r"\{(\d+)\}", _kotlin_regex("ATTEMPT", proto)).group(1) == str(gate_crypto.ATTEMPT_CHARS)


def test_the_link_shape_matches_the_download_page():
    page = _text(ROOT / "frontend" / "src" / "resident" / "download-page.ts")
    shape = re.search(r"LINK_SHAPE = /(.+)/;", page).group(1)
    assert _kotlin_regex("LINK", _text(RES_PKG / "ResidentOrigin.kt")) == shape


def test_the_bridge_is_the_pages_contract():
    bridge_ts = ROOT / "frontend" / "src" / "resident" / "bridge.ts"
    if not bridge_ts.is_file():
        pytest.skip("the residents' page (row PAGE) is not merged into this branch")
    ts = _text(bridge_ts)
    needed = re.findall(r"'([a-zA-Z]+)'", re.search(r"const NEEDED = \[([^\]]+)\]", ts).group(1))
    optional = re.findall(r"^\s+([a-zA-Z]+)\?\(", ts, re.M)
    kt = _text(RES_PKG / "BridgeProtocol.kt")
    methods = re.findall(r'"([a-zA-Z]+)"', re.search(r"val METHODS = listOf\(([^)]*)\)", kt).group(1))
    assert set(needed) | set(optional) == set(methods)
    assert _kotlin_const("OBJECT", kt) == re.search(r"\.ArxResidentApp", ts).group(0)[1:]


def test_the_package_file_route_matches_the_gate():
    gate = _text(ROOT / "smplwise_vms" / "backend" / "smplwise" / "services" / "tenants" / "gate_download.py")
    assert 'f"/{fam.switch.prefix}/app/file/{value}"' in gate
    assert '"/app/file/"' in _text(RES_PKG / "ResidentOrigin.kt")
    assert "MAX_BYTES = 200L * 1024 * 1024" in _text(RES_PKG / "UpdateCheck.kt")


# ================================================================ the building hand-off experiment (tool)

def _tool():
    path = SHELL / "tools" / "signing_block_hint.py"
    spec = importlib.util.spec_from_file_location("signing_block_hint", path)
    mod = importlib.util.module_from_spec(spec)
    assert spec.loader is not None
    spec.loader.exec_module(mod)
    return mod


def _fake_signed_zip(tmp: Path) -> bytes:
    """A zip with a v2-style signing block before its central directory (the bytes of the v2 pair are opaque here)."""
    zpath = tmp / "plain.zip"
    with zipfile.ZipFile(zpath, "w") as z:
        z.writestr("AndroidManifest.xml", b"\x03\x00manifest")
        z.writestr("classes.dex", b"dex\n035\x00" + bytes(64))
    data = zpath.read_bytes()
    eocd = data.rindex(b"PK\x05\x06")
    cd_off = struct.unpack_from("<I", data, eocd + 16)[0]
    v2 = b"V2-SIGNATURE-PAYLOAD" * 3
    pairs = struct.pack("<QI", 4 + len(v2), 0x7109871A) + v2
    size = len(pairs) + 8 + 16
    block = struct.pack("<Q", size) + pairs + struct.pack("<Q", size) + b"APK Sig Block 42"
    eocd_bytes = bytearray(data[eocd:])
    struct.pack_into("<I", eocd_bytes, 16, cd_off + len(block))
    return data[:cd_off] + block + data[cd_off:eocd] + bytes(eocd_bytes)


def test_the_hint_rides_in_the_signing_block_and_leaves_the_signed_parts_alone(tmp_path: Path):
    tool = _tool()
    apk = _fake_signed_zip(tmp_path)
    before = tool.signing_block(apk)
    assert before is not None and 0x7109871A in dict(before.pairs)
    hinted = tool.with_pair(apk, tool.HINT_ID, b"https://home.example.test/home#AbCdEfGhIjKlMnOpQrStUvWxYz012-_9")
    assert tool.read_pair(hinted, tool.HINT_ID) == b"https://home.example.test/home#AbCdEfGhIjKlMnOpQrStUvWxYz012-_9"
    after = tool.signing_block(hinted)
    # what scheme v2/v3 sign is unchanged: the zip entries before the block, the v2 pair, the central directory and the EOCD (but its
    # central-directory offset, which the verifier replaces with the block's start)
    assert hinted[:before.start] == apk[:before.start]
    assert dict(after.pairs)[0x7109871A] == dict(before.pairs)[0x7109871A]
    assert after.start == before.start
    assert tool.central_directory(hinted) == tool.central_directory(apk)
    (tmp_path / "hinted.apk").write_bytes(hinted)
    with zipfile.ZipFile(tmp_path / "hinted.apk") as z:
        assert sorted(z.namelist()) == ["AndroidManifest.xml", "classes.dex"]
    # replacing the hint keeps one pair; a second insert does not stack
    again = tool.with_pair(hinted, tool.HINT_ID, b"https://home.example.test/home#ZZZZEfGhIjKlMnOpQrStUvWxYz012-_9")
    assert [k for k, _ in tool.signing_block(again).pairs].count(tool.HINT_ID) == 1
    # but the file is a different file: its SHA-256 (the sidecar's and the update offer's) changes per building
    import hashlib
    assert hashlib.sha256(hinted).hexdigest() != hashlib.sha256(apk).hexdigest()


def test_the_hint_tool_refuses_a_package_without_a_signing_block(tmp_path: Path):
    tool = _tool()
    zpath = tmp_path / "plain.zip"
    with zipfile.ZipFile(zpath, "w") as z:
        z.writestr("a", b"b")
    assert tool.signing_block(zpath.read_bytes()) is None
    with pytest.raises(ValueError):
        tool.with_pair(zpath.read_bytes(), tool.HINT_ID, b"x")
