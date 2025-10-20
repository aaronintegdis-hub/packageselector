from __future__ import annotations

import os

from fastapi import FastAPI

from .api import router
from .logging_config import configure_logging


def create_app() -> FastAPI:
    configure_logging()
    app = FastAPI(
        title="AI/ML Blueprint Parsing Service",
        version=os.getenv("APP_VERSION", "0.1.0"),
        docs_url="/docs",
        redoc_url="/redoc",
        openapi_url="/openapi.json",
    )
    app.include_router(router)
    return app


app = create_app()


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("ai_blueprint_service.app.main:app", host="0.0.0.0", port=int(os.getenv("PORT", "8000")), reload=False)
