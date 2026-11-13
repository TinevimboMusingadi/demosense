"""Background worker (arq). Run with:  uv run arq app.workers.worker.WorkerSettings"""

import logging

from arq import cron
from arq.connections import RedisSettings

from app.config import settings
from app.db import SessionLocal
from app.models import AiSummary
from app.services import ai, alerts

log = logging.getLogger(__name__)


async def generate_summary(ctx, summary_id: int) -> None:
    async with SessionLocal() as db:
        try:
            await ai.run_summary(db, summary_id)
        except Exception:
            log.exception("summary %s failed", summary_id)
            await db.rollback()
            s = await db.get(AiSummary, summary_id)
            if s:
                s.status = "error"
                await db.commit()


async def detect_alerts(ctx) -> dict:
    async with SessionLocal() as db:
        return await alerts.run_all(db)


async def morning_brief(ctx) -> None:
    """Daily state-level brief so leadership has it waiting each morning."""
    async with SessionLocal() as db:
        s = AiSummary(scope="state:CA", days=1, status="pending")
        db.add(s)
        await db.commit()
        await ai.run_summary(db, s.id)


class WorkerSettings:
    functions = [generate_summary, detect_alerts, morning_brief]
    cron_jobs = [
        cron(detect_alerts, minute={0, 30}),
        cron(morning_brief, hour={13}, minute={0}),  # 13:00 UTC ≈ 6am Pacific
    ]
    redis_settings = RedisSettings.from_dsn(settings.redis_url)
    max_jobs = 10
    job_timeout = 300
