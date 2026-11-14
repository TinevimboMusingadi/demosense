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

