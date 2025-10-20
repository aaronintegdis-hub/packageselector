AI/ML Blueprint Parsing Service

Overview
- FastAPI service that accepts blueprint metadata, retrieves source files (S3 or local), runs OCR/CV parsing (mock provider by default), and returns structured takeoff data.
- Implements service-token authentication, health/readiness checks, structured logging, and retry-safe job handling with idempotency keys.

Endpoints
- GET /healthz: Liveness check
- GET /readyz: Readiness check (storage write check)
- POST /v1/parse: Start parsing a blueprint (synchronous in this version)
  Request body:
  {
    "metadata": {
      "project_id": "p123",
      "blueprint_id": "b001",
      "source": "s3 | local",
      "s3_uri": "s3://bucket/key" | null,
      "s3_bucket": "bucket" | null,
      "s3_key": "key" | null,
      "local_path": "tests/samples/sample_blueprint1.txt" | null,
      "features": ["windows", "doors"]
    },
    "options": {
      "provider": "mock",
      "accuracy_threshold": 0.8,
      "idempotency_key": "client-unique-key"
    }
  }
  Response body: { job_id, status, result, error }
- GET /v1/jobs/{job_id}: Fetch job status/result.

Authentication
- Header: Authorization: Bearer <token>
- Configure allowed tokens via env var SERVICE_TOKENS (comma-separated). If unset, auth is permissive for development.

OCR/CV Providers
- mock (default): Deterministic parser that reads UTF-8 text files with key=value tokens per line. For binary inputs, it requests manual review.
- openai_vision (planned): Integrate with OpenAI Vision API. Not included by default to avoid external dependencies.

Manual Review and Limitations
- If item confidences are below accuracy_threshold or the provider cannot extract data (e.g., binary blueprints under the mock provider), the service marks requires_manual_review=true and includes notes. This is intended for human validation workflows as a fallback.

S3 Access
- Uses boto3. Supports s3://bucket/key or bucket+key fields.
- Retries with exponential backoff on transient errors. Configure via env:
  - AWS_REGION
  - AWS_S3_ENDPOINT (optional for S3-compatible stores)
  - S3_MAX_ATTEMPTS (default 3)
  - S3_BACKOFF_SECONDS (default 1.0)

Local Development
- Python 3.11
- pip install -r ai_blueprint_service/requirements.txt
- Run: uvicorn ai_blueprint_service.app.main:app --reload
- Or via Docker: docker build -t blueprint-parser:local ai_blueprint_service && docker run -p 8000:8000 blueprint-parser:local
- Or via Compose: docker compose -f ai_blueprint_service/docker-compose.yml up --build

Testing
- pytest
- Includes sample text blueprints under tests/samples.

Deployment
- Dockerfile provided in ai_blueprint_service/
- Helm chart under ai_blueprint_service/charts/blueprint-parser for Kubernetes (basic deployment/service)
- docker-compose.yml for local and development use

Environment Variables
- LOG_LEVEL: INFO, DEBUG, etc.
- LOG_FORMAT: json (default) or text
- SERVICE_TOKENS: Comma-separated list of allowed Bearer tokens
- DATA_DIR: Directory for storing job metadata (default ai_blueprint_service/data)

