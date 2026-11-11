from datetime import date

from fastapi import APIRouter, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.deps import DB, OptionalUser
from app.models import ClubHealthReport, Community
from app.routers.posts import community_subtree_ids
from app.schemas import ClubHealthOut, ClubHealthRow
from app.serializers import community_out

router = APIRouter(prefix="/club-health", tags=["club health"])


def classify(latest: ClubHealthReport | None, prev: ClubHealthReport | None, today: date) -> str:
    if latest is None:
        return "no_report"
    months_old = (today.year - latest.month.year) * 12 + today.month - latest.month.month
    if months_old > 2:
        return "no_report"
    score = 0
    if latest.officers_filled < latest.officers_total - 1:
        score += 1
    if latest.membership and latest.attendance / latest.membership < 0.2:
        score += 1
    if prev and latest.membership < prev.membership * 0.9:
        score += 1
    if latest.meetings_held == 0:
        score += 1
    return "healthy" if score == 0 else "watch" if score == 1 else "at_risk"


@router.get("", response_model=list[ClubHealthRow])
