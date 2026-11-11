"""Leadership dashboard: the "Frito-Lay view" — rolled-up numbers by geography, issue and club."""

from collections import Counter, defaultdict
from datetime import UTC, date, datetime, timedelta

from fastapi import APIRouter, HTTPException, Request
from sqlalchemy import and_, func, select
from sqlalchemy.orm import selectinload

from app.deps import DB, CurrentUser, audit, has_role
from app.enums import ISSUE_TAGS, PostType, Role
from app.models import Alert, ClubHealthReport, Community, County, Membership, Post, State, User
from app.schemas import AlertOut, CountyStat, Kpi, TrendPoint

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


async def _county_ids(db: DB, state: str | None, county: str | None) -> list[int] | None:
    if county:
        cid = await db.scalar(select(County.id).where(County.fips == county))
        if cid is None:
            raise HTTPException(404, "Unknown county")
        return [cid]
    if state:
        ids = (await db.scalars(select(County.id).join(State).where(State.code == state.upper()))).all()
        return list(ids)
    return None  # national


def _scoped(stmt, county_ids):
    stmt = stmt.where(Post.is_deleted.is_(False))
    return stmt.where(Post.county_id.in_(county_ids)) if county_ids is not None else stmt


@router.get("/kpis", response_model=list[Kpi])
