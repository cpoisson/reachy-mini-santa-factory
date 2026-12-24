"""Voice play: the children speak, the foreman acts on the game page through three tools.

The game page turns it on with ``game.voice {enabled: true}``. Then:

- the model gets the tools ``game_pick``, ``game_go`` and ``game_menu`` (``tools/``), and only then; the keys
  and the buttons still work too;
- each call is pushed to the page as a ``game.action`` notification: ``{call_id, type: "pick", id}``,
  ``{call_id, type: "go"}``, ``{call_id, type: "mode", id}`` or ``{call_id, type: "menu"}``, where ``id`` is a
  pick id or a mode id and ``call_id`` names the call (web/robot-rpc.js answers under ``call_id``);
- the page answers with ``game.action_result {id, ok, reason?}`` (``id`` is the ``call_id``), and the tool
  returns that verdict to the model; without an answer in time, it says that no game page is listening;
- the microphone may stay open up to ``max_open_seconds`` (30 by default, 120 at most) instead of 30;
- ``game.options {options}`` tells what the screen shows on each pick now, by the names a child may say
  (``{"red": ["le nounours", "ours"], ...}`` while the machine shows its parts, else ``null``), so that
  ``game_pick {name}`` finds a toy named by a child ("nounours" -> red). A name it cannot place is sent on to
  the page as the pick's ``id``: the page knows the names too, and refuses what it cannot find (``unknown``).

Everything here lives in memory for this run only; nothing is written to disk.
"""

import re
import uuid
import asyncio
import logging
import threading
import unicodedata
from typing import Any
from dataclasses import dataclass
from collections.abc import Callable
from concurrent.futures import Future, InvalidStateError


logger = logging.getLogger(__name__)

# The pick ids of the game's content/picks.json, and the seal each one carries.
PICK_IDS: tuple[str, ...] = ("red", "green", "yellow")
SEAL_IDS: tuple[str, ...] = ("heart", "tree", "star")
# The place on screen of each pick, as its arrow key: red on the left, green in the middle, yellow on the right.
# A child may name a place ("à gauche"): in the mail game it is the place a sack stands on when they answer.
PLACE_IDS: tuple[str, ...] = ("left", "middle", "right")
# The mode ids of the game's menu (content/scenes.json, plus the story), in the order of their keys 1 to 7.
MODE_IDS: tuple[str, ...] = ("story", "mail", "machine", "wrap", "sleigh", "flight", "choir")
GAME_VOICE_TOOL_NAMES: tuple[str, ...] = ("game_pick", "game_go", "game_menu")
# The game.action types the tools may push to the page; any other is refused before it is sent.
ACTION_TYPES: tuple[str, ...] = ("pick", "go", "mode", "menu")

DEFAULT_MIC_OPEN_SECONDS = 30.0
# 120 at most, so the privacy notice ("2 minutes at a stretch") holds whatever a page asks for.
MAX_MIC_OPEN_SECONDS = 120.0
DEFAULT_ACTION_TIMEOUT_SECONDS = 1.5
MIN_ACTION_TIMEOUT_SECONDS = 0.2
MAX_ACTION_TIMEOUT_SECONDS = 5.0

NO_PAGE = "no game page is listening"
VOICE_OFF = "voice play is off"

# Words a model may still send instead of an id, accents and case removed: the colours, the seals and the
# places, in the five languages of the game. The tool's description asks the model for the ids; this only
# catches a slip.
_PICK_WORDS: dict[str, str] = {
    **dict.fromkeys(("rouge", "red", "rojo", "roja", "vermelho", "vermelha", "rot", "rote", "coeur", "heart",
                     "corazon", "coracao", "herz"), "red"),
    **dict.fromkeys(("vert", "verte", "green", "verde", "grun", "grune", "gruen", "sapin", "arbre", "tree",
                     "abeto", "arbol", "arvore", "pinheiro", "baum", "tanne", "tannenbaum"), "green"),
    **dict.fromkeys(("jaune", "yellow", "amarillo", "amarilla", "amarelo", "amarela", "gelb", "gelbe", "etoile",
                     "star", "estrella", "estrela", "stern"), "yellow"),
    **dict.fromkeys(("left", "gauche", "izquierda", "esquerda", "links", "linke", "linken", "linker", "linkes"), "red"),
    **dict.fromkeys(("middle", "center", "centre", "milieu", "medio", "centro", "meio", "mitte", "mittlere",
                     "mittleren", "mittlerer", "mittleres"), "green"),
    **dict.fromkeys(("right", "droite", "derecha", "direita", "rechts", "rechte", "rechten", "rechter", "rechtes"),
                    "yellow"),
}  # fmt: skip
_REASON = re.compile(r"[a-z][a-z0-9_]{0,31}")
# game.options: a few names per pick, each a few words; a child's free words sent on to the page, at most this long.
MAX_OPTION_NAMES = 16
MAX_OPTION_CHARS = 40
MAX_NAME_CHARS = 60


def _plain(value: object) -> str:
    """Lower case, without accents or surrounding spaces."""
    folded = str(value).replace("œ", "oe").replace("Œ", "OE")
    text = unicodedata.normalize("NFKD", folded).encode("ascii", "ignore").decode("ascii")
    return text.strip().lower()


def normalize_mode(value: object) -> str | None:
    """Return the mode id for an id (accents and case ignored) or its key 1 to 7, else None."""
    if not isinstance(value, (str, int)) or isinstance(value, bool):
        return None
    plain = _plain(value)
    if plain in MODE_IDS:
        return plain
    if plain.isdigit() and 1 <= int(plain) <= len(MODE_IDS):
        return MODE_IDS[int(plain) - 1]
    return None


# How a child names the concert, accents removed, in the five languages of the game: the menu's label
# (the pack's modes.choir.label) and the usual word. A model should send "choir"; this catches a slip.
_CHOIR_WORDS: tuple[str, ...] = ("chorale", "choeur", "chant", "chants", "choir", "chor", "coro", "concert",
                                 "konzert", "concerto")  # fmt: skip


def mode_from_words(value: object) -> str | None:
    """Return the mode id a child's words name (an id, a key, or the concert by its name), else None."""
    mode = normalize_mode(value)
    if mode is not None:
        return mode
    if isinstance(value, str) and set(_words(value).split()) & set(_CHOIR_WORDS):
        return "choir"
    return None


def _words(value: object) -> str:
    """Return the words of a text, plain (see _plain), one space between them: "À gauche !" -> "a gauche"."""
    return " ".join(re.findall(r"[a-z0-9]+", _plain(value)))


Options = dict[str, tuple[str, ...]]


def clean_options(value: object) -> Options | None:
    """Keep the names of game.options as plain words, per pick id; return None when nothing usable is left.

    Raises ValueError on a shape that is not ``{pick id: [names]}`` or null.
    """
    if value is None:
        return None
    if not isinstance(value, dict):
        raise ValueError("options must be an object {pick id: [names]} or null")
    options: Options = {}
    for pick, names in value.items():
        if pick not in PICK_IDS:
            raise ValueError(f"unknown pick id in options: {pick!r}")
        if not isinstance(names, list) or not all(isinstance(name, str) for name in names):
            raise ValueError("each pick of options must give a list of names")
        kept = tuple(
            dict.fromkeys(
                words
                for words in (_words(name) for name in names[:MAX_OPTION_NAMES] if len(name) <= MAX_OPTION_CHARS)
                if words
            )
        )
        if kept:
            options[pick] = kept
    return options or None


def normalize_pick(value: object, options: Options | None = None) -> str | None:
    """Return the pick id named by a child's words, else None.

    An id, a place id, a colour, seal or place word of the five game languages, or a name of what a pick
    shows now (``options``, see clean_options: "le nounours" while the bear is on red). A few words are read
    as a whole ("à gauche", "le sac du milieu", "the left one", "c'est le lapin"): the first word or name that
    names a pick wins. A name given for two picks names none (ambiguous).
    """
    if not isinstance(value, str):
        return None
    plain = _plain(value)
    if plain in PICK_IDS:
        return plain
    if plain in PLACE_IDS:
        return PICK_IDS[PLACE_IDS.index(plain)]
    heard = f" {_words(value)} "
    if not heard.strip():
        return None
    owners: dict[str, set[str]] = {}
    for word, pick in (*((pick, pick) for pick in PICK_IDS), *_PICK_WORDS.items()):
        owners.setdefault(word, set()).add(pick)
    for pick, names in (options or {}).items():
        for name in names:
            owners.setdefault(name, set()).add(pick)
    best: tuple[int, int, str] | None = None  # (where, -length, pick)
    for words, picks in owners.items():
        if len(picks) != 1:
            continue  # ambiguous
        at = heard.find(f" {words} ")
        if at >= 0 and (best is None or (at, -len(words)) < best[:2]):
            best = (at, -len(words), next(iter(picks)))
    return best[2] if best else None


def clean_name(value: object) -> str | None:
    """Return a child's own words for a pick, plain and short, to send on to the page; None when nothing is left."""
    if not isinstance(value, str):
        return None
    words = _words(value)
    return words[:MAX_NAME_CHARS].strip() or None


def clean_reason(value: object) -> str:
    """Keep a short token from the page (``not_now``, ``already_poured``…); anything else becomes ``unknown``.

    The reason goes to the model, so free text from the page never does.
    """
    if isinstance(value, str) and _REASON.fullmatch(value):
        return value
    return "unknown"


@dataclass(frozen=True)
class Verdict:
    """The page's answer to one game.action."""

    ok: bool
    reason: str = ""


Broadcast = Callable[[str, dict[str, Any]], None]


class GameVoice:
    """Voice-play state for this run, shared by game.voice, the three tools and the microphone limit."""

    def __init__(self) -> None:
        """Start with voice play off."""
        self._lock = threading.Lock()
        self._broadcast: Broadcast | None = None
        self._pending: dict[str, Future[Verdict]] = {}
        self.enabled = False
        self.max_open_seconds = DEFAULT_MIC_OPEN_SECONDS
        self.action_timeout_seconds = DEFAULT_ACTION_TIMEOUT_SECONDS
        self.options: Options | None = None

    def reset(self) -> None:
        """Back to the start state (voice play off), keeping the broadcaster."""
        self.configure(False)
        self.action_timeout_seconds = DEFAULT_ACTION_TIMEOUT_SECONDS

    def set_broadcaster(self, broadcast: Broadcast | None) -> None:
        """Where game.action notifications go: the /rpc server's broadcast_threadsafe."""
        self._broadcast = broadcast

    def configure(
        self,
        enabled: bool,
        max_open_seconds: float | None = None,
        action_timeout_seconds: float | None = None,
    ) -> bool:
        """Turn voice play on or off; return whether the tools offered to the model changed.

        Turning it off restores the 30 s microphone limit and refuses the actions still waiting.
        """
        changed = enabled != self.enabled
        self.enabled = enabled
        self.max_open_seconds = (
            float(max_open_seconds) if enabled and max_open_seconds is not None else DEFAULT_MIC_OPEN_SECONDS
        )
        if action_timeout_seconds is not None:
            self.action_timeout_seconds = float(action_timeout_seconds)
        if not enabled:
            self.options = None
            with self._lock:
                waiting = list(self._pending.values())
            for future in waiting:
                _settle(future, Verdict(False, "voice_off"))
        return changed

    def set_options(self, options: Options | None) -> None:
        """Keep what the screen shows on each pick now, by name (game.options); None when nothing is nameable."""
        self.options = options or None

    def tools_enabled(self) -> bool:
        """Whether the model is offered the game tools."""
        return self.enabled

    def mic_open_limit_seconds(self) -> float:
        """How long the microphone may stay open before the app mutes it again."""
        return self.max_open_seconds if self.enabled else DEFAULT_MIC_OPEN_SECONDS

    def snapshot(self) -> dict[str, object]:
        """Return what game.config and game.voice report."""
        return {"enabled": self.enabled, "max_open_seconds": self.mic_open_limit_seconds()}

    async def request(self, action_type: str, **fields: str) -> dict[str, Any]:
        """Push one game.action to the page and wait for its verdict; return the tool's result for the model.

        ``{"result": "ok"}`` when the page did it; ``{"error": "refused: <reason>"}`` when it refused;
        ``{"error": "no game page is listening"}`` when no answer came in time.
        """
        if action_type not in ACTION_TYPES:
            return {"error": "refused: unknown_action"}
        if not self.enabled:
            return {"error": VOICE_OFF}
        broadcast = self._broadcast
        if broadcast is None:
            return {"error": NO_PAGE}
        action_id = uuid.uuid4().hex[:12]
        future: Future[Verdict] = Future()
        with self._lock:
            self._pending[action_id] = future
        try:
            broadcast("game.action", {"call_id": action_id, "type": action_type, **fields})
            verdict = await asyncio.wait_for(asyncio.wrap_future(future), timeout=self.action_timeout_seconds)
        except asyncio.TimeoutError:
            logger.info("game.action %s (%s): no answer from a game page", action_id, action_type)
            return {"error": NO_PAGE}
        finally:
            with self._lock:
                self._pending.pop(action_id, None)
        logger.info("game.action %s (%s): %s", action_id, action_type, "ok" if verdict.ok else verdict.reason)
        if verdict.ok:
            return {"result": "ok"}
        return {"error": f"refused: {verdict.reason}"}

    def resolve(self, action_id: str, ok: bool, reason: object = None) -> bool:
        """Hand the page's verdict to the waiting tool; return False when nothing waits for it (late, unknown)."""
        with self._lock:
            future = self._pending.get(action_id)
        if future is None:
            return False
        return _settle(future, Verdict(True) if ok else Verdict(False, clean_reason(reason)))


def _settle(future: "Future[Verdict]", verdict: Verdict) -> bool:
    """Set a verdict unless the tool already stopped waiting; first answer wins."""
    try:
        future.set_result(verdict)
    except InvalidStateError:
        return False
    return True


GAME_VOICE = GameVoice()
