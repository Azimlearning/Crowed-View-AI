"""
API tests that need no camera or model: layout profiles and the reference image.

Run: python -m pytest backend -v
"""
import sys
from pathlib import Path

import cv2
import numpy as np
import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).parent))

import app as api  # noqa: E402


@pytest.fixture
def client(tmp_path, monkeypatch):
    layouts = tmp_path / "layouts"
    layouts.mkdir()
    monkeypatch.setattr(api, "LAYOUTS_DIR", layouts)
    monkeypatch.setattr(api, "BACKGROUND_IMG_PATH", tmp_path / "background.jpg")
    return TestClient(api.app)  # not used as a context manager, so no camera starts


def test_layout_round_trip(client):
    body = {"name": "TEST 4  - V5 STAGE", "zones": [{"name": "VIP", "seats": []}]}
    assert client.post("/api/layouts/save", json=body).status_code == 200
    assert client.get("/api/layouts").json()["layouts"] == [body["name"]]
    assert client.get(f"/api/layouts/load/{body['name']}").json() == body


@pytest.mark.parametrize("name", ["../escape", "..\\escape", "a/b", ".hidden", "x" * 65])
def test_layout_names_cannot_leave_the_folder(client, tmp_path, name):
    response = client.post("/api/layouts/save", json={"name": name, "zones": []})
    assert response.status_code == 400
    assert not list(tmp_path.rglob("*.json"))


def test_rename_rejects_a_path(client):
    client.post("/api/layouts/save", json={"name": "one", "zones": []})
    response = client.patch("/api/layouts/one/rename", json={"new_name": "../two"})
    assert response.status_code == 400
    assert client.get("/api/layouts").json()["layouts"] == ["one"]


def test_background_image_lifecycle(client):
    assert client.head("/api/background-image").status_code == 404
    png = cv2.imencode(".png", np.zeros((8, 8, 3), np.uint8))[1].tobytes()
    assert client.post("/api/upload-background", files={"file": ("a.png", png, "image/png")}).status_code == 200
    assert client.head("/api/background-image").status_code == 200
    assert client.get("/api/background-image").headers["content-type"] == "image/jpeg"
    assert client.delete("/api/background").status_code == 200
    assert client.head("/api/background-image").status_code == 404


def test_data_folder_is_not_served(client):
    assert client.get("/static/config.json").status_code == 404
