"""Fixed-window rate limiting in Redis. Fails open if Redis is unreachable so an outage of the cache
never takes the API down with it."""

import logging
import time

import redis.asyncio as redis
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse

from app.config import settings

log = logging.getLogger(__name__)
_redis: redis.Redis | None = None


def get_redis() -> redis.Redis:
    global _redis
    if _redis is None:
        _redis = redis.from_url(settings.redis_url, socket_timeout=0.5, socket_connect_timeout=0.5)
    return _redis


def _bucket(request: Request) -> tuple[str, int]:
    path = request.url.path
    if path.startswith("/auth/login") or path.startswith("/auth/register"):
        return "auth", settings.rate_limit_auth_per_minute
    if request.method in ("POST", "PUT", "PATCH", "DELETE"):
        return "write", settings.rate_limit_write_per_minute
    return "read", settings.rate_limit_per_minute


class RateLimitMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        if not settings.rate_limit_enabled or not settings.redis_url or request.url.path in ("/health", "/docs", "/openapi.json"):
            return await call_next(request)
        ip = request.headers.get("x-forwarded-for", "").split(",")[0].strip() or (
            request.client.host if request.client else "unknown"
        )
        bucket, limit = _bucket(request)
        window = int(time.time() // 60)
        key = f"rl:{bucket}:{ip}:{window}"
        try:
            r = get_redis()
            count = await r.incr(key)
            if count == 1:
                await r.expire(key, 65)
        except Exception as exc:  # noqa: BLE001
            log.debug("rate limiter unavailable: %s", exc)
            return await call_next(request)
        if count > limit:
            return JSONResponse(
                {"detail": "Too many requests — slow down a moment."},
                status_code=429,
                headers={"Retry-After": str(60 - int(time.time()) % 60)},
            )
        return await call_next(request)
