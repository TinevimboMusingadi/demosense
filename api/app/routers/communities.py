from fastapi import APIRouter, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import selectinload

from app.deps import DB, CurrentUser, OptionalUser, can_manage_community
from app.models import Community, Membership, Post
from app.schemas import CommunityDetail, CommunityOut
from app.serializers import community_out

router = APIRouter(prefix="/communities", tags=["communities"])

LOAD = (selectinload(Community.parent), selectinload(Community.county))


@router.get("", response_model=list[CommunityOut])
async def list_communities(db: DB, kind: str | None = None, parent: str | None = None, q: str | None = None,
                           limit: int = 200):
    stmt = select(Community).options(*LOAD).order_by(Community.kind, Community.name).limit(min(limit, 500))
    if kind:
        stmt = stmt.where(Community.kind == kind.upper())
    if parent:
        parent_id = await db.scalar(select(Community.id).where(Community.slug == parent))
        stmt = stmt.where(Community.parent_id == parent_id)
    if q:
        stmt = stmt.where(Community.name.ilike(f"%{q}%"))
    rows = (await db.scalars(stmt)).all()
    return [community_out(c) for c in rows]


@router.get("/mine", response_model=list[CommunityOut])
async def my_communities(user: CurrentUser, db: DB):
    rows = (
        await db.scalars(
            select(Community)
            .join(Membership, Membership.community_id == Community.id)
            .where(Membership.user_id == user.id)
            .options(*LOAD)
            .order_by(Community.name)
        )
    ).all()
    return [community_out(c) for c in rows]


@router.get("/{slug}", response_model=CommunityDetail)
