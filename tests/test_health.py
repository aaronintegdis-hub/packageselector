import os
from fastapi.testclient import TestClient

from ai_blueprint_service.app.main import app


client = TestClient(app)


def test_healthz():
    resp = client.get("/healthz")
    assert resp.status_code == 200
    assert resp.json().get("status") == "ok"


def test_readyz():
    resp = client.get("/readyz")
    assert resp.status_code == 200
    assert resp.json().get("status") == "ready"
