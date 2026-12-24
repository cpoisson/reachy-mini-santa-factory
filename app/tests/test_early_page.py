"""The game page is served from the first second, and its /rpc waits for the app (early_page.py)."""

import json
import threading

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from starlette.websockets import WebSocketDisconnect

from reachy_mini_santa_factory.early_page import EARLY_RPC, EARLY_GAME, serve_early, retire_early


@pytest.fixture
def static_dir(tmp_path):
    """Make a static folder with the page and one module."""
    (tmp_path / "index.html").write_text("<p>splash</p>")
    (tmp_path / "main.js").write_text("console.log('start')")
    return tmp_path


def test_modules_load_and_rpc_says_starting(static_dir):
    """Before the app's routes, the modules load and /rpc answers 'starting'."""
    app = FastAPI()
    serve_early(app, static_dir)
    client = TestClient(app)

    assert client.get("/main.js").status_code == 200
    assert client.get("/").text == "<p>splash</p>"
    with client.websocket_connect("/rpc") as ws:
        ws.send_text(json.dumps({"jsonrpc": "2.0", "id": "game-1", "method": "game.config", "params": {}}))
        reply = json.loads(ws.receive_text())
    assert reply["id"] == "game-1"
    assert reply["error"]["data"]["reason"] == "starting"


def test_retire_removes_routes_and_closes_waiting_pages(static_dir):
    """Retiring removes both early routes and closes waiting sockets with 1012."""
    app = FastAPI()
    serve_early(app, static_dir)
    client = TestClient(app)

    with client.websocket_connect("/rpc") as ws:
        threading.Timer(0.1, retire_early, args=(app,)).start()
        with pytest.raises(WebSocketDisconnect) as closed:
            ws.receive_text()
    assert closed.value.code == 1012
    names = {getattr(route, "name", None) for route in app.router.routes}
    assert not names & {EARLY_GAME, EARLY_RPC}
    assert client.get("/main.js").status_code == 404
