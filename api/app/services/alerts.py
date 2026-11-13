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


async def detect_volume_spikes(db: AsyncSession, factor: float = 2.0, min_posts: int = 4) -> int:
    """County x issue: this week's posts vs the previous 4-week weekly average."""
    now = datetime.now(UTC)
    week_start = now - timedelta(days=7)
    base_start = now - timedelta(days=35)
    tag = func.unnest(Post.issue_tags).label("tag")
    sub = (
        select(Post.county_id, Post.created_at, tag)
        .where(Post.is_deleted.is_(False), Post.created_at >= base_start, Post.county_id.is_not(None))
        .subquery()
    )
    rows = (await db.execute(select(sub.c.county_id, sub.c.tag, sub.c.created_at))).all()
    current: dict[tuple, int] = defaultdict(int)
    base: dict[tuple, int] = defaultdict(int)
    for county_id, t, created in rows:
        (current if created >= week_start else base)[(county_id, t)] += 1
    names = dict((await db.execute(select(County.id, County.name))).all())
    iso = now.isocalendar()
    created = 0
    for (county_id, t), n in current.items():
        avg = base.get((county_id, t), 0) / 4
        if n >= min_posts and n >= factor * max(avg, 1):
            created += await _add(
                db, kind="volume_spike", severity="WARNING",
                title=f"{t} reports spiking in {names.get(county_id, 'a county')}",
                detail=f"{n} posts this week vs {avg:.1f}/week over the prior month.",
                dedupe_key=f"spike:{county_id}:{t}:{iso.year}-{iso.week}",
                county_id=county_id, issue_tag=t,
            )
    return created


async def detect_club_decline(db: AsyncSession) -> int:
    """Clubs losing >=15% of members month-over-month, or with no report for 2+ months."""
    reports = (await db.scalars(select(ClubHealthReport).order_by(ClubHealthReport.month.desc()))).all()
    by_club: dict[int, list[ClubHealthReport]] = defaultdict(list)
    for r in reports:
        by_club[r.community_id].append(r)
    clubs = {c.id: c for c in (await db.scalars(select(Community).where(Community.kind == "CLUB"))).all()}
    today = date.today()
    created = 0
    for club_id, club in clubs.items():
        hist = by_club.get(club_id, [])
        if len(hist) >= 2 and hist[1].membership and hist[0].membership < hist[1].membership * 0.85:
            drop = hist[1].membership - hist[0].membership
            created += await _add(
                db, kind="club_decline", severity="WARNING",
                title=f"{club.name} lost {drop} members",
                detail=f"Membership {hist[1].membership} → {hist[0].membership} ({hist[0].month:%b %Y}).",
                dedupe_key=f"decline:{club_id}:{hist[0].month}", county_id=club.county_id, community_id=club_id,
            )
        if hist:
            gap = (today.year - hist[0].month.year) * 12 + today.month - hist[0].month.month
            if gap >= 3:
                created += await _add(
                    db, kind="club_silent", severity="INFO",
                    title=f"{club.name} hasn't filed a health report since {hist[0].month:%b %Y}",
                    detail="Reach out to the club officers.",
                    dedupe_key=f"silent:{club_id}:{today:%Y-%m}", county_id=club.county_id, community_id=club_id,
                )
    return created


async def run_all(db: AsyncSession) -> dict:
    result = {"spikes": await detect_volume_spikes(db), "club_decline": await detect_club_decline(db)}
    await db.commit()
    return result
