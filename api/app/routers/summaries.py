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


async def _run_inline(summary_id: int) -> None:
    async with SessionLocal() as db:
        try:
            await ai.run_summary(db, summary_id)
        except Exception:
            log.exception("inline summary failed")
            await db.rollback()
            s = await db.get(AiSummary, summary_id)
            if s:
                s.status = "error"
                await db.commit()


@router.post("", response_model=SummaryOut, status_code=202)
