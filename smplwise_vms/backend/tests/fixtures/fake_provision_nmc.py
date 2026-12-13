"""PROVISION-H265-PROFILES-2640: `FakeProvision` shaped like the site's Provision-ISR NVRs (firmware 1.4.12 class) as Arx read them on
2026-12-12 - the values in `provision_v2/nmc/encoding_streams_2640.json` (redacted). No network, no real unit: hand-typed answers.

What differs from the base fake:
- two streams per channel: main H.264 baseline 2560x1440 25 fps VBR **4096 kbps** under a published maximum of **3072**
  (`maxBitRate min="32" max="3072"`), quality "higher", GOP 50 (1-400); sub H.264 baseline 704x576 25 fps CBR 512 (32-512), no
  quality element, GOP 50;
- every stream lists `encodeTypeCaps` (`tokens`, default h264 / h265 / h264plus / h265plus) and GetStreamCaps lists the four
  resolutions per stream and `encodeLevelCaps` baseLine / mainProfile / highProfile;
- the device lists SetVideoStreamConfig in GetSupportedAPIs (as the site's units do), so the adapter writes PARTIAL v2 bodies;
  `supported_apis = None` gives the v1 whole-`streams` write.

Device behaviour knobs (fake only - what a real unit does is not known yet; the NMC test will tell):
- `clamp_on_codec_change`: when a Set changes the codec family, the device also moves a bitrate above the stream's published maximum
  down to that maximum (a side effect nobody asked for) - `"unnamed"`: only when the Set body does not name a maxBitRate (a partial
  v2 body without it); `"always"`: even when the body names one (so a value can be put back only by a Set without a codec change);
- `refuse_out_of_range`: a Set naming a maxBitRate outside the published bounds is refused with errorCode 3 (nothing applied).
"""
from __future__ import annotations

import copy
import xml.etree.ElementTree as ET
from typing import Any

import httpx
from fake_provision import FakeProvision, _doc

V2_APIS = ["GetSupportedAPIs", "GetStreamCaps", "GetVideoStreamConfig", "SetVideoStreamConfig"]
TOKENS = ["h264", "h265", "h264plus", "h265plus"]
MAIN = {"name": "profile1", "resolution": "2560x1440", "frameRate": "25", "bitRateType": "VBR", "maxBitRate": "4096", "encodeType": "h264",
        "encodeLevel": "baseLine", "quality": "higher", "GOP": "50"}
SUB = {"name": "profile2", "resolution": "704x576", "frameRate": "25", "bitRateType": "CBR", "maxBitRate": "512", "encodeType": "h264",
       "encodeLevel": "baseLine", "GOP": "50"}
BOUNDS = {1: (32, 3072), 2: (32, 512)}
GOP = (1, 400)
RESOLUTIONS = {1: ("2560x1440", "2304x1296", "1920x1080", "1280x720"), 2: ("704x576", "640x480", "480x240", "352x288")}
_NS = "{http://www.ipc.com/ver10}"
_FAMILY = {"h264": "h264", "h264plus": "h264", "h264smart": "h264", "h265": "h265", "h265plus": "h265", "h265smart": "h265"}


class FakeProvisionNmc(FakeProvision):
    def reset(self) -> None:
        super().reset()
        self.channels = {1: "online", 2: "online", 3: "online"}
        self.names = {}
        self.supported_apis = list(V2_APIS)
        self.tokens: dict[int, list[str]] = {1: list(TOKENS), 2: list(TOKENS)}
        self.clamp_on_codec_change: str | None = None
        self.refuse_out_of_range = False

    def _state(self, ch: int) -> dict[int, dict[str, Any]]:
        if ch not in self.streams:
            self.streams[ch] = {1: dict(MAIN), 2: dict(SUB)}
        return self.streams[ch]

    def initial(self) -> dict[int, dict[str, str]]:
        """The untouched state of a channel (what an exact restore must give back)."""
        return {1: dict(MAIN), 2: dict(SUB)}

    def _GetVideoStreamConfig(self, request: httpx.Request, ch: int) -> httpx.Response:
        if self.channels.get(ch) in (None, "offline"):
            return self._xml(request, '<?xml version="1.0" encoding="utf-8"?><config status="failed" errorCode="3"/>', 400)
        items = []
        for sid, s in self._state(ch).items():
            lo, hi = BOUNDS[sid]
            caps = "".join(f"<item>{t}</item>" for t in self.tokens[sid])
            quality = f'<quality type="quality">{s["quality"]}</quality>' if s.get("quality") else ""
            items.append(f"""<item id="{sid}">
<name type="string" maxLen="32"><![CDATA[{s['name']}]]></name>
<resolution>{s['resolution']}</resolution>
<frameRate type="uint32">{s['frameRate']}</frameRate>
<bitRateType type="bitRateType">{s['bitRateType']}</bitRateType>
<maxBitRate type="uint32" min="{lo}" max="{hi}">{s['maxBitRate']}</maxBitRate>
<encodeTypeCaps type="list" count="{len(self.tokens[sid])}"><itemType type="encodeType"/>{caps}</encodeTypeCaps>
<encodeType>{s['encodeType']}</encodeType>
<encodeLevel>{s['encodeLevel']}</encodeLevel>
{quality}
<GOP type="uint32" min="{GOP[0]}" max="{GOP[1]}">{s['GOP']}</GOP>
</item>""")
        return self._xml(request, _doc(f"""<types>
<bitRateType><enum>VBR</enum><enum>CBR</enum></bitRateType>
<quality><enum>lowest</enum><enum>lower</enum><enum>medium</enum><enum>higher</enum><enum>highest</enum></quality>
<encodeType><enum>h264</enum><enum>h264plus</enum><enum>h265</enum><enum>h265plus</enum></encodeType>
<encodeLevel><enum>baseLine</enum><enum>mainProfile</enum><enum>highProfile</enum></encodeLevel>
</types>
<streams type="list" count="{len(items)}">
{chr(10).join(items)}
</streams>""", "2.0.0"))

    def _GetStreamCaps(self, request: httpx.Request, ch: int) -> httpx.Response:
        items = []
        for sid in self._state(ch):
            res = "".join(f'<item maxFrameRate="25">{r}</item>' for r in RESOLUTIONS[sid])
            caps = "".join(f"<item>{t}</item>" for t in self.tokens[sid])
            items.append(f'<item id="{sid}"><streamName type="string"><![CDATA[profile{sid}]]></streamName>'
                         f'<resolutionCaps type="list" count="{len(RESOLUTIONS[sid])}"><itemType type="resolution"/>{res}</resolutionCaps>'
                         f'<encodeTypeCaps type="list" count="{len(self.tokens[sid])}"><itemType type="encodeType"/>{caps}</encodeTypeCaps>'
                         '<encodeLevelCaps type="list" count="3"><itemType type="encodeLevel"/><item>baseLine</item><item>mainProfile</item>'
                         '<item>highProfile</item></encodeLevelCaps></item>')
        return self._xml(request, _doc(f'<rtspPort type="uint16">554</rtspPort><streamList type="list" count="{len(items)}">{"".join(items)}</streamList>', "2.0.0"))

    def _SetVideoStreamConfig(self, request: httpx.Request, ch: int) -> httpx.Response:
        if self.refuse_out_of_range:
            for item in ET.fromstring(request.content.decode()).iter(f"{_NS}item"):
                rate = item.findtext(f"{_NS}maxBitRate")
                sid = int(item.attrib.get("id", "0"))
                if rate is not None and sid in BOUNDS and not BOUNDS[sid][0] <= int(rate) <= BOUNDS[sid][1]:
                    self.set_bodies.append(request.content.decode())
                    return self._xml(request, '<?xml version="1.0" encoding="utf-8"?><config status="failed" errorCode="3"/>', 400)
        before = copy.deepcopy(self._state(ch))
        named = {int(i.attrib.get("id", "0")) for i in ET.fromstring(request.content.decode()).iter(f"{_NS}item") if i.find(f"{_NS}maxBitRate") is not None}
        answer = super()._SetVideoStreamConfig(request, ch)
        if answer.status_code == 200 and self.clamp_on_codec_change in ("unnamed", "always"):
            for sid, s in self._state(ch).items():
                if self.clamp_on_codec_change == "unnamed" and sid in named:
                    continue
                if _FAMILY.get(s["encodeType"]) != _FAMILY.get(before[sid]["encodeType"]) and int(s["maxBitRate"]) > BOUNDS[sid][1]:
                    s["maxBitRate"] = str(BOUNDS[sid][1])
        return answer
