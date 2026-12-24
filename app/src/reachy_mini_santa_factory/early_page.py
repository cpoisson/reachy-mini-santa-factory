"""The game page from the first second the app's web server answers.

The framework (ReachyMiniApp) starts the server on port 7860 before ``run()``, and serves ``/`` (our
``index.html``) and ``/static`` at once. The rest of what the page needs (its modules at the root,
``/rpc``) is mounted by ``LocalStream._init_settings_ui_if_needed`` a few seconds later. The desktop
app opens its panel as soon as the address answers, so the page got its splash, then 404s for its
modules, and stayed on the splash.

``serve_early`` mounts, right after the framework has built its app:
- ``static/`` at the root, so the page's modules load at once and the splash goes on to the start;
- a ``/rpc`` that only says "starting": the page sees the app is there and waits for it on its
  splash, instead of deciding there is no robot.
``retire_early`` removes both before the real routes are added, and closes the waiting sockets so
the page reconnects to the real ``/rpc``.
"""

from __future__ import annotations
import json
import asyncio
import logging
import threading
from typing import Any
from pathlib import Path

from fastapi import WebSocket, WebSocketDisconnect


logger = logging.getLogger(__name__)

EARLY_GAME = "game_early"
EARLY_RPC = "rpc_early"
SERVICE_RESTART = 1012  # WebSocket close code: come back in a moment

_ready = threading.Event()


def _starting_reply(raw: str) -> str | None:
    """Answer one JSON-RPC message while the app starts; None for a notification."""
    try:
        message = json.loads(raw)
    except ValueError:
        return None
    if not isinstance(message, dict) or message.get("id") is None:
        return None
    return json.dumps(
        {
            "jsonrpc": "2.0",
            "id": message["id"],
            "error": {"code": -32000, "message": "the app is starting", "data": {"reason": "starting"}},
        }
    )


def serve_early(app: Any, static_dir: Path) -> None:
    """Serve the game page and a waiting ``/rpc`` until the app's own routes are mounted."""
    from starlette.staticfiles import StaticFiles

    try:
        from reachy_mini.daemon.app.middleware import is_trusted_origin
    except Exception:  # pragma: no cover - older SDK

        def is_trusted_origin(origin: str) -> bool:
            return True

    _ready.clear()

    async def _rpc_starting(websocket: WebSocket) -> None:
        origin = websocket.headers.get("origin")
        if origin is not None and not is_trusted_origin(origin):
            await websocket.close(code=1008)
            return
        await websocket.accept()
        try:
            while not _ready.is_set():
                try:
                    raw = await asyncio.wait_for(websocket.receive_text(), timeout=0.25)
                except asyncio.TimeoutError:
                    continue
                reply = _starting_reply(raw)
                if reply is not None:
                    await websocket.send_text(reply)
            await websocket.close(code=SERVICE_RESTART)
        except (WebSocketDisconnect, RuntimeError):
            pass

    app.add_api_websocket_route("/rpc", _rpc_starting, name=EARLY_RPC)
    if static_dir.is_dir():
        # Mounted last: the framework's / and /static keep answering first.
        app.mount("/", StaticFiles(directory=str(static_dir), html=True), name=EARLY_GAME)
    logger.info("Game page served early from %s", static_dir)


def retire_early(app: Any) -> None:
    """Remove the early routes (the real ones follow) and send the waiting pages to the real ``/rpc``."""
    routes = getattr(getattr(app, "router", None), "routes", None)
    if routes is not None:
        routes[:] = [route for route in routes if getattr(route, "name", None) not in (EARLY_GAME, EARLY_RPC)]
    _ready.set()
