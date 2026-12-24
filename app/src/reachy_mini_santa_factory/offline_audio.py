"""Bounded, cancellable offline audio on Reachy Mini's PCM player."""

import time
import logging
import threading
from typing import Protocol
from collections.abc import Callable

import numpy as np
import numpy.typing as npt

from reachy_mini_santa_factory.offline_voices import MAX_CLIP_SECONDS


logger = logging.getLogger(__name__)
_DECODE_TIMEOUT = 4.0
_LEAD_SECONDS = 0.25  # audio queued ahead of real time

PCM = npt.NDArray[np.float32]
Decode = Callable[[bytes, int, threading.Event], PCM]


class AudioOutput(Protocol):
    """The two SDK MediaManager operations used to submit offline PCM."""

    def get_output_audio_samplerate(self) -> int:
        """Return the SDK push player's sample rate."""
        ...

    def push_audio_sample(self, data: PCM) -> None:
        """Push one mono float32 chunk to the SDK player."""
        ...


def decode_opus(data: bytes, rate: int, cancel: threading.Event) -> PCM:
    """Decode a verified Ogg Opus buffer using the SDK's installed GStreamer.

    This pipeline has no file, speaker or network element. Only appsink PCM
    reaches the caller, at the exact rate expected by the SDK push player.
    """
    import gi

    gi.require_version("Gst", "1.0")
    from gi.repository import Gst

    # The SDK initializes GStreamer while creating its audio backend. Do not
    # scan/install plugins here if that backend is unavailable.
    if not Gst.is_initialized():
        raise RuntimeError("SDK GStreamer audio is not initialized")
    pipeline = Gst.parse_launch(
        "appsrc name=encoded ! oggdemux ! opusdec ! audioconvert ! audioresample ! "
        f"audio/x-raw,format=F32LE,channels=1,layout=interleaved,rate={rate} ! "
        "appsink name=pcm sync=false max-buffers=4"
    )
    try:
        source = pipeline.get_by_name("encoded")
        sink = pipeline.get_by_name("pcm")
        bus = pipeline.get_bus()
        if pipeline.set_state(Gst.State.PLAYING) == Gst.StateChangeReturn.FAILURE:
            raise RuntimeError("could not start offline Opus decoder")
        buffer = Gst.Buffer.new_allocate(None, len(data), None)
        buffer.fill(0, data)
        if (
            source.emit("push-buffer", buffer) != Gst.FlowReturn.OK
            or source.emit("end-of-stream") != Gst.FlowReturn.OK
        ):
            raise RuntimeError("offline Opus input was rejected")
        pcm = bytearray()
        deadline = time.monotonic() + _DECODE_TIMEOUT
        while not cancel.is_set() and time.monotonic() < deadline:
            sample = sink.emit("try-pull-sample", 50 * Gst.MSECOND)
            if bus.pop_filtered(Gst.MessageType.ERROR) is not None:
                raise RuntimeError("offline Opus decoding failed")
            if sample is not None:
                chunk = sample.get_buffer()
                size = chunk.get_size()
                if len(pcm) + size > MAX_CLIP_SECONDS * rate * 4 or size % 4:
                    raise RuntimeError("offline Opus PCM exceeds its limit or is malformed")
                pcm.extend(chunk.extract_dup(0, size))
            elif sink.get_property("eos") and pcm:
                return np.frombuffer(pcm, dtype="<f4").astype(np.float32, copy=False)
        if cancel.is_set():
            return np.empty(0, dtype=np.float32)
        raise RuntimeError("offline Opus decoding timed out or returned no samples")
    finally:
        pipeline.set_state(Gst.State.NULL)


class OfflineAudio:
    """One playback worker with at most one waiting request; newest cue wins."""

    def __init__(self, output: AudioOutput, start_output: Callable[[], None], *, decode: Decode = decode_opus):
        """Reuse a shared SDK player without taking ownership of its lifetime."""
        self._output = output
        self._start_output = start_output
        self._decode = decode
        self._lock = threading.Lock()
        self._output_lock = threading.Lock()
        self._pending: bytes | None = None
        self._language: str | None = None
        self._cancel = threading.Event()
        self._worker: threading.Thread | None = None
        self._closed = False

    def play(self, clip: bytes, *, lang: str) -> bool:
        """Submit a verified clip, replacing any still-playing or pending clip."""
        with self._lock:
            if self._closed:
                return False
            self._cancel.set()
            self._pending = clip
            self._language = lang
            if self._worker is None:
                self._worker = threading.Thread(target=self._run, daemon=True, name="game-offline-audio")
                self._worker.start()
        return True

    def stop(self, *, lang: str) -> None:
        """Cancel this language's playback without flushing the shared SDK."""
        with self._lock:
            if self._language == lang:
                self._pending = None
                self._cancel.set()

    def close(self) -> None:
        """Cancel offline audio before LocalStream closes the shared SDK player."""
        with self._lock:
            self._closed = True
            self._pending = None
            self._cancel.set()
        # Only app shutdown waits for an in-flight SDK call. Neither RPC does.
        with self._output_lock:
            pass

    def _run(self) -> None:
        while True:
            with self._lock:
                clip, self._pending = self._pending, None
                if clip is None:
                    self._worker = None
                    self._language = None
                    return
                cancel = self._cancel = threading.Event()
            try:
                rate = self._output.get_output_audio_samplerate()
                if not 8000 <= rate <= 96000:
                    raise RuntimeError("SDK playback sample rate is unavailable")
                pcm = self._decode(clip, rate, cancel)
                if pcm.size > rate * MAX_CLIP_SECONDS:
                    raise RuntimeError("offline PCM exceeds its limit")
                with self._output_lock:
                    if pcm.size == 0 or cancel.is_set():
                        continue
                    self._start_output()
                # Keep a short lead over real time so scheduling jitter never
                # starves the player (stutter and crackle). Cancellation cannot
                # retract what is already queued: Stop lags by at most the lead.
                step = rate // 50
                started = time.monotonic()
                queued = 0.0
                for offset in range(0, pcm.size, step):
                    ahead = queued - (time.monotonic() - started)
                    if ahead > _LEAD_SECONDS and cancel.wait(ahead - _LEAD_SECONDS):
                        break
                    chunk = pcm[offset : offset + step]
                    with self._output_lock:
                        if cancel.is_set():
                            break
                        self._output.push_audio_sample(chunk)
                    queued += chunk.size / rate
            except Exception:
                logger.exception("Offline cue playback failed")
