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


