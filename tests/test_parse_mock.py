import json
import os

from fastapi.testclient import TestClient

from ai_blueprint_service.app.main import app


client = TestClient(app)


def test_parse_mock_local_text_and_idempotency(tmp_path):
    # Ensure permissive auth
    os.environ.pop("SERVICE_TOKENS", None)

    # Create a temporary sample blueprint text file
    sample = tmp_path / "blueprint.txt"
    sample.write_text(
        """
        item=door quantity=3 unit=count confidence=0.95
        item=window quantity=5 unit=count confidence=0.9
        item=room quantity=2 unit=count confidence=0.85
        """
    )

    body = {
        "metadata": {
            "project_id": "proj-123",
            "blueprint_id": "bp-001",
            "source": "local",
            "local_path": str(sample),
        },
        "options": {
            "provider": "mock",
            "accuracy_threshold": 0.8,
            "idempotency_key": "abc-123",
        },
    }

    r1 = client.post("/v1/parse", json=body)
    assert r1.status_code == 200, r1.text
    data1 = r1.json()
    assert data1["status"] == "completed"
    assert data1["result"]["requires_manual_review"] is False
    assert len(data1["result"]["items"]) == 3

    # Repeat with same idempotency key
    r2 = client.post("/v1/parse", json=body)
    assert r2.status_code == 200
    data2 = r2.json()
    assert data2["job_id"] == data1["job_id"]

    # Fetch job status
    job_id = data1["job_id"]
    r3 = client.get(f"/v1/jobs/{job_id}")
    assert r3.status_code == 200
    assert r3.json()["status"] == "completed"
