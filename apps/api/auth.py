"""HMAC-SHA256 Signed Tenant Authentication & Strict CORS Policy (`apps/api/auth.py`).

Provides:
- `create_tenant_token(user_id, org_id, ttl_seconds)` & `verify_tenant_token(token)` using HMAC-SHA256.
- `resolve_tenant_context(...)` FastAPI dependency enforcing Bearer tokens in `VECTRA_AUTH_MODE=strict`
  while allowing query-param fallback in `VECTRA_AUTH_MODE=dev` (default).
- `coerce_tenant_context(...)` helper so direct in-process Python calls (e.g. `verify_vectra_stack.py`)
  continue to work seamlessly outside FastAPI dependency injection.
- `get_allowed_cors_origins()` reading `VECTRA_ALLOWED_ORIGINS`.
- `POST /api/auth/token` endpoint for minting signed tenant tokens.
"""
from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import time
from typing import Any, Dict, List

from fastapi import APIRouter, Header, HTTPException, Query
from pydantic import BaseModel, Field
from vectra_db import TenantContext

DEFAULT_ALLOWED_ORIGINS = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]
_DEFAULT_DEV_SECRET = "vectra-enterprise-kms-master-kek-2026-erik-advisory-os"

router = APIRouter()


class TenantAuthError(ValueError):
    """Raised when a signed VECTRA tenant token is missing, malformed, expired, or tampered."""


class TokenIssueRequest(BaseModel):
    user_id: str = Field(default="erik", min_length=1, max_length=128)
    org_id: str = Field(default="vectra-advisory", min_length=1, max_length=128)
    ttl_seconds: int = Field(default=86400, ge=60, le=604800)
    auth_secret: str | None = None


def _auth_secret() -> bytes:
    """Resolve HMAC signing secret from `VECTRA_AUTH_SECRET`, falling back to `VECTRA_KMS_MASTER_KEY`."""
    secret = (
        os.getenv("VECTRA_AUTH_SECRET")
        or os.getenv("VECTRA_KMS_MASTER_KEY")
        or _DEFAULT_DEV_SECRET
    )
    return secret.encode("utf-8")


def get_auth_mode() -> str:
    """Return active auth mode (`'strict'` or `'dev'`, defaulting to `'dev'`)."""
    mode = os.getenv("VECTRA_AUTH_MODE", "dev").strip().lower()
    return "strict" if mode == "strict" else "dev"


def get_allowed_cors_origins() -> List[str]:
    """Parse `VECTRA_ALLOWED_ORIGINS` CSV env var, defaulting to local Next.js origins."""
    raw = os.getenv("VECTRA_ALLOWED_ORIGINS", "").strip()
    if not raw:
        return list(DEFAULT_ALLOWED_ORIGINS)
    origins = [item.strip() for item in raw.split(",") if item.strip()]
    return origins or list(DEFAULT_ALLOWED_ORIGINS)


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(encoded: str) -> bytes:
    padding = "=" * (-len(encoded) % 4)
    return base64.urlsafe_b64decode(encoded + padding)


def create_tenant_token(
    user_id: str,
    org_id: str,
    *,
    ttl_seconds: int = 86400,
) -> str:
    """Mint an HMAC-SHA256 signed tenant token encoding `(user_id, org_id, iat, exp)`."""
    if not user_id or not org_id:
        raise TenantAuthError("Both user_id and org_id are required to mint a tenant token.")
    now = int(time.time())
    payload = {
        "sub": user_id,
        "org": org_id,
        "iat": now,
        "exp": now + int(ttl_seconds),
        "v": 1,
    }
    payload_b64 = _b64url_encode(json.dumps(payload, separators=(",", ":"), sort_keys=True).encode("utf-8"))
    sig = hmac.new(_auth_secret(), payload_b64.encode("ascii"), hashlib.sha256).digest()
    return f"{payload_b64}.{_b64url_encode(sig)}"


def verify_tenant_token(token: str) -> TenantContext:
    """Verify HMAC-SHA256 signature and expiration of a tenant token, returning `TenantContext`."""
    if not token or "." not in token:
        raise TenantAuthError("Malformed tenant bearer token.")
    parts = token.strip().split(".")
    if len(parts) != 2:
        raise TenantAuthError("Invalid tenant token structure.")
    payload_b64, sig_b64 = parts
    expected_sig = hmac.new(_auth_secret(), payload_b64.encode("ascii"), hashlib.sha256).digest()
    try:
        provided_sig = _b64url_decode(sig_b64)
    except Exception as exc:
        raise TenantAuthError("Invalid tenant token signature encoding.") from exc
    if not hmac.compare_digest(provided_sig, expected_sig):
        raise TenantAuthError("Invalid tenant token HMAC signature.")

    try:
        payload = json.loads(_b64url_decode(payload_b64).decode("utf-8"))
    except Exception as exc:
        raise TenantAuthError("Corrupted tenant token payload.") from exc

    user_id = str(payload.get("sub") or "").strip()
    org_id = str(payload.get("org") or "").strip()
    exp = int(payload.get("exp") or 0)
    if not user_id or not org_id:
        raise TenantAuthError("Tenant token missing required subject or organization claims.")
    if int(time.time()) > exp:
        raise TenantAuthError("Tenant token has expired.")
    return TenantContext(user_id=user_id, org_id=org_id)


def resolve_tenant_context(
    authorization: str | None = Header(default=None),
    tenant_user_id: str = Query(default="erik"),
    tenant_org_id: str = Query(default="vectra-advisory"),
) -> TenantContext:
    """FastAPI dependency resolving `TenantContext` from Bearer token or dev-mode query params.

    - If `Authorization: Bearer <token>` is supplied, it is always cryptographically verified.
    - If absent and `VECTRA_AUTH_MODE=strict`, raises HTTP 401.
    - If absent and `VECTRA_AUTH_MODE=dev` (default), falls back to `tenant_user_id` / `tenant_org_id`.
    """
    if authorization and authorization.strip():
        scheme, _, raw_token = authorization.strip().partition(" ")
        if scheme.lower() != "bearer" or not raw_token.strip():
            raise HTTPException(
                status_code=401,
                detail="Authorization header must use 'Bearer <token>' format.",
                headers={"WWW-Authenticate": "Bearer"},
            )
        try:
            return verify_tenant_token(raw_token.strip())
        except TenantAuthError as exc:
            raise HTTPException(
                status_code=401,
                detail=str(exc),
                headers={"WWW-Authenticate": "Bearer"},
            ) from exc

    if get_auth_mode() == "strict":
        raise HTTPException(
            status_code=401,
            detail="Signed Bearer token is required when VECTRA_AUTH_MODE=strict.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return TenantContext(user_id=tenant_user_id, org_id=tenant_org_id)


def coerce_tenant_context(
    tenant: Any,
    tenant_user_id: str = "erik",
    tenant_org_id: str = "vectra-advisory",
) -> TenantContext:
    """Return `tenant` when injected by FastAPI DI, else build from direct Python kwargs."""
    if isinstance(tenant, TenantContext):
        return tenant
    return TenantContext(user_id=tenant_user_id, org_id=tenant_org_id)


@router.post("/api/auth/token")
async def issue_tenant_token_endpoint(
    req: TokenIssueRequest,
    x_vectra_auth_secret: str | None = Header(default=None),
) -> Dict[str, Any]:
    """Mint a signed HMAC-SHA256 tenant Bearer token (dev-mode open, strict-mode secret-verified)."""
    mode = get_auth_mode()
    if mode == "strict":
        provided = (req.auth_secret or x_vectra_auth_secret or "").encode("utf-8")
        if not provided or not hmac.compare_digest(provided, _auth_secret()):
            raise HTTPException(
                status_code=403,
                detail="Valid VECTRA_AUTH_SECRET is required to mint tokens in strict mode.",
            )
    token = create_tenant_token(req.user_id, req.org_id, ttl_seconds=req.ttl_seconds)
    return {
        "access_token": token,
        "token_type": "bearer",
        "user_id": req.user_id,
        "org_id": req.org_id,
        "expires_in": req.ttl_seconds,
        "auth_mode": mode,
    }


__all__ = [
    "DEFAULT_ALLOWED_ORIGINS",
    "TenantAuthError",
    "TokenIssueRequest",
    "coerce_tenant_context",
    "create_tenant_token",
    "get_allowed_cors_origins",
    "get_auth_mode",
    "issue_tenant_token_endpoint",
    "resolve_tenant_context",
    "router",
    "verify_tenant_token",
]
