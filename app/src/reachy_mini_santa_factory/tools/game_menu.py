"""Santa Factory: voice play, a workshop or the game menu when a child wants to play something else (see game_voice.py)."""

import asyncio
import logging
from typing import Any, Dict

from reachy_mini_santa_factory.game_voice import NO_PAGE, MODE_IDS, GAME_VOICE, clean_name, mode_from_words
from reachy_mini_santa_factory.tools.core_tools import Tool, ToolDependencies


logger = logging.getLogger(__name__)

# A workshop asked for in the middle of another one: the menu first, then the workshop, once the menu waits.
_NOT_NOW = "refused: not_now"
_RETRIES = 4
_RETRY_DELAY_SECONDS = 0.8


class GameMenu(Tool):
    """Start a workshop (a mode 1 to 7), the choir, a carol, or go back to the game menu."""

    name = "game_menu"
    description = (
        "Start a game on the screen when a child names a workshop or its number, or go back to the menu when "
        "they want to play something else or stop. "
        "story or 1: the whole story, all the workshops in order. "
        "mail or 2: the mail (courrier, correo, Post, correio). "
        "machine or 3: the present machine (machine, máquina, Maschine). "
        "wrap or 4: the wrapping (emballage, envoltorio, Einpacken, embrulho). "
        "sleigh or 5: the sleigh (traîneau, trineo, Schlitten, trenó). "
        "flight or 6: the round, take-off and delivery (tournée, vol, reparto, Tour, entregas). "
        "choir or 7: the choir, the ducks sing a carol (la chorale, the choir, der Chor, el coro, o coro). "
        "On the choir's page of carols, pass the name of the carol the child said, as they said it "
        "(Jingle Bells, Vive le vent, Mon beau sapin, O Tannenbaum, Les anges): the game finds the carol. "
        "Leave the argument out to go back to the menu. Call it at once, without asking for confirmation. "
        "Returns ok, or why the game refused."
    )
    # The page's own [USINE] message follows a success; a refusal comes back as an error, which the realtime
    # handler always answers aloud.
    needs_response = False
    parameters_schema: Dict[str, Any] = {
        "type": "object",
        "properties": {
            "game": {
                "type": "string",
                "description": (
                    "The mode id (story, mail, machine, wrap, sleigh, flight, choir), or its number 1 to 7; on the "
                    "page of carols, the carol's name as the child said it. Leave it out for the menu."
                ),
            },
        },
        "required": [],
    }

    async def __call__(self, deps: ToolDependencies, **kwargs: Any) -> Dict[str, Any]:
        """Ask the game page to start a mode, or to go back to its menu."""
        wanted = kwargs.get("game")
        if wanted in (None, ""):
            logger.info("Tool call: game_menu")
            return await GAME_VOICE.request("menu")
        mode = mode_from_words(wanted)
        if mode is None:
            # Not a workshop: on the page of carols, the child's words name a carol; the page knows them and
            # refuses what it cannot find.
            mode = clean_name(wanted)
        if mode is None:
            return {"error": f"game must be one of {', '.join(MODE_IDS)}, 1 to 7, or a carol's name"}
        logger.info("Tool call: game_menu game=%s", mode)
        result = await GAME_VOICE.request("mode", id=mode)
        if result.get("error") != _NOT_NOW or mode not in MODE_IDS:
            return result  # a carol's name never leaves the game in progress
        # A game is in progress: the menu first, then the mode once the menu waits for it.
        if "error" in await GAME_VOICE.request("menu"):
            return result
        for _ in range(_RETRIES):
            await asyncio.sleep(_RETRY_DELAY_SECONDS)
            result = await GAME_VOICE.request("mode", id=mode)
            if result.get("error") not in (_NOT_NOW, NO_PAGE):
                return result
        return result
