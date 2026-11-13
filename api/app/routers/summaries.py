import logging

from arq import create_pool
from arq.connections import RedisSettings
from fastapi import APIRouter, BackgroundTasks, HTTPException, Request
from sqlalchemy import select

from app.config import settings
from app.db import SessionLocal
from app.deps import DB, CurrentUser, audit
from app.models import AiSummary
from app.schemas import SummaryOut, SummaryRequest
from app.services import ai

router = APIRouter(prefix="/summaries", tags=["AI summaries"])
log = logging.getLogger(__name__)


