from datetime import UTC, datetime, timedelta

from fastapi import APIRouter, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.deps import DB, CurrentUser, audit, can_manage_community
from app.models import Community, Event
from app.routers.posts import community_subtree_ids
from app.schemas import EventIn, EventOut
from app.serializers import community_out

router = APIRouter(prefix="/events", tags=["calendar"])

LOAD = selectinload(Event.community).options(selectinload(Community.parent), selectinload(Community.county))


def _out(e: Event) -> EventOut:
    return EventOut(id=e.id, title=e.title, description=e.description, kind=e.kind, starts_at=e.starts_at,
                    ends_at=e.ends_at, location=e.location, is_virtual=e.is_virtual,
                    community=community_out(e.community))


@router.get("", response_model=list[EventOut])
async def list_events(db: DB, community: str | None = None, kind: str | None = None,
                      start: datetime | None = None, end: datetime | None = None, limit: int = 200):
    start = start or datetime.now(UTC) - timedelta(days=1)
    end = end or start + timedelta(days=60)
    stmt = select(Event).where(Event.starts_at >= start, Event.starts_at < end).options(LOAD)
    if community:
        root = await db.scalar(select(Community.id).where(Community.slug == community))
        if root is None:
            raise HTTPException(404, "Community not found")
        stmt = stmt.where(Event.community_id.in_(await community_subtree_ids(db, root)))
    if kind:
        stmt = stmt.where(Event.kind == kind)
    rows = (await db.scalars(stmt.order_by(Event.starts_at).limit(min(limit, 500)))).all()
    return [_out(e) for e in rows]


@router.post("", response_model=EventOut, status_code=201)
async def create_event(data: EventIn, request: Request, db: DB, user: CurrentUser):
    c = await db.scalar(select(Community).where(Community.slug == data.community_slug))
    if not c:
        raise HTTPException(404, "Community not found")
    if not await can_manage_community(db, user, c):
        raise HTTPException(403, "Only officers and leaders can add events to this calendar")
    e = Event(community_id=c.id, created_by=user.id, **data.model_dump(exclude={"community_slug"}))
    db.add(e)
    await db.flush()
    await audit(db, request, user, "event.create", f"event:{e.id}")
    await db.commit()
    e = await db.scalar(select(Event).where(Event.id == e.id).options(LOAD))
    return _out(e)
