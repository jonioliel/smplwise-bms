"""RELEASE-2632-ALL run 2 - the two 2.63.2 fixes together (docs/changes/RELEASE-2632-ALL.md, "Run 2 preparation").

COLORFIX-FRAME-2633 changes the colour-fix chain of every filtered go2rtc source; FIX-2632-REVIEW compares a WATCHED stream by its
connection and by the ffmpeg command go2rtc runs for it. Each branch was tested on its own; this pins what only the merged tree has.

The upgrade from 2.63.1: go2rtc still runs a watched stream with the 2.62 bare metadata filter and the add-on has recorded nothing (the
durable record is new in 2.63.2). The connection alone matches the new source, so without the running command the stream would be
left alone until nobody watches it (DEFER) - and keep losing a picture after every keyframe. The running command shows the old chain,
so the stream is written once, viewers or not (COLORFIX-FRAME-2633 "Effects to know"), and then left alone while it is watched
(FIX-2632-REVIEW finding 1). Synthetic sources only (example.invalid); no go2rtc, recorder or ffmpeg is contacted.
"""
from __future__ import annotations

import dataclasses
import sys
from pathlib import Path

import pytest

from smplwise.services import go2rtc as g2
from smplwise.services import go2rtc_applied
from smplwise.services.recorders import vendor_io

from test_fix_2632_review import NAME, URL, Server10
from test_nmc_video_2632 import FOREIGN, client_for, restart

sys.path.insert(0, str(Path(__file__).resolve().parent / "fixtures"))
from fake_provision import settings_for  # noqa: E402

VUI = "colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1"
META = {"h264": "h264_metadata", "h265": "hevc_metadata"}


def sources(settings, codec: str) -> tuple[str, str]:
    """(the 2.62 / 2.63.1 source, the 2.63.2 source) of one filtered Provision stream."""
    old = f"ffmpeg:{URL}#video=copy#raw=-bsf:v#raw={META[codec]}={VUI}#backchannel=0"
    new = vendor_io.go2rtc_source(settings_for(settings), URL, codec)
    assert new == f"ffmpeg:{URL}#video=copy#raw=-bsf:v#raw={vendor_io.color_fix_chain(codec)}#backchannel=0"
    assert new != old and "filter_units" in new
    return old, new


@pytest.mark.parametrize("codec", ["h264", "h265"])
def test_the_running_262_filter_reads_as_a_change_and_the_new_chain_as_the_same(settings, tmp_path, codec):
    go2rtc_applied.attach(tmp_path)
    old, new = sources(settings, codec)
    for running, verdict in ((old, g2.DIFFERENT), (new, g2.SAME_IF_HIDDEN)):
        server = Server10({NAME: running})
        server.watch(NAME)
        s = client_for(server).list_streams()[NAME]
        assert s.connected and s.consumers == 2 and s.command
        assert g2.compare_connected(s.sources[0], new, s.command) == verdict
    assert g2.stream_decision(NAME, s, new) == g2.DEFER, "the new chain already runs and nothing is recorded: left alone while watched"


@pytest.mark.parametrize("codec", ["h264", "h265"])
def test_a_watched_stream_is_rewritten_once_on_the_upgrade_and_then_left_alone(settings, tmp_path, codec):
    go2rtc_applied.attach(tmp_path)
    old, new = sources(settings, codec)
    server = Server10({NAME: old})
    server.watch(NAME)
    assert client_for(server).ensure_stream(NAME, new) == "updated", "a real change: written with viewers attached"
    assert server.store[NAME] == new
    server.watch(NAME)  # the viewers reconnect to the new source
    for _ in range(4):  # live opens and 10-minute stream syncs
        assert client_for(server).ensure_stream(NAME, new) == "unchanged"
    restart(tmp_path)
    assert client_for(server).ensure_stream(NAME, new) == "unchanged", "across a restart of the add-on too"
    assert server.writes == [("DELETE", NAME), ("PUT", NAME)]
    assert FOREIGN in server.store


def test_without_the_running_command_only_the_record_can_tell(settings, tmp_path):
    """The limit, recorded: a go2rtc that lists no `source` for a running producer (older than the 1.10.0 shape) shows only the
    connection, which matches both sources. Nothing recorded and viewers attached: deferred until the stream is idle, then written."""
    go2rtc_applied.attach(tmp_path)
    old, new = sources(settings, "h264")
    server = Server10({NAME: old})
    server.watch(NAME)
    s = dataclasses.replace(client_for(server).list_streams()[NAME], command=None)
    assert g2.stream_decision(NAME, s, new) == g2.DEFER
    server.viewers.clear()  # the last viewer left: go2rtc lists the configured source again
    idle = client_for(server).list_streams()[NAME]
    assert not idle.connected and g2.stream_decision(NAME, idle, new) == g2.WRITE
