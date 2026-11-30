from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from app.bootstrap import ensure_ready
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
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in settings.cors_origins.split(",") if o.strip()],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.middleware("http")
async def bootstrap_database(request, call_next):
    await ensure_ready()
    return await call_next(request)


for r in (auth, communities, posts, comments, votes, surveys, club_health, dashboard, summaries, people, events,
          help, meta):
    app.include_router(r.router)


@app.get("/health", tags=["meta"])
async def health() -> dict:
    async with engine.connect() as conn:
        await conn.execute(text("select 1"))
    return {"ok": True}
