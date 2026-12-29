"""STEP-UP-LOCAL-METHOD-2850: asking again on the local network (`security.step_up_local`) can be switched on by a person who has an
authenticator code, the method that answers from every browser. Without one the answer says what to add first and nothing is stored."""
from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from smplwise.db import get_setting
from smplwise.services import step_up
from test_mfa_devicekey_2490 import Phone, register
from test_mfa_passkeys_2490 import configure
from test_mfa_stepup_2490 import clock  # noqa: F401 - `clock` is a fixture
from test_second_factor import arx, bump_step, code_now, fresh_login, secret_of  # noqa: F401 - `arx` is the fixture
from webauthn_fake import FakeAuthenticator

ME = "dev-joni"  # the person of the local channel, a system administrator
ON = {"security.step_up_local": "on"}


def patch(local: TestClient, **changes: str):
    return local.patch("/api/v1/settings", json={f"security.{k}": v for k, v in changes.items()})


def stored(arx, key: str) -> str:
    with arx.db.connection(mode="read") as conn:
        return get_setting(conn, f"security.{key}", "off") or "off"


def add_code(arx, local: TestClient) -> None:
    assert local.post("/api/v1/auth/second-factor/enroll").status_code == 200
    assert local.post("/api/v1/auth/second-factor/confirm", json={"code": code_now(arx, ME)}).status_code == 200


def add_phone_key(arx, local: TestClient) -> None:
    assert fresh_login(arx, arx.owner).status_code == 200
    assert register(arx, Phone(), auth_kind="biometric").status_code == 200
    with arx.db.connection() as conn:
        conn.execute("UPDATE auth_device_keys SET user_id=?", (ME,))


def add_passkey(arx, local: TestClient) -> None:
    configure(arx)
    opts = local.post("/api/v1/auth/passkeys/register/options")
    assert opts.status_code == 200, opts.text
    r = local.post("/api/v1/auth/passkeys/register", json={"credential": FakeAuthenticator().create(opts.json())})
    assert r.status_code == 201, r.text


def nothing(arx, local: TestClient) -> None:
    pass


@pytest.fixture
def local(arx) -> TestClient:
    return TestClient(arx.app)


@pytest.mark.parametrize("have, methods", [(nothing, []), (add_phone_key, ["device_key"]), (add_passkey, ["passkey"])])
def test_without_an_authenticator_code_it_stays_off_and_says_what_to_add(arx, local, have, methods):
    have(arx, local)
    with arx.db.connection(mode="read") as conn:
        assert step_up.methods_of(conn, ME) == methods
    r = local.patch("/api/v1/settings", json={**ON, "home.title": "together"})
    assert r.status_code == 409 and r.json()["code"] == "step_up_local_needs_code", r.text
    assert "החשבון שלי" in r.json()["user_message"] and r.json()["details"]["fields"] == ["security.step_up_local"]
    assert stored(arx, "step_up_local") == "off"
    assert [a["reason"] for a in arx.audit("security.step_up_local")] == ["no_code"]
    assert patch(local, step_up_minutes="7").status_code == 200  # the next change goes through, and so did nothing of the refused one
    assert local.get("/api/v1/settings").json()["settings"]["home.title"] != "together"


def test_with_an_authenticator_code_it_goes_on_and_the_code_answers(arx, local, clock):
    add_code(arx, local)
    assert patch(local, step_up_local="on").status_code == 200
    clock.advance(6)
    assert patch(local, step_up_minutes="7").json()["code"] == "step_up_required"
    bump_step(arx, ME)
    assert local.post("/api/v1/auth/step-up/verify", json={"code": code_now(arx, ME)}).status_code == 200
    assert patch(local, step_up_local="off").status_code == 200


def test_the_main_switch_is_looked_at_too_when_the_local_one_is_on_already(arx, local):
    arx.setting("security.step_up", "off")
    assert patch(local, step_up_local="on").status_code == 200  # nothing is asked while the main switch is off
    assert patch(local, step_up="on").json()["code"] == "step_up_local_needs_code"
    assert stored(arx, "step_up") == "off"
    assert patch(local, step_up="on", step_up_local="off").status_code == 200
    assert patch(local, step_up="off").status_code == 200
    assert patch(local, step_up="on", step_up_local="on").json()["code"] == "step_up_local_needs_code"


def test_what_is_on_already_and_the_way_off_are_not_looked_at(arx, local):
    arx.setting("security.step_up_local", "on")
    assert patch(local, step_up="on", step_up_local="on").status_code == 200  # the same values: no change
    assert patch(local, step_up_local="off").status_code == 200


@pytest.mark.parametrize("have, method", [(add_phone_key, "device_key"), (add_passkey, "passkey")])
def test_a_new_phone_from_the_first_step_to_the_last(arx, local, clock, have, method):
    """The authenticator app moves to another phone: remove with a recovery code, add again, go on. What the account page reads on the way
    (`GET auth/step-up`) is what its message stands on; the confirmation itself is asked all along."""
    assert local.post("/api/v1/auth/second-factor/enroll").status_code == 200
    recovery = local.post("/api/v1/auth/second-factor/confirm", json={"code": code_now(arx, ME)}).json()["recovery_codes"]
    before = secret_of(arx, ME)
    have(arx, local)
    assert patch(local, step_up_local="on").status_code == 200
    clock.advance(6)
    assert local.post("/api/v1/auth/second-factor/disable", json={"code": recovery[0]}).status_code == 200
    now = local.get("/api/v1/auth/step-up").json()
    assert (now["enabled"], now["local_channel"], now["methods"]) == (True, True, [method])
    assert patch(local, step_up_minutes="7").json()["code"] == "step_up_required"
    assert patch(local, step_up_local="off").json()["code"] == "step_up_required"
    add_code(arx, local)
    assert secret_of(arx, ME) != before
    assert "totp" in local.get("/api/v1/auth/step-up").json()["methods"]
    assert patch(local, step_up_minutes="7").status_code == 200
    clock.advance(8)
    assert patch(local, step_up_minutes="6").json()["code"] == "step_up_required"
    bump_step(arx, ME)
    assert local.post("/api/v1/auth/step-up/verify", json={"code": code_now(arx, ME)}).status_code == 200
    assert patch(local, step_up_minutes="6").status_code == 200


def test_without_another_method_nothing_is_asked_after_the_code_was_removed(arx, local, clock):
    add_code(arx, local)
    assert patch(local, step_up_local="on").status_code == 200
    clock.advance(6)
    bump_step(arx, ME)
    assert local.post("/api/v1/auth/second-factor/disable", json={"code": code_now(arx, ME)}).status_code == 200
    now = local.get("/api/v1/auth/step-up").json()
    assert (now["applies"], now["methods"]) == (False, [])
    assert patch(local, step_up_minutes="7").status_code == 200
