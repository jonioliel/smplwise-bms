"""CAPMAP-295: the disabled Arx-side DTO9 map of the card-capture lease (services/wiskey_capture_map.py). FAKES ONLY - WisKey's synthetic
two-layer vectors with their PUBLIC test key, the real bridge receiver modules loaded without Home Assistant (bridge_loader), a recording
port. Nothing reaches a network, WisKey, Home Assistant, a station, a reader or a door."""
from __future__ import annotations

import dataclasses
import hashlib
import json
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Mapping

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent))
import bridge_loader  # noqa: E402

from smplwise.errors import ApiError  # noqa: E402
from smplwise.routers import access_control  # noqa: E402
from smplwise.services import capture_lease as cl  # noqa: E402
from smplwise.services import lease_events as le  # noqa: E402
from smplwise.services import wiskey_capture_direct as cd  # noqa: E402
from smplwise.services import wiskey_capture_map as cm  # noqa: E402
from smplwise.services.wiskey_capture_port import PortError  # noqa: E402

FIX = Path(__file__).resolve().parent / "fixtures" / "wiskey_vectors"
CAP = json.loads((FIX / "wiskey_capture_two_layer_vectors_v1.json").read_text(encoding="utf-8"))
ROWS = CAP["vectors"]
IDS = [str(r["id"]) for r in ROWS]
KEY = CAP["public_test_key"]
REPO = bridge_loader.REPO

bconst = bridge_loader.load("const")
bkeyset = bridge_loader.load("keyset")
blc = bridge_loader.load("lease_contract")

ANNOUNCED = frozenset({cd.EVENT_COMMAND, cd.REQUEST_COMMAND, "cards/capture_start"})


class RecordingPort:
    def __init__(self, answer: Mapping[str, Any] | None = None, error: PortError | None = None) -> None:
        self.calls: list[tuple[str, dict[str, Any], float]] = []
        self.answer = dict(answer or {"result": "host-answer"})
        self.error = error

    def call(self, command: str, parameters: Mapping[str, Any], *, timeout_s: float) -> Mapping[str, Any]:
        self.calls.append((command, dict(parameters), timeout_s))
        if self.error:
            raise self.error
        return self.answer


def _kind(row: dict[str, Any]) -> str:
    return cm.KIND_EVENT if row["service_kind"] == "event" else cm.KIND_REQUEST


def _mapped(port: RecordingPort, announced: Any = ANNOUNCED, on: bool = True) -> cm.MappedLeaseTransport:
    return cm.MappedLeaseTransport(cd.DirectLeaseTransport(port), lambda: announced, is_enabled=lambda: on)


def _send(t: cm.MappedLeaseTransport, row: dict[str, Any]) -> Any:
    text = row["signed_message_json"]
    if row["service_kind"] == "event":
        return t.event(None, text)
    return t.request(None, json.loads(text)["action"], text)


def _epoch(s: str) -> int:
    return int(datetime.strptime(s, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc).timestamp())


# ---------------------------------------------------------------- the flag and the honest state

def test_the_mapping_flag_is_off_in_this_build_and_cannot_be_on_without_macs_table():
    assert cm.MAPPING_ENABLED is False and cm.enabled() is False
    assert cm.confirmed() is True, "WK4ADOPT-295: Mac's reviewed table (W005_CAPTURE_MAP.json) fills every row"
    assert not cm.MAPPING_ENABLED or cm.confirmed(), "the flag may only be flipped together with Mac's reviewed table"
    assert cm.MAC_CODE == "924df3e9366c262c165fddf31d04dad5e9cb4ede"


def test_the_go_live_permit_and_the_lease_route_are_untouched():
    assert cl.GO_LIVE_PERMITTED is False and cl.MIN_BRIDGE_FOR_CAPTURE_LEASE is None
    src = (REPO / "smplwise_vms" / "backend" / "smplwise" / "services" / "wiskey_direct_join.py").read_text(encoding="utf-8")
    # WISKEY-OWNER26-297 (owner26 Q2 card): the map is wired into the direct join, but only while MAPPING_ENABLED (False in this build); the
    # direct path otherwise stays the plain DirectLeaseTransport (tests/test_wiskey_owner26_callers_297.py)
    assert "MappedWhenEnabled(direct, cm.MappedLeaseTransport(direct, announced), cm.enabled)" in src
    assert cm.MAPPING_ENABLED is False


def test_state_is_honest():
    s = cm.state(ANNOUNCED)
    assert s == {"state": "disabled", "receiver_symbol": cm.RECEIVER_SYMBOL, "mac_mapping": "REVIEWED",
                 "installation": "NOT_PERFORMED", "live": "NOT_MEASURED"}


def test_state_when_enabled_is_unsupported_without_the_announcement_and_unverified_with_it(monkeypatch):
    monkeypatch.setattr(cm, "MAPPING_ENABLED", True)
    assert cm.state(None)["state"] == "unsupported"
    assert cm.state({cd.EVENT_COMMAND})["state"] == "unsupported"
    assert cm.state(ANNOUNCED)["state"] == "mapped", "enabled only in this test: the reviewed table reads mapped"
    monkeypatch.setattr(cm, "MAP", tuple(dataclasses.replace(r, mac_symbol=None) if i == 0 else r for i, r in enumerate(cm.MAP)))
    assert cm.state(ANNOUNCED)["state"] == "mapped_unverified", "never 'mapped' while a row of Mac's column is empty"


# ---------------------------------------------------------------- the table

def test_the_table_covers_the_seven_actions_on_the_existing_commands_and_services():
    assert [r.action for r in cm.MAP] == list(le.ALL_ACTIONS)
    assert len(cm.MAP) == 7
    for r in cm.MAP:
        if r.action in le.EVENT_ACTIONS:
            assert (r.kind, r.direct_command, r.bridge_service) == ("event", cd.EVENT_COMMAND, "smplwise_bridge." + bconst.SERVICE_LEASE_EVENT)
        else:
            assert (r.kind, r.direct_command, r.bridge_service) == ("request", cd.REQUEST_COMMAND, "smplwise_bridge." + bconst.SERVICE_LEASE_REQUEST)
        assert r.receiver_symbol == cm.RECEIVER_SYMBOL
        symbol, (file, sha), keys = cm.MAC_TABLE[r.action]
        assert (r.mac_symbol, r.mac_file, r.mac_sha256, r.params_keys) == (symbol, file, sha, frozenset(keys)), "Mac's column, verbatim"
        assert blc.KIND_OF[r.action] == r.kind, "the receiver's own kind table agrees"


def test_the_receiver_symbol_exists_and_its_dto_has_exactly_the_nine_keys():
    path, symbol = cm.RECEIVER_SYMBOL.split(":")
    assert (REPO / path).is_file() and hasattr(blc, symbol)
    names = [s for s in blc.LeaseDTO.__slots__ if s != "__weakref__"]
    assert len(names) == 10  # actor id + display name collapse into one `actor` key in as_json()
    assert set(cm.DTO9_KEYS) == {"action", "actor", "station", "params", "request_id", "nonce", "issued_at", "expires_at", "body_sha256"}
    assert cm.WIRE_KEYS == blc.WIRE_KEYS


# The vectors file is WisKey's delivery, pinned byte-identical (test_wkcapwire_295), so its `source_files` hashes are never edited and
# WisKey cannot be asked to re-make vectors for every Arx change. A later revision of a source file is accepted only as a REVIEWED
# successor: (file, the hash it was made from, the new hash, why the behaviour the vectors pin is unchanged). Any further edit fails
# again until it is reviewed the same way; a change that does alter the pinned behaviour needs new vectors, not an entry here.
REVIEWED_SUCCESSORS: tuple[tuple[str, str, str, str], ...] = (
    ("smplwise_vms/backend/smplwise/services/ha_bridge.py",
     "db190dbed8b9b231d758a932abe917e0bf09a506c81bbb4088a1164466b2b52f",
     "6bc46f37912f95086ad881e6e86a61c9fbfe7404d806ced33291c0e9078868e3",
     "2.40.7 WXH4-EMERGENCY-REVOKE-2407: signing_key() and verify_message() gain a revoked-key gate in front of the unchanged code "
     "(_raw_signing_key is the old body verbatim); with no revocation recorded both take exactly the old path. The revoked state is new "
     "and outside these vectors (it is covered by the bridge-key revocation tests)."),
    ("smplwise_vms/backend/smplwise/services/trusted_caller.py",
     "8d6a09fecd3d3635d32383201615a94e3dd9b5bc4d85d56dda250acd3681b0aa",
     "b012e097481b84375215a3b5aab728bb0bbb31b7843ef169e788ce25c1f8e061",
     "CR-TIMEUTIL-2438 (review 04:F14), reviewed in CR-WAVE2-COMBINED-2439: the module's own iso() body "
     "(astimezone(utc).strftime('%Y-%m-%dT%H:%M:%SZ')) became the shared timeutil.iso_utc under the same name; that helper is "
     "astimezone(UTC).replace(microsecond=0).isoformat() with '+00:00' -> 'Z', the same text for every aware datetime the module "
     "signs (issued_at / expires_at, whole seconds). Nothing else in the file changed."),
    ("custom_components/smplwise_bridge/keyset.py",
     "3c55751c36110a39f3074c0c7f97d659fbf3c8e9626c610e2362eeb6dd11c3b4",
     "2a416d09a9a9c622f1e32762f5287f0a9652e8e610e30f992e0d8d3cbc4b7b43",
     "CR-BRIDGE-GAPS-2438 (review 05 P2-21, P3-07), reviewed in CR-WAVE2-COMBINED-2439: sign() with no key raises NoSigningKey, a "
     "ValueError subclass with the same text (was a plain ValueError); handle_control() (the key-rotation service) refuses a message "
     "carrying an answer's keys (reply_to / ok) as bad_format. verify() / _check(), the path lease_contract.validate takes for these "
     "vectors, is unchanged, and no vector message carries reply_to or ok."),
    ("smplwise_vms/backend/smplwise/services/ha_bridge.py",
     "6bc46f37912f95086ad881e6e86a61c9fbfe7404d806ced33291c0e9078868e3",
     "248bbfddeea0ec3716d2f0d4bf3c92c28f6cf717b597a5234c8280db1086ec02",
     "CR-BRIDGE-PREVERIFY-2440 (review 05:P2-02), reviewed in CR-W3-BE-COMBINED-2441: verify() gains a keyword-only `nonces` and "
     "verify_message() a keyword-only `screen_only` (default False). With the defaults `(nonces or bk.NONCES)` is bk.NONCES and every "
     "call passes nonces=None on, so the path is the old one statement for statement; screen_only=True (the pre-check on a read "
     "connection, before the write gate) is new and outside these vectors (test_bridge_preverify_2440). Nothing else changed."),
    ("custom_components/smplwise_bridge/keyset.py",
     "2a416d09a9a9c622f1e32762f5287f0a9652e8e610e30f992e0d8d3cbc4b7b43",
     "2193b0d7e40f3eb96649abceb20f1352583ef425b1de5091a630c74800344ccb",
     "CR-BRIDGE-COMMON-2440, reviewed in CR-W3-BE-COMBINED-2441: canonical() is imported from the bridge's _common.py under the same "
     "name instead of being defined here; the body is the same one line (json.dumps(body, sort_keys=True, separators=(',', ':'), "
     "ensure_ascii=False)). The `json` import went with it; nothing else changed."),
    ("custom_components/smplwise_bridge/lease_contract.py",
     "16b2e9eb91c46f7d9833525ab182df495d70cb84ba532ecede333712118d9a01",
     "66849119e4e2283639a96cc03832df1d53c91a384ddd224509c592fdab7b4514",
     "CR-BRIDGE-COMMON-2440, reviewed in CR-W3-BE-COMBINED-2441: _canonical is now the bridge's one _common.canonical (the same "
     "function object under the old name) instead of a local copy with the same one-line body; an import line was added. validate() "
     "and every stage it runs are unchanged."),
    ("smplwise_vms/backend/smplwise/services/ha_bridge.py",
     "248bbfddeea0ec3716d2f0d4bf3c92c28f6cf717b597a5234c8280db1086ec02",
     "58cfc9139623f4184e427950a0f03569db04c27ab18f1cdf9e8a25272a7caa74",
     "MFA-SECFIX-2500 (slice 3 finding 3), reviewed in RELEASE-2510-TRAIN: the ACTIONS row of alarm_control_panel.alarm_arm_custom_bypass "
     "gains grant='alarm.bypass' (+ a comment), so the generic device route asks for that grant at the entity (403 grant_required). "
     "Only the authorisation of that one route changed; the row's domain, service, label, expect and risk, every other row, the signing "
     "and verify paths and the capability projection these vectors pin are unchanged (the projection tests below pass)."),
    ("custom_components/smplwise_bridge/keyset.py",
     "2193b0d7e40f3eb96649abceb20f1352583ef425b1de5091a630c74800344ccb",
     "dddf12a30b36ced1e9ab2e434b7c6d2e737627bc2642e848af60b704fd4d040a",
     "WISKEY-BRIDGE-KEYSET-2520 (bridge 0.10.9): only the Persister changed - persist() runs under an asyncio lock (one save at a "
     "time) and records the saved high-water marks, saved_through(kid, ts) reads them, and control(msg) is the rotation service's "
     "write-ahead step moved from __init__.rotate unchanged. KeySet, sign(), verify() / _check(), the v1/v2 recipes and "
     "handle_control() - the path lease_contract.validate takes for these vectors - are byte-for-byte unchanged."),
    ("custom_components/smplwise_bridge/keyset.py",
     "dddf12a30b36ced1e9ab2e434b7c6d2e737627bc2642e848af60b704fd4d040a",
     "05d6458f4fc8843121c4a6d003191d825a17724f042ceddccb4c43021bb005c4",
     "BRIDGE-REPAIR-LEGACY-2520 (deep review 2.52 WB-02 / WB-07, bridge 0.10.9): KeySet.__init__'s K-02 re-pair rule also takes a "
     "retired state WITHOUT the pairing tag (the 2.11.0 - 2.14.0 store format) plus a code in the entry as a new pairing; "
     "Persister.clean_entry blanks only the retired code recognised by its saved tag; a new PairingFence class (the 'same pairing' "
     "gate of the bridge's own services) in front of KeySet.verify. A fresh KeySet (no stored state, the vectors' case) takes exactly "
     "the old path; sign(), verify() / _check(), the v1/v2 recipes and handle_control() are byte-for-byte unchanged."),
    ("custom_components/smplwise_bridge/keyset.py",
     "05d6458f4fc8843121c4a6d003191d825a17724f042ceddccb4c43021bb005c4",
     "78a444e622a6fdeb89d98ee3bfd592e550876f75588dddd96a2b9420e4a5247a",
     "LOWS-BRIDGE-GATE-2550 (deep review 2.52 WB-06, bridge 0.10.10): only the Persister changed - persist()'s body moved into "
     "_persist_held() (persist() takes the lock and calls it), control() holds that lock for snapshot + handle_control + save and sets "
     "dirty after a rollback; two docstring lines. KeySet, sign(), verify() / _check(), the v1/v2 recipes and handle_control() - the "
     "path lease_contract.validate takes for these vectors - are byte-for-byte unchanged."),
    ("smplwise_vms/backend/smplwise/services/ha_bridge.py",
     "58cfc9139623f4184e427950a0f03569db04c27ab18f1cdf9e8a25272a7caa74",
     "3a7ee1f8a6501407c9a28746f605817ab7b523659f198b16217698131a99f886",
     "I18N-RUNTIME-ERRORS-2520, reviewed in RELEASE-2520-TRAIN (lead decision Q3 = a): only the argument-check refusal texts of the "
     "generic device route changed - ten f-strings became tpl(...) with the same Hebrew (Hebrew output byte-identical; English via "
     "error_text_tpl_en.json) - and `from ..error_text import tpl` was added. The ACTIONS rows, the signing and verify paths and the "
     "capability projection these vectors pin are unchanged (git diff a7ba23483 33e121b63 -- services/ha_bridge.py)."),
    ("smplwise_vms/backend/smplwise/services/ha_bridge.py",
     "3a7ee1f8a6501407c9a28746f605817ab7b523659f198b16217698131a99f886",
     "c8b99b4514c70e7d9bde6366508761c6b3c64beb51b7c95f54482d681bacd8f6",
     "WA4-2580 (WA4-02), reviewed in RELEASE-2580-TRAIN gate run 3: ensure_pairing(regenerate=True) also calls "
     "wiskey_pairing.forget_probe() after the new secret is stored (WisKey's pairing verdict on the old key says nothing about the "
     "new one) - four added lines, a lazy import. The ACTIONS rows, the signing and verify paths and the capability projection these "
     "vectors pin are unchanged (git diff 33e121b63 a9043c1ee -- services/ha_bridge.py)."),
)


def test_the_receiver_source_is_the_one_the_vectors_were_made_from():
    successors = {(rel, old): new for rel, old, new, why in REVIEWED_SUCCESSORS if why.strip()}
    for rel, want in CAP["source_files"].items():
        accepted = {want}
        while (rel, want) in successors:
            want = successors[(rel, want)]
            accepted.add(want)
        got = hashlib.sha256((REPO / rel).read_bytes()).hexdigest()
        assert got == want, f"{rel} drifted from the vectors' provenance (accepted chain {sorted(accepted)}; review it into REVIEWED_SUCCESSORS)"


# ---------------------------------------------------------------- the projection equals the original DTO9 and the real receiver's DTO

@pytest.mark.parametrize("row", ROWS, ids=IDS)
def test_the_projection_reproduces_the_vectors_original_dto9(row):
    assert cm.project_dto9(row["signed_message_json"], _kind(row)) == row["original_dto9"]


@pytest.mark.parametrize("row", ROWS, ids=IDS)
def test_the_projection_equals_what_the_real_receiver_hands_on(row):
    """The bridge's own `lease_contract.validate` with its own KeySet on the PUBLIC test key, at the message's issue second."""
    text = row["signed_message_json"]
    issued = _epoch(json.loads(text)["issued_at"])
    ks = bkeyset.KeySet(KEY, now=lambda: float(issued))
    dto = blc.validate(_kind(row), {"signed_message_json": text}, ks, issued)
    assert dto.intact()
    assert dto.as_json() == cm.project_dto9(text, _kind(row)) == row["original_dto9"]


# ---------------------------------------------------------------- pre-flight refusals never reach the port

def test_disabled_mapping_is_unsupported_and_sends_nothing():
    port = RecordingPort()
    t = cm.MappedLeaseTransport(cd.DirectLeaseTransport(port), lambda: ANNOUNCED)  # the build default
    for row in ROWS:
        with pytest.raises(cm.CaptureUnsupported) as exc:
            _send(t, row)
        assert exc.value.reason == "mapping_disabled"
        assert exc.value.status == 503 and exc.value.code == cm.UNSUPPORTED_CODE
        assert exc.value.details == {"outcome": "not_sent", "state": "unsupported", "reason": "mapping_disabled"}
    assert port.calls == []


@pytest.mark.parametrize("announced", [None, "capture/lease_event", 42])
def test_an_unknown_announcement_is_unsupported(announced):
    port = RecordingPort()
    with pytest.raises(cm.CaptureUnsupported) as exc:
        _send(_mapped(port, announced), ROWS[0])
    assert exc.value.reason == "capabilities_unknown" and port.calls == []


def test_an_announcement_reader_that_fails_is_unsupported():
    port = RecordingPort()

    def boom() -> Any:
        raise RuntimeError("socket")

    t = cm.MappedLeaseTransport(cd.DirectLeaseTransport(port), boom, is_enabled=lambda: True)
    with pytest.raises(cm.CaptureUnsupported) as exc:
        _send(t, ROWS[0])
    assert exc.value.reason == "capabilities_unknown" and port.calls == []


@pytest.mark.parametrize("row", ROWS, ids=IDS)
def test_a_peer_that_does_not_announce_the_command_is_unsupported(row):
    port = RecordingPort()
    other = cd.REQUEST_COMMAND if row["service_kind"] == "event" else cd.EVENT_COMMAND
    with pytest.raises(cm.CaptureUnsupported) as exc:
        _send(_mapped(port, {other, "cards/capture_start"}), row)
    assert exc.value.reason == "command_not_announced" and port.calls == []


def _mutate(text: str, **change: Any) -> str:
    m = json.loads(text)
    for k, v in change.items():
        if v is None:
            m.pop(k, None)
        else:
            m[k] = v
    return json.dumps(m, separators=(",", ":"), ensure_ascii=False)


REQ = next(r for r in ROWS if r["service_kind"] == "request")
EVT = next(r for r in ROWS if r["service_kind"] == "event")


@pytest.mark.parametrize("text,reason", [
    ("", "not_text"),
    ("x" * (le.MAX_MESSAGE_BYTES + 1), "message_too_large"),
    ("{not json", "invalid_json"),
    ('{"a":1,"a":2}', "duplicate_key"),
    ('{"a":NaN}', "invalid_json"),
    ('{"a":1.5}', "invalid_json"),
    ("[1,2]", "not_an_object"),
    (_mutate(REQ["signed_message_json"], kid="k1"), "unknown_field"),
    (_mutate(REQ["signed_message_json"], sig=None), "missing_field"),
    (_mutate(REQ["signed_message_json"], protocol="wiskey-capture-lease-v2"), "wrong_protocol"),
    (_mutate(REQ["signed_message_json"], action="door_open"), "wrong_action"),
    (_mutate(REQ["signed_message_json"], actor="someone"), "wrong_type"),
])
def test_a_text_that_cannot_become_dto9_never_leaves(text, reason):
    port = RecordingPort()
    with pytest.raises(cm.CaptureProjectionError) as exc:
        _mapped(port).request(None, json.loads(REQ["signed_message_json"])["action"], text)
    assert exc.value.reason == reason and exc.value.details["outcome"] == "not_sent"
    assert port.calls == []


def test_an_event_text_on_the_request_command_and_vice_versa_is_refused():
    port = RecordingPort()
    with pytest.raises(cm.CaptureProjectionError) as exc:
        _mapped(port).event(None, REQ["signed_message_json"])
    assert exc.value.reason == "kind_mismatch"
    action = json.loads(REQ["signed_message_json"])["action"]
    with pytest.raises(cm.CaptureProjectionError) as exc:
        _mapped(port).request(None, action, EVT["signed_message_json"])
    assert exc.value.reason == "kind_mismatch"
    assert port.calls == []


def test_a_request_whose_text_names_another_action_is_refused():
    port = RecordingPort()
    wire_action = json.loads(REQ["signed_message_json"])["action"]
    other = next(a for a in cl.LEASE_ACTIONS if a != wire_action)
    with pytest.raises(cm.CaptureProjectionError) as exc:
        _mapped(port).request(None, other, REQ["signed_message_json"])
    assert exc.value.reason == "action_mismatch" and port.calls == []


def test_an_event_action_never_goes_through_the_request_method():
    port = RecordingPort()
    with pytest.raises(ValueError):
        _mapped(port).request(None, "lease_heartbeat", EVT["signed_message_json"])
    assert port.calls == []


# ---------------------------------------------------------------- enabled + announced: the SAME text through the existing transport

@pytest.mark.parametrize("row", ROWS, ids=IDS)
def test_when_enabled_and_announced_the_original_text_goes_on_its_own_command_once(row):
    port = RecordingPort({"state": "echo"})
    answer = _send(_mapped(port), row)
    assert answer == {"state": "echo"}, "the host's answer is returned as it came - the map never builds one"
    assert port.calls == [(row["direct_request"]["bridge"]["command"], {"signed_message_json": row["signed_message_json"]}, cd.TIMEOUT_S)]


@pytest.mark.parametrize("code,outcome,status,cls", [
    ("capture_source_unavailable", "refused", 503, "not_sent"),
    ("wiskey_direct_not_connected", "not_sent", 503, "not_sent"),
    ("capture_outcome_unknown", "unknown", 504, "unknown"),
    ("capture_session_gone", "refused", 502, "refused"),
])
def test_host_and_transport_errors_keep_their_meaning_and_are_never_resent(code, outcome, status, cls):
    port = RecordingPort(error=PortError(code, outcome))
    with pytest.raises(ApiError) as exc:
        _send(_mapped(port), REQ)
    assert not isinstance(exc.value, cm.CaptureMapError)
    assert exc.value.status == status and exc.value.details["outcome"] == cls
    assert len(port.calls) == 1


# ---------------------------------------------------------------- the routes read the refusals as not_sent

def test_the_capture_routes_treat_both_map_codes_as_not_sent():
    assert {cm.UNSUPPORTED_CODE, cm.PROJECTION_CODE} <= access_control._NOT_SENT_CODES
    assert set(cd.NOT_SENT_CODES) <= access_control._NOT_SENT_CODES


def test_a_refusal_carries_no_message_text():
    port = RecordingPort()
    secret_label = "PRIVATE-LABEL-1234"
    text = _mutate(REQ["signed_message_json"], kid=secret_label)
    with pytest.raises(cm.CaptureProjectionError) as exc:
        _mapped(port).request(None, json.loads(REQ["signed_message_json"])["action"], text)
    assert secret_label not in json.dumps(exc.value.payload("cid"), ensure_ascii=False)
    assert secret_label not in str(exc.value)
