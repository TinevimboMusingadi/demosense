"""Exception detection — the Frito-Lay "flag the store that missed forecast" idea applied to counties
and clubs. Runs on a schedule in the worker; safe to run repeatedly (alerts are de-duplicated)."""

from collections import defaultdict
from datetime import UTC, date, datetime, timedelta

from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Alert, ClubHealthReport, Community, County, Post


async def _add(db: AsyncSession, **values) -> bool:
    res = await db.execute(insert(Alert).values(**values).on_conflict_do_nothing(index_elements=["dedupe_key"]))
    return bool(res.rowcount)


