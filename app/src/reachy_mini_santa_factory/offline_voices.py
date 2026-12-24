"""Install pinned, manifest-driven offline voice packs, one snapshot per language."""

import os
import re
import json
import stat
import asyncio
import hashlib
import tempfile
from typing import BinaryIO
from pathlib import Path
from dataclasses import dataclass

import httpx


LANGUAGES = ("fr", "en", "de", "es", "pt")
PACK_VERSION = "full-v1"
PACK_REVISION = "29da0f43f5677bc1d2acf82063735a23ea122f63"  # Hugging Face dataset commit SHA, never a branch or tag.
DATASET_URL = "https://huggingface.co/datasets/cpoisson/santa-factory-voices/resolve/"
DOWNLOAD_TIMEOUT = 100.0
HTTP_TIMEOUT = httpx.Timeout(12.0, connect=5.0)
MANIFEST_LIMIT = 4 * 1024 * 1024
PACK_LIMIT = 16 * 1024 * 1024  # per language
CLIP_LIMIT = 256 * 1024
MAX_CLIP_SECONDS = 15
PARALLEL_DOWNLOADS = 8
# Hugging Face may serve a pinned resolve from its cache or a signed CDN link.
DOWNLOAD_HOSTS = frozenset(
    {
        "huggingface.co",
        "cas-bridge.xethub.hf.co",
        "cdn-lfs.huggingface.co",
        "cdn-lfs.hf.co",
        "cdn-lfs-us-1.hf.co",
        "cdn-lfs-eu-1.hf.co",
    }
)


class PackError(Exception):
    """The download or snapshot does not match the pack contract."""


@dataclass(frozen=True)
class Clip:
    """A clip's verified identity and location within the local snapshot."""

    path: str
    size: int
    duration_ms: int
    sha256: str
    offset: int


def _index(data: bytes, lang: str) -> dict[tuple[str, int], Clip]:
    manifest = json.loads(data)
    if (
        not isinstance(manifest, dict)
        or type(manifest.get("schema_version")) is not int
        or manifest["schema_version"] != 2
        or manifest.get("pack_version") != PACK_VERSION
        or manifest.get("codec") != "opus"
        or not isinstance(manifest.get("languages"), dict)
    ):
        raise PackError("unexpected voice manifest")
    section = manifest["languages"].get(lang)
    entries = section.get("clips") if isinstance(section, dict) else None
    if not isinstance(entries, list) or not entries:
        raise PackError("no clips for requested language")

    index = {}
    offset = 4 + len(data)  # header: big-endian manifest length, then its exact bytes
    for entry in entries:
        if not isinstance(entry, dict):
            raise PackError("invalid manifest clip")
        category, variant = entry.get("category"), entry.get("variant")
        size, seconds, sha256 = entry.get("bytes"), entry.get("seconds"), entry.get("sha256")
        if (
            not isinstance(category, str)
            or not re.fullmatch(r"[a-z][a-z0-9_]{0,63}", category)
            or type(variant) is not int
            or not 0 <= variant < 1000
            or entry.get("path") != f"voices/{lang}/{category}/{variant}.opus"
            or not isinstance(entry.get("text"), str)
            or not entry["text"].strip()
            or type(size) is not int
            or not 0 < size <= CLIP_LIMIT
            or type(seconds) not in (int, float)
            or not 0.001 <= seconds <= MAX_CLIP_SECONDS
            or not isinstance(sha256, str)
            or not re.fullmatch(r"[0-9a-f]{64}", sha256)
        ):
            raise PackError("invalid manifest clip metadata")
        key = (category, variant)
        if key in index or offset + size - 4 - len(data) > PACK_LIMIT:
            raise PackError("duplicate clip or oversized language pack")
        index[key] = Clip(entry["path"], size, round(seconds * 1000), sha256, offset)
        offset += size
    return index


async def _fetch(
    client: httpx.AsyncClient, path: str, limit: int, *, output: BinaryIO, clip: Clip | None = None
) -> None:
    url = httpx.URL(f"{DATASET_URL}{PACK_REVISION}/{path}")
    for _ in range(4):
        if url.scheme != "https" or url.host not in DOWNLOAD_HOSTS or url.port not in (None, 443) or url.userinfo:
            raise PackError("unexpected download redirect")
        # Do not forward cookies issued by a previous response, even within HF.
        client.cookies.clear()
        async with client.stream("GET", url) as response:
            if response.is_redirect:
                location = response.headers.get("location")
                if not location:
                    raise PackError("invalid download redirect")
                url = url.join(location)
                continue
            response.raise_for_status()
            if (
                response.status_code != 200
                or response.headers.get("content-encoding", "identity").lower() != "identity"
            ):
                raise PackError("unexpected download response")
            declared = response.headers.get("content-length")
            if declared is not None and (
                not declared.isascii()
                or not declared.isdecimal()
                or len(declared) > 10
                or int(declared) > limit
                or (clip is not None and int(declared) != limit)
            ):
                raise PackError("unexpected download size")
            received = 0
            digest = hashlib.sha256()
            async for block in response.aiter_raw():
                if received + len(block) > limit:
                    raise PackError("download exceeds size limit")
                if clip is not None:
                    # No await between seek and write: concurrent requests fill disjoint ranges.
                    output.seek(clip.offset + received)
                    digest.update(block)
                output.write(block)
                received += len(block)
            if declared is not None and received != int(declared):
                raise PackError("incomplete download")
            if clip is not None and (received != limit or digest.hexdigest() != clip.sha256):
                raise PackError("voice clip failed verification")
            return
    raise PackError("too many download redirects")


class VoicePack:
    """An atomically replaced file per language and pinned revision, with no sidecar index."""

    def __init__(self, directory: Path, *, transport: httpx.AsyncBaseTransport | None = None):
        """Use the app instance directory (or its app-owned cache fallback)."""
        self._directory = directory
        self._transport = transport
        self._downloading = {lang: asyncio.Lock() for lang in LANGUAGES}

    @property
    def languages(self) -> tuple[str, ...]:
        """Advertise the pack only once a deployment sets its immutable revision."""
        return LANGUAGES if re.fullmatch(r"[0-9a-f]{40}", PACK_REVISION) else ()

    def _file(self, lang: str) -> Path:
        return self._directory / f"offline-voices-{lang}-{PACK_VERSION}-{PACK_REVISION}.pack"

    @staticmethod
    def _read_index(stream: BinaryIO, lang: str) -> dict[tuple[str, int], Clip]:
        info = os.fstat(stream.fileno())
        if not stat.S_ISREG(info.st_mode):
            raise PackError("not a regular snapshot file")
        size = int.from_bytes(stream.read(4), "big")
        if not 0 < size <= MANIFEST_LIMIT:
            raise PackError("invalid snapshot manifest size")
        index = _index(stream.read(size), lang)
        end = next(reversed(index.values()))
        if info.st_size != end.offset + end.size:
            raise PackError("incomplete snapshot")
        return index

    @staticmethod
    def _read_clip(stream: BinaryIO, clip: Clip) -> bytes:
        stream.seek(clip.offset)
        data = stream.read(clip.size)
        if len(data) != clip.size or hashlib.sha256(data).hexdigest() != clip.sha256:
            raise PackError("corrupt snapshot clip")
        return data

    def _open(self, lang: str) -> BinaryIO:
        fd = os.open(self._file(lang), os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
        return os.fdopen(fd, "rb")

    @staticmethod
    def _status(supported: bool, size: int = 0) -> dict[str, object]:
        return {"supported": supported, "ready": size > 0, "version": PACK_VERSION if size else None, "bytes": size}

    def status(self, lang: str) -> dict[str, object]:
        """Report ready only for a complete, verified local pack, with no network access."""
        if lang not in self.languages:
            return self._status(False)
        try:
            with self._open(lang) as stream:
                index = self._read_index(stream, lang)
                size = sum(len(self._read_clip(stream, clip)) for clip in index.values())
                return self._status(True, size)
        except (PackError, ValueError, OSError, RecursionError):
            return self._status(True)

    def clip(self, lang: str, category: str, variant: int) -> tuple[bytes, int] | None:
        """Return only a manifest-listed clip whose bytes still match its digest."""
        if lang not in self.languages or not isinstance(category, str) or type(variant) is not int:
            return None
        try:
            with self._open(lang) as stream:
                clip = self._read_index(stream, lang).get((category, variant))
                if clip is not None:
                    return self._read_clip(stream, clip), clip.duration_ms
        except (PackError, ValueError, OSError, RecursionError):
            pass
        return None

    async def download(self, lang: str) -> dict[str, object]:
        """Fetch only this language anonymously; do not replace the cache until verified."""
        if lang not in self.languages:
            raise PackError("unsupported offline language")
        lock = self._downloading[lang]
        if lock.locked():
            raise PackError("voice pack download is already running for this language")
        async with lock:
            current = self.status(lang)
            if current["ready"]:
                return current
            self._directory.mkdir(mode=0o700, parents=True, exist_ok=True)
            fd, staging = tempfile.mkstemp(prefix=".offline-voices-", dir=self._directory)
            try:
                with os.fdopen(fd, "w+b") as stream:
                    async with (
                        asyncio.timeout(DOWNLOAD_TIMEOUT),
                        httpx.AsyncClient(
                            trust_env=False,
                            timeout=HTTP_TIMEOUT,
                            follow_redirects=False,
                            headers={"Accept-Encoding": "identity"},
                            transport=self._transport,
                        ) as client,
                    ):
                        stream.write(b"\x00" * 4)
                        await _fetch(client, "manifest.json", MANIFEST_LIMIT, output=stream)
                        size = stream.tell() - 4
                        stream.seek(0)
                        stream.write(size.to_bytes(4, "big"))
                        index = _index(stream.read(size), lang)
                        clips = list(index.values())
                        for start in range(0, len(clips), PARALLEL_DOWNLOADS):
                            results = await asyncio.gather(
                                *(
                                    _fetch(client, clip.path, clip.size, output=stream, clip=clip)
                                    for clip in clips[start : start + PARALLEL_DOWNLOADS]
                                ),
                                return_exceptions=True,
                            )
                            for result in results:
                                if isinstance(result, BaseException):
                                    raise result
                    stream.flush()
                    os.fsync(stream.fileno())
                os.replace(staging, self._file(lang))
                return self._status(True, sum(clip.size for clip in clips))
            finally:
                Path(staging).unlink(missing_ok=True)
