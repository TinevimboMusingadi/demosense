"""One-time database setup for hosts without a release step (e.g. Vercel serverless).

When AUTO_MIGRATE is on, the first request in each process runs Alembic migrations and, if
SEED_DEMO_DATA is on and the database is empty, loads the demo dataset. A Postgres advisory lock
makes concurrent cold starts wait for each other instead of racing.
"""

import asyncio
import logging
from pathlib import Path

from alembic.config import Config
from sqlalchemy import func, select, text

from alembic import command
from app.config import settings
from app.db import SessionLocal, engine

log = logging.getLogger(__name__)
API_ROOT = Path(__file__).resolve().parent.parent
_LOCK_KEY = 74_210_001
_done = False
_lock = asyncio.Lock()


def _upgrade() -> None:
    cfg = Config(str(API_ROOT / "alembic.ini"))
    cfg.set_main_option("script_location", str(API_ROOT / "alembic"))
    command.upgrade(cfg, "head")


async def ensure_ready() -> None:
    global _done
    if _done or not settings.auto_migrate:
        return
    async with _lock:
        if _done:
            return
        async with engine.connect() as conn:
            await conn.execute(text("SELECT pg_advisory_lock(:k)"), {"k": _LOCK_KEY})
            try:
                # Alembic's env.py drives its own event loop, so run it in a worker thread.
                await asyncio.to_thread(_upgrade)
                if settings.seed_demo_data:
                    from app.models import State
                    from seed import seed as demo

                    async with SessionLocal() as db:
                        empty = not await db.scalar(select(func.count()).select_from(State))
                    if empty:
                        log.info("seeding demo data")
                        await demo.seed()
            finally:
                await conn.execute(text("SELECT pg_advisory_unlock(:k)"), {"k": _LOCK_KEY})
                await conn.commit()
        _done = True
