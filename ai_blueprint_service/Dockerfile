# syntax=docker/dockerfile:1

FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app

# Install system deps (e.g., for boto3 SSL, etc.)
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

COPY ai_blueprint_service/requirements.txt /app/requirements.txt
RUN pip install -r /app/requirements.txt

COPY ai_blueprint_service /app/ai_blueprint_service

EXPOSE 8000

CMD ["uvicorn", "ai_blueprint_service.app.main:app", "--host", "0.0.0.0", "--port", "8000"]
