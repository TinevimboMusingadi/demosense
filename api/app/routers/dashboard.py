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
async def kpis(db: DB, user: CurrentUser, state: str | None = "CA", county: str | None = None, days: int = 30):
    cids = await _county_ids(db, state, county)
    now = datetime.now(UTC)
    cur_start, prev_start = now - timedelta(days=days), now - timedelta(days=2 * days)

    async def count(where, start, end):
        stmt = _scoped(select(func.count()).select_from(Post), cids).where(
            Post.created_at >= start, Post.created_at < end, *where)
        return await db.scalar(stmt) or 0

    out = []
    specs = [
        ("posts", "Reports & posts", ()),
        ("conditions", "Condition reports", (Post.type == PostType.CONDITION_REPORT,)),
        ("stories", "Impact stories", (Post.type == PostType.IMPACT_STORY,)),
        ("opposition", "Opposition sightings", (Post.type == PostType.OPPOSITION,)),
    ]
    for key, label, where in specs:
        out.append(Kpi(key=key, label=label, value=await count(where, cur_start, now),
                       previous=await count(where, prev_start, cur_start)))

    open_rfis = await db.scalar(_scoped(select(func.count()).select_from(Post), cids).where(
        Post.type == PostType.RFI, Post.status == "OPEN"))
    out.append(Kpi(key="open_rfis", label="Open requests for info", value=open_rfis or 0))

    member_stmt = select(func.count()).select_from(User).where(User.is_active.is_(True))
    if cids is not None:
        member_stmt = member_stmt.where(User.county_id.in_(cids))
    out.append(Kpi(key="members", label="Members on DemoSense", value=await db.scalar(member_stmt) or 0))

    # Club health totals for the latest complete month vs the one before.
    club_stmt = select(Community.id).where(Community.kind == "CLUB")
    if cids is not None:
        club_stmt = club_stmt.where(Community.county_id.in_(cids))
    club_ids = (await db.scalars(club_stmt)).all()
    if club_ids:
        months = (await db.scalars(
            select(ClubHealthReport.month).where(ClubHealthReport.community_id.in_(club_ids))
            .distinct().order_by(ClubHealthReport.month.desc()).limit(2))).all()

        async def month_totals(m: date | None):
            if m is None:
                return None, None, None
            row = (await db.execute(
                select(func.sum(ClubHealthReport.volunteer_hours), func.sum(ClubHealthReport.funds_raised),
                       func.count()).where(ClubHealthReport.community_id.in_(club_ids),
                                           ClubHealthReport.month == m))).one()
            return row

        cur = await month_totals(months[0] if months else None)
        prev = await month_totals(months[1] if len(months) > 1 else None)
        out.append(Kpi(key="volunteer_hours", label="Volunteer hours (month)", value=cur[0] or 0,
                       previous=prev[0]))
        out.append(Kpi(key="funds", label="Club funds raised (month)", value=cur[1] or 0, previous=prev[1],
                       unit="$"))
        out.append(Kpi(key="reporting_clubs", label="Clubs reporting", value=cur[2] or 0,
                       previous=len(club_ids)))
    return out


@router.get("/counties", response_model=list[CountyStat])
async def county_stats(db: DB, user: CurrentUser, state: str = "CA", days: int = 30):
    since = datetime.now(UTC) - timedelta(days=days)
    counties = (await db.scalars(select(County).join(State).where(State.code == state.upper())
                                 .order_by(County.name))).all()
    rows = (await db.execute(
        select(Post.county_id, Post.type, Post.structured["severity"].astext, Post.issue_tags)
        .where(Post.is_deleted.is_(False), Post.created_at >= since,
               Post.county_id.in_([c.id for c in counties]))
    )).all()
    members = dict((await db.execute(
        select(User.county_id, func.count()).where(User.county_id.in_([c.id for c in counties]))
        .group_by(User.county_id))).all())
    agg: dict[int, dict] = defaultdict(lambda: {"posts": 0, "cond": 0, "high": 0, "opp": 0, "tags": Counter()})
    for county_id, ptype, severity, tags in rows:
        a = agg[county_id]
        a["posts"] += 1
        a["cond"] += ptype == PostType.CONDITION_REPORT
        a["high"] += severity in ("high", "critical")
        a["opp"] += ptype == PostType.OPPOSITION
        a["tags"].update(tags or [])
    return [
        CountyStat(
            fips=c.fips, name=c.name, posts=agg[c.id]["posts"], condition_reports=agg[c.id]["cond"],
            high_severity=agg[c.id]["high"], opposition=agg[c.id]["opp"], members=members.get(c.id, 0),
            top_tag=agg[c.id]["tags"].most_common(1)[0][0] if agg[c.id]["tags"] else None,
        )
        for c in counties
    ]


@router.get("/trends", response_model=list[TrendPoint])
async def trends(db: DB, user: CurrentUser, state: str | None = "CA", county: str | None = None,
                 weeks: int = 12):
    cids = await _county_ids(db, state, county)
    since = datetime.now(UTC) - timedelta(weeks=weeks)
    week = func.date_trunc("week", Post.created_at).label("week")
    tag = func.unnest(Post.issue_tags).label("tag")
    sub = _scoped(select(week, tag), cids).where(Post.created_at >= since).subquery()
    rows = (await db.execute(select(sub.c.week, sub.c.tag, func.count()).group_by(sub.c.week, sub.c.tag))).all()
    by_week: dict[date, dict[str, int]] = defaultdict(lambda: dict.fromkeys(ISSUE_TAGS, 0))
    for w, t, n in rows:
        by_week[w.date()][t] = n
    start = (since - timedelta(days=since.weekday())).date()
    points = []
    for i in range(weeks + 1):
        d = start + timedelta(weeks=i)
        points.append(TrendPoint(week=d, counts=by_week.get(d, dict.fromkeys(ISSUE_TAGS, 0))))
    return points


@router.get("/breakdown")
async def breakdown(db: DB, user: CurrentUser, state: str | None = "CA", county: str | None = None,
                    days: int = 30) -> dict:
    cids = await _county_ids(db, state, county)
    since = datetime.now(UTC) - timedelta(days=days)
    by_type = dict((await db.execute(
        _scoped(select(Post.type, func.count()), cids).where(Post.created_at >= since).group_by(Post.type)
    )).all())
    sev = Post.structured["severity"].astext
    by_severity = dict((await db.execute(
        _scoped(select(sev, func.count()), cids).where(
            Post.created_at >= since, Post.type == PostType.CONDITION_REPORT).group_by(sev)
    )).all())
    medium = Post.structured["medium"].astext
    by_medium = dict((await db.execute(
        _scoped(select(medium, func.count()), cids).where(
            Post.created_at >= since, Post.type == PostType.OPPOSITION).group_by(medium)
    )).all())
    return {"by_type": by_type, "by_severity": by_severity, "by_medium": by_medium}


@router.get("/alerts", response_model=list[AlertOut])
async def alerts(db: DB, user: CurrentUser, state: str | None = "CA", county: str | None = None,
                 include_acknowledged: bool = False, limit: int = 30):
    cids = await _county_ids(db, state, county)
    stmt = select(Alert).options(selectinload(Alert.county)).order_by(Alert.created_at.desc()).limit(limit)
    if cids is not None:
        stmt = stmt.where(Alert.county_id.in_(cids))
    if not include_acknowledged:
        stmt = stmt.where(Alert.acknowledged.is_(False))
    return (await db.scalars(stmt)).all()


@router.post("/alerts/{alert_id}/ack", status_code=204)
async def acknowledge(alert_id: int, request: Request, db: DB, user: CurrentUser):
    alert = await db.get(Alert, alert_id)
    if not alert:
        raise HTTPException(404, "Alert not found")
    allowed = has_role(user, Role.STATE) or (
        has_role(user, Role.COUNTY) and alert.county_id is not None and alert.county_id == user.county_id)
    if not allowed:
        raise HTTPException(403, "County or state leaders acknowledge alerts")
    alert.acknowledged = True
    alert.acknowledged_by = user.id
    await audit(db, request, user, "alert.ack", f"alert:{alert.id}")
    await db.commit()


@router.get("/leaderboard")
async def leaderboard(db: DB, user: CurrentUser, state: str | None = "CA", days: int = 30) -> list[dict]:
    """Most active clubs by posts + members this period."""
    cids = await _county_ids(db, state, None)
    since = datetime.now(UTC) - timedelta(days=days)
    stmt = (
        select(Community.slug, Community.name, Community.color, func.count(Post.id).label("posts"))
        .join(Post, and_(Post.community_id == Community.id, Post.created_at >= since, Post.is_deleted.is_(False)))
        .where(Community.kind == "CLUB")
        .group_by(Community.id).order_by(func.count(Post.id).desc()).limit(8)
    )
    if cids is not None:
        stmt = stmt.where(Community.county_id.in_(cids))
    rows = (await db.execute(stmt)).all()
    members = dict((await db.execute(select(Membership.community_id, func.count()).group_by(
        Membership.community_id))).all())
    slugs = {r.slug: r for r in rows}
    ids = dict((await db.execute(select(Community.slug, Community.id).where(Community.slug.in_(slugs)))).all())
    return [{"slug": r.slug, "name": r.name, "color": r.color, "posts": r.posts,
             "members": members.get(ids.get(r.slug), 0)} for r in rows]
