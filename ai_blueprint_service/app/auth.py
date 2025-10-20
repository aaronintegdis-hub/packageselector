import os
from typing import List, Optional

from fastapi import Depends, HTTPException, Security
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer


security = HTTPBearer(auto_error=False)


def _load_allowed_tokens() -> List[str]:
    tokens = os.getenv("SERVICE_TOKENS", "").strip()
    if not tokens:
        return []
    return [t.strip() for t in tokens.split(",") if t.strip()]


async def require_service_token(
    credentials: Optional[HTTPAuthorizationCredentials] = Security(security),
):
    allowed = _load_allowed_tokens()
    # If no tokens configured, allow all (development mode)
    if not allowed:
        return None
    if credentials is None or not credentials.scheme.lower() == "bearer":
        raise HTTPException(status_code=401, detail="Missing or invalid token")
    token = credentials.credentials
    if token not in allowed:
        raise HTTPException(status_code=403, detail="Forbidden")
    return None
