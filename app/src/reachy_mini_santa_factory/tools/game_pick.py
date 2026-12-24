"""Santa Factory: voice play, the foreman presses the pick a child names (see game_voice.py)."""

import logging
from typing import Any, Dict

from reachy_mini_santa_factory.game_voice import PICK_IDS, PLACE_IDS, GAME_VOICE, clean_name, normalize_pick
from reachy_mini_santa_factory.tools.core_tools import Tool, ToolDependencies


logger = logging.getLogger(__name__)


class GamePick(Tool):
    """Choose one of the three picks (red, green, yellow: left, middle, right) on the screen."""

    name = "game_pick"
    description = (
        "Choose a colour on the screen when a child says one, or a place: left, middle or right. Map the word, in "
        "any language, to its id: "
        "red/rouge/rojo/vermelho/rot or the heart/coeur/corazon/coracao/Herz -> red; "
        "green/vert/verde/gruen or the tree/sapin/abeto/arbol/arvore/Tanne -> green; "
        "yellow/jaune/amarillo/amarelo/gelb or the star/etoile/estrella/estrela/Stern -> yellow. "
        "A place is a pick too: on the left (gauche, izquierda, esquerda, links) -> red; in the middle or the "
        "centre (milieu, centre, medio, centro, meio, Mitte) -> green; on the right (droite, derecha, direita, "
        "rechts) -> yellow. In the mail game the bags move: the place is where a bag stands when the child answers. "
        "At the machine a child may instead name what they see (le nounours, the bunny, el dino, die Rakete, as "
        "rodas): pass their own words in name, the game knows where each part is. Accept short forms and rough "
        "phrases. One pick per call, one at a time: if the child names several, choose the first only, then wait "
        "for the next. Call it at once, without asking for confirmation. Returns ok, or why the game refused "
        "(unknown: that name or colour is not on the screen now; ask again for the place)."
    )
    # The result of a pick is described by the page's own [USINE] message; a refusal comes back as an error,
    # which the realtime handler always answers aloud.
    needs_response = False
    parameters_schema = {
        "type": "object",
        "properties": {
            "pick": {
                "type": "string",
                "enum": [*PICK_IDS, *PLACE_IDS],
                "description": (
                    "The colour id: red (the heart, on the left), green (the tree, in the middle) or yellow (the "
                    "star, on the right); or the place: left, middle or right."
                ),
            },
            "name": {
                "type": "string",
                "description": (
                    "Instead of pick: the child's own words for what they chose, as they said them, when they name "
                    "what the screen shows (a toy or a part at the machine: nounours, lapin, dino, roulettes)."
                ),
            },
        },
        "required": [],
    }

    async def __call__(self, deps: ToolDependencies, **kwargs: Any) -> Dict[str, Any]:
        """Ask the game page to take the pick: a pick or place id, or a name of what a pick shows now."""
        name = kwargs.get("name")
        options = GAME_VOICE.options
        # The child's own words first: a toy named at the machine, or a place or colour said in a few words.
        pick = normalize_pick(name, options) if name is not None else None
        if pick is None:
            pick = normalize_pick(kwargs.get("pick"))
        if pick is not None:
            logger.info("Tool call: game_pick pick=%s", pick)
            return await GAME_VOICE.request("pick", id=pick)
        words = clean_name(name)
        if words is None:
            return {"error": f"pick must be one of {', '.join((*PICK_IDS, *PLACE_IDS))}, or name what the child said"}
        # A name the app cannot place: the page knows what it shows, and refuses what it cannot find.
        logger.info("Tool call: game_pick name sent on to the page")
        return await GAME_VOICE.request("pick", id=words)
