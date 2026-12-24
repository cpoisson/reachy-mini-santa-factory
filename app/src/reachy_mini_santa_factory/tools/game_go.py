"""Santa Factory: voice play, Go: open the door, pull the lever, take off (see game_voice.py)."""

import logging
from typing import Any, Dict

from reachy_mini_santa_factory.game_voice import GAME_VOICE
from reachy_mini_santa_factory.tools.core_tools import Tool, ToolDependencies


logger = logging.getLogger(__name__)


class GameGo(Tool):
    """Press Go on the screen."""

    name = "game_go"
    description = (
        "Press Go when a child says the magic word abracadabra (Abrakadabra), or go, let's go, vas-y, allez, "
        "c'est parti, en avant, vamos, adelante, vai, em frente, los, auf geht's, or wants to open the door, pull the "
        "lever or validate. Accept a rough abracadabra. Call it at once, without asking for confirmation. "
        "Returns ok, or why the game refused (not_now: nothing waits for Go right now)."
    )
    # The page's own [USINE] message follows a success; a refusal comes back as an error, which the realtime
    # handler always answers aloud.
    needs_response = False
    parameters_schema: Dict[str, Any] = {"type": "object", "properties": {}, "required": []}

    async def __call__(self, deps: ToolDependencies, **kwargs: Any) -> Dict[str, Any]:
        """Ask the game page to press Go."""
        logger.info("Tool call: game_go")
        return await GAME_VOICE.request("go")
