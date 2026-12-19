import base64
import os
import sys

import cv2
import numpy as np
import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from main import app

API_KEY = os.getenv("AI_SERVICE_API_KEY", "nexaface-internal-ai-key-change-me")
HEADERS = {"X-Internal-API-Key": API_KEY}


def encode_img(img: np.ndarray) -> str:
    ok, buf = cv2.imencode(".jpg", img)
    assert ok
    return "data:image/jpeg;base64," + base64.b64encode(buf.tobytes()).decode("ascii")


def make_synthetic_face_canvas(width: int = 480, height: int = 360) -> np.ndarray:
    """Create a blank textured canvas (no real human face) for negative/rejection tests."""
    rng = np.random.default_rng(42)
    img = rng.integers(110, 140, size=(height, width, 3), dtype=np.uint8)
    return img


def test_health_endpoint():
    with TestClient(app) as client:
        res = client.get("/health")
        assert res.status_code == 200
        body = res.json()
        assert body["status"] == "ok"
        assert "YuNet" in body["models"]["detector"]
        assert "SFace" in body["models"]["recognizer"]


def test_requires_internal_api_key():
    with TestClient(app) as client:
        res = client.get("/api/v1/liveness/challenge")
        assert res.status_code == 401


def test_liveness_challenge_generation():
    with TestClient(app) as client:
        res = client.get("/api/v1/liveness/challenge", headers=HEADERS)
        assert res.status_code == 200
        data = res.json()
        assert data["challengeType"] in {"blink", "turn_left", "turn_right"}
        assert len(data["instruction"]) > 10


def test_detect_no_face_rejected():
    blank = make_synthetic_face_canvas()
    with TestClient(app) as client:
        res = client.post(
            "/api/v1/detect",
            headers=HEADERS,
            json={"frame": encode_img(blank)},
        )
        assert res.status_code == 200
        data = res.json()
        assert data["status"] == "no_face"
        assert data["faceCount"] == 0
        assert "position your face" in data["message"].lower()
