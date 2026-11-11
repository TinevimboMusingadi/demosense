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
async def club_health(db: DB, user: OptionalUser, community: str | None = None, history: int = 6):
    stmt = select(Community).where(Community.kind == "CLUB").options(
        selectinload(Community.parent), selectinload(Community.county))
    if community:
        root = await db.scalar(select(Community.id).where(Community.slug == community))
        if root is None:
            raise HTTPException(404, "Community not found")
        stmt = stmt.where(Community.id.in_(await community_subtree_ids(db, root)))
    clubs = (await db.scalars(stmt.order_by(Community.name))).all()
    if not clubs:
        return []
    reports = (
        await db.scalars(
            select(ClubHealthReport).where(ClubHealthReport.community_id.in_([c.id for c in clubs]))
            .order_by(ClubHealthReport.month.desc())
        )
    ).all()
    by_club: dict[int, list[ClubHealthReport]] = {}
    for r in reports:
        by_club.setdefault(r.community_id, []).append(r)
    today = date.today()
    rows = []
    for c in clubs:
        hist = by_club.get(c.id, [])
        latest = hist[0] if hist else None
        prev = hist[1] if len(hist) > 1 else None
        rows.append(
            ClubHealthRow(
                community=community_out(c),
                latest=ClubHealthOut.model_validate(latest) if latest else None,
                membership_change=(latest.membership - prev.membership) if latest and prev else None,
                status=classify(latest, prev, today),
                history=[ClubHealthOut.model_validate(h) for h in reversed(hist[:history])],
            )
        )
    order = {"at_risk": 0, "watch": 1, "no_report": 2, "healthy": 3}
    rows.sort(key=lambda r: (order[r.status], r.community.name))
    return rows
