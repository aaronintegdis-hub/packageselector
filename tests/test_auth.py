import os
from contextlib import contextmanager

from fastapi.testclient import TestClient

from ai_blueprint_service.app.main import app


@contextmanager
def set_env(**env):
    old = {k: os.environ.get(k) for k in env}
    try:
        os.environ.update({k: v for k, v in env.items() if v is not None})
        yield
    finally:
        for k, v in old.items():
            if v is None:
                os.environ.pop(k, None)
            else:
                os.environ[k] = v


def test_auth_required_when_tokens_set():
    with set_env(SERVICE_TOKENS="secret-token"):
        client = TestClient(app)
        # Missing token
        r = client.post("/v1/parse", json={
            "metadata": {
                "project_id": "p1",
                "blueprint_id": "b1",
                "source": "local",
                "local_path": "tests/samples/sample_blueprint1.txt"
            }
        })
        assert r.status_code == 401

        # Wrong token
        r = client.post("/v1/parse", headers={"Authorization": "Bearer wrong"}, json={
            "metadata": {
                "project_id": "p1",
                "blueprint_id": "b1",
                "source": "local",
                "local_path": "tests/samples/sample_blueprint1.txt"
            }
        })
        assert r.status_code == 403

        # Correct token
        r = client.post("/v1/parse", headers={"Authorization": "Bearer secret-token"}, json={
            "metadata": {
                "project_id": "p1",
                "blueprint_id": "b1",
                "source": "local",
                "local_path": "tests/samples/sample_blueprint1.txt"
            }
        })
        assert r.status_code == 200
