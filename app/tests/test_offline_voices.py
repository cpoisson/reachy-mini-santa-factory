"""Offline pack verification: fake audio, in-process RPC, and injected HTTP only."""

import json
import time
import asyncio
import hashlib
import threading
from pathlib import Path
from unittest.mock import MagicMock
from collections.abc import Callable, AsyncIterator

import httpx
import numpy as np
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

import reachy_mini_santa_factory.console as console_mod
import reachy_mini_santa_factory.offline_voices as voices
from reachy_mini_santa_factory.console import LocalStream
from reachy_mini_santa_factory.offline_audio import OfflineAudio


class FakeStream(httpx.AsyncByteStream):
    """Stream bytes rather than having HTTPX consume a preloaded response."""

    def __init__(self, chunks: list[bytes], *, interrupted: bool = False):
        """Provide bounded chunks and an optional simulated disconnect."""
        self.chunks = chunks
        self.interrupted = interrupted

    async def __aiter__(self) -> AsyncIterator[bytes]:
        """Yield the configured chunks, then optionally raise a transport error."""
        for chunk in self.chunks:
            await asyncio.sleep(0)  # let concurrent clip streams interleave their writes
            yield chunk
        if self.interrupted:
            raise httpx.ReadError("connection lost")


FAKE_CLIPS = {
    "voices/en/turn/0.opus": b"zero",
    "voices/en/turn/1.opus": b"one",
    "voices/fr/welcome/0.opus": b"bonjour",
}


@pytest.fixture(autouse=True)
def pin_fake_revision(monkeypatch: pytest.MonkeyPatch) -> None:
    """Use a fake immutable revision without relying on the release pin."""
    monkeypatch.setattr(voices, "PACK_REVISION", "a" * 40)


def _document() -> dict:
    languages = {}
    for path, data in FAKE_CLIPS.items():
        _, lang, category, name = path.split("/")
        languages.setdefault(lang, {"clips": []})["clips"].append(
            {
                "category": category,
                "variant": int(Path(name).stem),
                "path": path,
                "text": "Test clip.",
                "seconds": 2.1,
                "bytes": len(data),
                "sha256": hashlib.sha256(data).hexdigest(),
            }
        )
    return {"schema_version": 2, "pack_version": voices.PACK_VERSION, "codec": "opus", "languages": languages}


def _transport(serve: Callable | None = None) -> httpx.MockTransport:
    def request(req: httpx.Request) -> httpx.Response:
        assert req.headers.get("authorization") is None
        assert req.headers.get("cookie") is None
        assert req.headers["accept-encoding"] == "identity"
        assert req.extensions["timeout"] == {"connect": 5.0, "read": 12.0, "write": 12.0, "pool": 12.0}
        if serve is not None:
            res = serve(req)
            if res is not None:
                return res
        base = f"{voices.DATASET_URL}{voices.PACK_REVISION}/"
        assert str(req.url).startswith(base)
        path = str(req.url).removeprefix(base)
        body = json.dumps(_document()).encode() if path == "manifest.json" else FAKE_CLIPS[path]
        return httpx.Response(200, stream=FakeStream([body[:2], body[2:]]), headers={"Content-Length": str(len(body))})

    return httpx.MockTransport(request)


def _no_requests(_req: httpx.Request) -> httpx.Response:
    pytest.fail("status/play/stop and a repeat download of a valid pack must not make HTTP requests")


def test_unpinned_pack_is_not_advertised(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    """A deployment must set the pin before offering downloads."""
    monkeypatch.setattr(voices, "PACK_REVISION", "SET_AFTER_UPLOAD")
    pack = voices.VoicePack(tmp_path, transport=httpx.MockTransport(_no_requests))
    assert pack.languages == () and not pack.status("fr")["supported"]


@pytest.mark.asyncio
async def test_download_anonymous_then_reopen_without_transport(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Download only the selected language; use its variants after reopening the cache."""
    for name in ("HF_TOKEN", "HUGGING_FACE_HUB_TOKEN", "HTTPS_PROXY", "NETRC"):
        monkeypatch.setenv(name, "must-not-be-used")
    seen: list[httpx.URL] = []

    def serve(req: httpx.Request) -> httpx.Response | None:
        seen.append(req.url)
        if req.url.path.endswith("/en/turn/0.opus"):
            return httpx.Response(
                302,
                headers={"Location": "https://cas-bridge.xethub.hf.co/turn-signed", "Set-Cookie": "session=ignore"},
            )
        if req.url.host == "cas-bridge.xethub.hf.co":
            return httpx.Response(200, stream=FakeStream([FAKE_CLIPS["voices/en/turn/0.opus"]]))
        return None

    pack = voices.VoicePack(tmp_path, transport=_transport(serve))
    assert pack.status("en") == {"supported": True, "ready": False, "version": None, "bytes": 0}
    assert list(tmp_path.iterdir()) == [] and seen == []
    expected = {"supported": True, "ready": True, "version": "full-v1", "bytes": 7}
    assert await pack.download("en") == expected
    assert {url.path.rsplit("/", 1)[-1] for url in seen} == {"manifest.json", "0.opus", "1.opus", "turn-signed"}
    assert len(seen) == 4 and all("/voices/fr/" not in url.path for url in seen)
    assert len(list(tmp_path.iterdir())) == 1
    restarted = voices.VoicePack(tmp_path, transport=httpx.MockTransport(_no_requests))
    assert restarted.status("en") == expected
    assert restarted.status("fr") == {"supported": True, "ready": False, "version": None, "bytes": 0}
    assert restarted.status("xx") == {"supported": False, "ready": False, "version": None, "bytes": 0}
    assert restarted.clip("en", "turn", 0) == (b"zero", 2100)
    assert restarted.clip("en", "turn", 1) == (b"one", 2100)
    assert restarted.clip("en", "turn", 2) is None
    assert restarted.clip("en", "../turn", 0) is None
    assert restarted.clip("fr", "turn", 0) is None
    assert await restarted.download("en") == expected


@pytest.mark.asyncio
@pytest.mark.parametrize("failure", ["interrupted", "wrong_hash", "overflow", "bad_redirect", "manifest_overflow"])
async def test_failed_download_never_activates(tmp_path: Path, failure: str) -> None:
    """Keep earlier snapshots intact; leave no partial activation and allow retry."""
    previous = voices.VoicePack(tmp_path, transport=_transport())
    await previous.download("fr")
    (active,) = tmp_path.iterdir()
    previous_bytes = active.read_bytes()
    seen: list[httpx.URL] = []

    def serve(req: httpx.Request) -> httpx.Response | None:
        seen.append(req.url)
        if failure == "manifest_overflow" and req.url.path.endswith("/manifest.json"):
            return httpx.Response(200, stream=FakeStream([b"0" * voices.MANIFEST_LIMIT, b"1"]))
        if not req.url.path.endswith("/en/turn/1.opus"):
            return None
        match failure:
            case "interrupted":
                return httpx.Response(200, stream=FakeStream([b"on"], interrupted=True))
            case "wrong_hash":
                return httpx.Response(200, stream=FakeStream([b"two"]))
            case "overflow":
                return httpx.Response(200, stream=FakeStream([b"one", b"!"]))
            case "bad_redirect":
                return httpx.Response(302, headers={"Location": "https://invalid.example/not-the-dataset"})
        return None

    pack = voices.VoicePack(tmp_path, transport=_transport(serve))
    with pytest.raises((voices.PackError, httpx.ReadError)):
        await pack.download("en")
    assert all(url.host == "huggingface.co" for url in seen)
    assert not pack.status("en")["ready"] and pack.clip("en", "turn", 0) is None
    assert list(tmp_path.iterdir()) == [active] and active.read_bytes() == previous_bytes
    assert pack.clip("fr", "welcome", 0) == (b"bonjour", 2100)
    assert (await previous.download("en"))["ready"]


@pytest.mark.asyncio
async def test_whole_download_deadline(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    """The download deadline also bounds a transport that never returns a response."""

    async def stalled(_req: httpx.Request) -> httpx.Response:
        await asyncio.Event().wait()
        raise AssertionError("the deadline should have cancelled the request")

    monkeypatch.setattr(voices, "DOWNLOAD_TIMEOUT", 0.02)
    pack = voices.VoicePack(tmp_path, transport=httpx.MockTransport(stalled))
    with pytest.raises(TimeoutError):
        await pack.download("en")
    assert list(tmp_path.iterdir()) == []


@pytest.mark.parametrize(
    "field,value",
    [
        ("category", "changed"),
        ("variant", True),
        ("path", "../turn.opus"),
        ("bytes", 0),
        ("seconds", 30),
        ("sha256", "0"),
        ("text", ""),
    ],
)
def test_manifest_rejects_bad_clip_metadata(field: str, value: str | int) -> None:
    """Require bounded and internally consistent manifest entries."""
    document = _document()
    document["languages"]["en"]["clips"][0][field] = value
    with pytest.raises(voices.PackError):
        voices._index(json.dumps(document).encode(), "en")


def test_manifest_rejects_duplicate_clip() -> None:
    """A category and variant must identify exactly one clip."""
    document = _document()
    clips = document["languages"]["en"]["clips"]
    clips.append(clips[0].copy())
    with pytest.raises(voices.PackError):
        voices._index(json.dumps(document).encode(), "en")


@pytest.mark.asyncio
async def test_play_refuses_symlink_or_tampered_clip(tmp_path: Path) -> None:
    """Even a valid byte-for-byte target is not accepted through a cache symlink."""
    pack = voices.VoicePack(tmp_path, transport=_transport())
    await pack.download("en")
    (active,) = tmp_path.iterdir()
    alternate = active.rename(tmp_path / "other.pack")
    active.symlink_to(alternate)
    assert pack.clip("en", "turn", 0) is None and not pack.status("en")["ready"]
    active.unlink()
    alternate.rename(active)
    data = active.read_bytes()
    active.write_bytes(data[:-1] + b"!")
    assert pack.clip("en", "turn", 1) is None and not pack.status("en")["ready"]


def test_play_replaces_pending_offline_cues() -> None:
    """One active decoder and one waiting clip: a replaced cue cannot start the player."""
    decoding = threading.Event()
    release = threading.Event()
    output = MagicMock()
    output.get_output_audio_samplerate.return_value = 16000
    start_output = MagicMock()
    decoded = []

    def decode(clip: bytes, _rate: int, cancel: threading.Event) -> np.ndarray:
        decoded.append(clip)
        if clip == b"first":
            decoding.set()
            assert release.wait(1.0) and cancel.is_set()
        return np.ones(320, dtype=np.float32)

    audio = OfflineAudio(output, start_output, decode=decode)
    try:
        assert audio.play(b"first", lang="en") and decoding.wait(1.0)
        assert audio.play(b"second", lang="en") and audio.play(b"third", lang="en")
        worker = audio._worker
        assert worker is not None
        release.set()
        worker.join(1.0)
        assert not worker.is_alive()
        assert decoded == [b"first", b"third"]
        start_output.assert_called_once()
        output.push_audio_sample.assert_called_once()
    finally:
        release.set()
        audio.close()


def test_rpc_without_cloud_uses_local_sample_rate_and_never_flushes_connected_audio(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Exercise the SDK's real Origin-checked RPC with a fake robot and no cloud target."""
    monkeypatch.setattr(console_mod, "has_hf_realtime_target", lambda: False)
    monkeypatch.setattr(console_mod, "LOCKED_PROFILE", "santa_factory")
    app = FastAPI()
    robot = MagicMock()
    robot.media.get_output_audio_samplerate.return_value = 24000
    handler = MagicMock()
    stream = LocalStream(handler, robot, settings_app=app, instance_path=str(tmp_path))
    started = threading.Event()
    captured = []

    def decode(clip: bytes, rate: int, _cancel: threading.Event) -> np.ndarray:
        captured.append((clip, rate))
        return np.ones(rate * 4, dtype=np.float32)

    def push(samples: np.ndarray) -> None:
        captured.append((samples.dtype, samples.size))
        started.set()

    robot.media.push_audio_sample.side_effect = push
    stream._offline = (
        voices.VoicePack(tmp_path, transport=_transport()),
        OfflineAudio(robot.media, stream._start_player, decode=decode),
    )
    stream._init_settings_ui_if_needed()
    thread = threading.Thread(target=stream.launch, daemon=True)
    thread.start()
    try:
        with TestClient(app).websocket_connect("/rpc") as websocket:

            def rpc(method: str, **params: str | int) -> dict:
                websocket.send_json({"id": 1, "jsonrpc": "2.0", "method": method, "params": params})
                return websocket.receive_json()

            assert rpc("game.config")["result"]["offlineVoices"] == {
                "languages": ["fr", "en", "de", "es", "pt"],
                "version": "full-v1",
                "schemaVersion": 2,
            }
            assert rpc("game.offline.status", lang="en")["result"]["ready"] is False
            assert rpc("game.offline.play", lang="en", category="turn", variant=1)["result"] == {
                "played": False,
                "durationMs": 0,
            }
            assert rpc("game.offline.download", lang="xx")["error"]["code"] == -32602
            assert rpc("game.offline.download", lang="en")["result"]["ready"] is True
            assert rpc("game.offline.play", lang="en", category="turn")["error"]["code"] == -32602
            assert rpc("game.offline.play", lang="en", category="turn", variant=True)["error"]["code"] == -32602
            assert rpc("game.offline.play", lang="en", category="../turn", variant=0)["result"]["played"] is False
            assert rpc("game.offline.play", lang="en", category="turn", variant=1)["result"] == {
                "played": True,
                "durationMs": 2100,
            }
            assert started.wait(1.0)
            assert rpc("game.offline.stop", lang="fr")["result"] == {"ok": True}
            assert not stream._offline[1]._cancel.is_set()
            assert rpc("game.offline.stop", lang="en")["result"] == {"ok": True}
            worker = stream._offline[1]._worker
            if worker is not None:
                worker.join(1.0)
                assert not worker.is_alive()
            assert captured[0] == (b"one", 24000)
            assert all(sample == (np.dtype("float32"), 480) for sample in captured[1:])
            assert 0 < robot.media.push_audio_sample.call_count < 200
            robot.media.start_playing.assert_called_once()
            robot.media.start_recording.assert_not_called()
            handler.start_up.assert_not_called()
            robot.media.audio.clear_player.assert_not_called()
            robot.media.stop_playing.assert_not_called()
    finally:
        stream.close()
        thread.join(2.0)
    assert not thread.is_alive()


def test_playback_keeps_a_short_lead_over_real_time() -> None:
    """A burst fills the lead at once, then chunks follow real time: no starvation, bounded Stop lag."""
    output = MagicMock()
    output.get_output_audio_samplerate.return_value = 16000
    pushes: list[tuple[float, int]] = []
    done = threading.Event()

    def push(samples: np.ndarray) -> None:
        pushes.append((time.monotonic(), samples.size))
        if sum(n for _, n in pushes) >= 16000:
            done.set()

    output.push_audio_sample.side_effect = push
    audio = OfflineAudio(output, MagicMock(), decode=lambda _c, rate, _x: np.zeros(rate, dtype=np.float32))
    try:
        assert audio.play(b"one", lang="fr") and done.wait(3.0)
        start = pushes[0][0]
        burst = sum(n for t, n in pushes if t - start < 0.05)
        assert burst >= 0.2 * 16000  # the lead is queued right away
        for t, n in pushes:  # never more than the lead (plus one chunk and some slack) ahead of real time
            queued = sum(m for u, m in pushes if u <= t) / 16000
            assert queued - (t - start) <= 0.25 + 0.02 + 0.05
        assert 0.6 <= pushes[-1][0] - start <= 1.2  # one second of audio, paced, minus the lead
    finally:
        audio.close()
