from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from app.config import settings
from app.db import engine
from app.ratelimit import RateLimitMiddleware
from app.routers import (
    auth,
    club_health,
    comments,
    communities,
    dashboard,
    events,
    help,
    meta,
    people,
    posts,
    summaries,
    surveys,
    votes,
)

app = FastAPI(
    title="DemoSense API",
    version="0.1.0",
    description="Democratic Information System — structured reporting, surveys and roll-up dashboards.",
    docs_url=None if settings.is_production else "/docs",
)

app.add_middleware(RateLimitMiddleware)
