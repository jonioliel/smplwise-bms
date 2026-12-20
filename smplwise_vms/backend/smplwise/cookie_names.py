"""COOKIE-HOST-PREFIX-PUBLIC-2740: every cookie name the product's server sets, in one place (docs/security/COOKIE_PREFIX_DESIGN.md,
risk R1). A constants-only module that imports nothing, so the residents' gate and the vendor portal may read it without reaching
anything of the operator's identity.

- The operator's cookies (remote channel, Path=<remote_path>/...) keep the `__Secure-` prefix: their hostname usually also carries the
  home system, and `Path=/` would send the operator session to it (design option C). The unprefixed names exist only outside the add-on
  over plain http (a developer or test backend).
- The public pages' cookies use `__Host-` (Secure, Path=/, no Domain): a sibling hostname of the same site can neither plant nor shadow
  them. Their `__Secure-` names are LEGACY: read when the new name is absent, and expired with Max-Age=0 at their old path in the answer
  that moves them, until LEGACY_READ_UNTIL (docs/changes/COOKIE-HOST-PREFIX-PUBLIC-2740.md).

`ALL` is the list the remote channel's cross-site rule reads (remote_channel.SESSION_COOKIES): a state-changing request carrying any of
these must prove its origin. tests/test_cookie_host_prefix_public_2740.py scans every place in the server that sets a cookie and fails
for a name missing from it."""
from __future__ import annotations

ARX_SESSION = "__Secure-arx_session"
ARX_SESSION_PLAIN = "arx_session"
ARX_PENDING = "__Secure-arx_pending"
ARX_PENDING_PLAIN = "arx_pending"
GATE = "__Host-arx_res"
GATE_LEGACY = "__Secure-arx_res"
PORTAL = "__Host-arx_vp"
PORTAL_LEGACY = "__Secure-arx_vp"

# the earliest day a later release may stop reading GATE_LEGACY / PORTAL_LEGACY (90 days after the 2.74 window: the longest browser idle
# time the gate can be set to); until then both are read and moved
LEGACY_READ_UNTIL = "2027-03-22"

# the Arx session first: the cross-site rule's audit names the session it found first
ALL = (ARX_SESSION, ARX_SESSION_PLAIN, ARX_PENDING, ARX_PENDING_PLAIN, GATE, GATE_LEGACY, PORTAL, PORTAL_LEGACY)
