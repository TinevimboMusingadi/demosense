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
async def get_community(slug: str, db: DB, user: OptionalUser):
    c = await db.scalar(select(Community).where(Community.slug == slug).options(*LOAD))
    if not c:
        raise HTTPException(404, "Community not found")
    children = (
        await db.scalars(select(Community).where(Community.parent_id == c.id).options(*LOAD).order_by(Community.name))
    ).all()
    post_count = await db.scalar(
        select(func.count()).select_from(Post).where(Post.community_id == c.id, Post.is_deleted.is_(False))
    )
    is_member = False
    can_manage = False
    if user:
        is_member = bool(
            await db.scalar(
                select(Membership.user_id).where(Membership.user_id == user.id, Membership.community_id == c.id)
            )
        )
        can_manage = await can_manage_community(db, user, c)
    base = community_out(c).model_dump()
    return CommunityDetail(
        **base,
        post_count=post_count or 0,
        is_member=is_member,
        can_manage=can_manage,
        children=[community_out(ch) for ch in children],
    )


@router.post("/{slug}/join", status_code=204)
async def join(slug: str, user: CurrentUser, db: DB):
    c = await db.scalar(select(Community).where(Community.slug == slug))
    if not c:
        raise HTTPException(404, "Community not found")
    exists = await db.get(Membership, (user.id, c.id))
    if not exists:
        db.add(Membership(user_id=user.id, community_id=c.id))
        c.member_count += 1
        await db.commit()


@router.post("/{slug}/leave", status_code=204)
async def leave(slug: str, user: CurrentUser, db: DB):
    c = await db.scalar(select(Community).where(Community.slug == slug))
    if not c:
        raise HTTPException(404, "Community not found")
    m = await db.get(Membership, (user.id, c.id))
    if m:
        await db.delete(m)
        c.member_count = max(0, c.member_count - 1)
        await db.commit()
