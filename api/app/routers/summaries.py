import logging

from arq import create_pool
from arq.connections import RedisSettings
from fastapi import APIRouter, HTTPException, Request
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
async def request_summary(data: SummaryRequest, request: Request, db: DB,
                          user: CurrentUser):
    s = AiSummary(scope=data.scope, days=data.days, status="pending", requested_by=user.id)
    db.add(s)
    await audit(db, request, user, "summary.request", data.scope, days=data.days)
    await db.commit()
    await db.refresh(s)
    if settings.redis_url and settings.background_worker:
        try:
            pool = await create_pool(RedisSettings.from_dsn(settings.redis_url), retry=0)
            await pool.enqueue_job("generate_summary", s.id)
            await pool.aclose()
            return s
        except Exception as exc:  # noqa: BLE001 — queue down: fall through to in-process
            log.info("queue unavailable (%s); running summary inline", exc)
    # No queue (e.g. serverless): finish the brief before responding, since background work may be frozen.
    await _run_inline(s.id)
    await db.refresh(s)
    return s


@router.get("/latest", response_model=SummaryOut | None)
async def latest(scope: str, db: DB, user: CurrentUser):
    return await db.scalar(
        select(AiSummary).where(AiSummary.scope == scope, AiSummary.status == "done")
        .order_by(AiSummary.created_at.desc()).limit(1)
    )


@router.get("/{summary_id}", response_model=SummaryOut)
async def get_summary(summary_id: int, db: DB, user: CurrentUser):
    s = await db.get(AiSummary, summary_id)
    if not s:
        raise HTTPException(404, "Summary not found")
    return s
