"""TENANTS-WA-2690: a fake of the sending side of services/tenants/wa.py for the rows that build against it (GATE, MSG, LINK, PAY).

    from tenants_wa_fake import FakeTenantsWa
    fake = FakeTenantsWa.install(monkeypatch)            # wa.send_code / wa.send_message now go to the fake
    ...                                                  # the code under test calls wa.send_code(...)
    assert fake.codes[-1].code == "123456"               # what would have been sent (the test may read the code back)
    fake.codes[-1].handle.outcome().state == "sent"      # by default every request ends `sent` at once

`hold=True` keeps every request queued until the test settles it (`fake.settle(handle, "undelivered", "deadline")`, or
`fake.settle_all("sent")`), so a test can check what the caller does before and after the outcome. `default` / `reason` choose the
outcome given at once. The callback runs exactly as in the product: once, with the final `Outcome`.

The checks the real interface makes on its arguments (six-digit code, minutes 2-10, the ref format, a non-empty text) run BEFORE the
fake is reached, so a caller that passes a bad value fails here as it would in the product. No network, no WhatsApp, no thread."""
from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any

from smplwise.services.tenants import wa


@dataclass
class CodeRequest:
    handle: wa.Handle
    phone_key: str = field(repr=False)
    code: str = field(repr=False)
    minutes: int
    lang: str | None


@dataclass
class MessageRequest:
    handle: wa.Handle
    card_id: str
    text: str = field(repr=False)
    urgent: bool
    publishing: bool


@dataclass
class PreviousRequest:
    """TENANTS-PRIVACY-PHONE-SWAP-2730: a notice to a card's previous number (`wa.send_previous`)."""
    handle: wa.Handle
    card_id: str
    phone: str = field(repr=False)
    phone_key: str = field(repr=False)
    text: str = field(repr=False)


@dataclass
class LeftRequest:
    """TENANTS-PRIVACY-DEPARTED-FOLLOWUPS-2730: the privacy notice to the number of a card removed within the resident's wait
    (`wa.send_left`)."""
    handle: wa.Handle
    card_id: str
    text: str = field(repr=False)


class FakeTenantsWa:
    def __init__(self, *, default: str = wa.SENT, reason: str | None = None, hold: bool = False, account_key: str | None = "entry:FAKE") -> None:
        self.default = default
        self.reason = reason
        self.hold = hold
        self.account_key = account_key
        self.codes: list[CodeRequest] = []
        self.messages: list[MessageRequest] = []
        self.previous: list[PreviousRequest] = []
        self.left: list[LeftRequest] = []

    @classmethod
    def install(cls, monkeypatch: Any, **kw: Any) -> "FakeTenantsWa":
        fake = cls(**kw)
        monkeypatch.setattr(wa, "SENDER", fake)
        return fake

    # -- the sending side wa.py hands over to
    def send_code(self, db: Any, handle: wa.Handle, *, phone_key: str, code: str, minutes: int, lang: str | None) -> wa.Handle:
        self.codes.append(CodeRequest(handle, phone_key, code, minutes, lang))
        return self._maybe_finish(handle)

    def send_message(self, db: Any, handle: wa.Handle, *, card_id: str, text: str, urgent: bool, publishing: bool) -> wa.Handle:
        self.messages.append(MessageRequest(handle, card_id, text, urgent, publishing))
        return self._maybe_finish(handle)

    def send_previous(self, db: Any, handle: wa.Handle, *, card_id: str, phone: str, phone_key: str, text: str) -> wa.Handle:
        self.previous.append(PreviousRequest(handle, card_id, phone, phone_key, text))
        return self._maybe_finish(handle)

    def send_left(self, db: Any, handle: wa.Handle, *, card_id: str, text: str) -> wa.Handle:
        self.left.append(LeftRequest(handle, card_id, text))
        return self._maybe_finish(handle)

    def _maybe_finish(self, handle: wa.Handle) -> wa.Handle:
        if not self.hold:
            wa.complete(handle, self.default, self.reason, self.account_key if self.default in (wa.SENT, wa.UNKNOWN, wa.REFUSED) else None)
        return handle

    # -- for the test
    def last_code(self, phone_key: str | None = None) -> str | None:
        for req in reversed(self.codes):
            if phone_key is None or req.phone_key == phone_key:
                return req.code
        return None

    def settle(self, handle: wa.Handle, state: str = wa.SENT, reason: str | None = None) -> bool:
        return wa.complete(handle, state, reason, self.account_key if state in (wa.SENT, wa.UNKNOWN, wa.REFUSED) else None)

    def settle_all(self, state: str = wa.SENT, reason: str | None = None) -> int:
        return sum(1 for r in [*self.codes, *self.messages, *self.previous, *self.left] if self.settle(r.handle, state, reason))
