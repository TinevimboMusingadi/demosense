from datetime import UTC, datetime, timedelta
from typing import Literal

from fastapi import APIRouter, HTTPException, Query, Request
from pydantic import ValidationError
from sqlalchemy import Select, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.deps import DB, CurrentUser, OptionalUser, audit, can_manage_community, has_role
from app.enums import POST_TYPE_MIN_ROLE, PostStatus, PostType, Role
from app.models import (
    Alert,
    ClubHealthReport,
    Community,
    County,
    Post,
    Survey,
    SurveyQuestion,
    Vote,
    district_counties,
)
from app.ranking import hot
from app.schemas import STRUCTURED_SCHEMAS, FeedOut, PostCreate, PostOut, PostUpdate
from app.serializers import POST_LOAD, posts_out

router = APIRouter(prefix="/posts", tags=["posts"])

TOP_WINDOWS = {"day": 1, "week": 7, "month": 30, "year": 365}


async def community_subtree_ids(db: AsyncSession, root_id: int) -> list[int]:
    tree = select(Community.id).where(Community.id == root_id).cte("tree", recursive=True)
    tree = tree.union_all(select(Community.id).where(Community.parent_id == tree.c.id))
    return list((await db.scalars(select(tree.c.id))).all())


async def apply_filters(
    db: AsyncSession,
    stmt: Select,
    *,
    type: str | None = None,
    tag: str | None = None,
    county: str | None = None,
    community: str | None = None,
    district: int | None = None,
    q: str | None = None,
    author: int | None = None,
    medium: str | None = None,
    audience: str | None = None,
    category: str | None = None,
    severity: str | None = None,
    since: datetime | None = None,
) -> Select:
    stmt = stmt.where(Post.is_deleted.is_(False))
    if type:
        types = [t.strip().upper() for t in type.split(",")]
        stmt = stmt.where(Post.type.in_(types))
    if tag:
        stmt = stmt.where(Post.issue_tags.any(tag))
    if county:
        stmt = stmt.join(County, County.id == Post.county_id).where(County.fips == county)
    if community:
        root = await db.scalar(select(Community.id).where(Community.slug == community))
        if root is None:
            raise HTTPException(404, "Community not found")
        stmt = stmt.where(Post.community_id.in_(await community_subtree_ids(db, root)))
    if district:
        county_ids = select(district_counties.c.county_id).where(district_counties.c.district_id == district)
        stmt = stmt.where(Post.county_id.in_(county_ids))
    if q:
        stmt = stmt.where(Post.search.op("@@")(func.websearch_to_tsquery("english", q)))
    if author:
        stmt = stmt.where(Post.author_id == author, Post.anonymous.is_(False))
    if medium:
        stmt = stmt.where(Post.structured["medium"].astext == medium)
    if audience:
        stmt = stmt.where(Post.structured["target_audience"].astext.ilike(f"%{audience}%"))
    if category:
        stmt = stmt.where(Post.structured["category"].astext == category)
    if severity:
        stmt = stmt.where(Post.structured["severity"].astext.in_(severity.split(",")))
    if since:
        stmt = stmt.where(Post.created_at >= since)
    return stmt


@router.get("", response_model=FeedOut)
async def feed(
    db: DB,
    user: OptionalUser,
    sort: Literal["hot", "new", "top"] = "hot",
    t: Literal["day", "week", "month", "year", "all"] = "week",
    type: str | None = None,
    tag: str | None = None,
    county: str | None = None,
    community: str | None = None,
    district: int | None = None,
    q: str | None = None,
    author: int | None = None,
    medium: str | None = None,
    audience: str | None = None,
    category: str | None = None,
    severity: str | None = None,
    cursor: str | None = None,
    limit: int = Query(default=25, ge=1, le=100),
):
    offset = int(cursor) if cursor and cursor.isdigit() else 0
    since = None
    if sort == "top" and t != "all":
        since = datetime.now(UTC) - timedelta(days=TOP_WINDOWS[t])
    stmt = await apply_filters(
        db, select(Post), type=type, tag=tag, county=county, community=community, district=district, q=q,
        author=author, medium=medium, audience=audience, category=category, severity=severity, since=since,
    )
    order = {
        "hot": (Post.hot_rank.desc(), Post.id.desc()),
        "new": (Post.created_at.desc(), Post.id.desc()),
        "top": (Post.score.desc(), Post.created_at.desc()),
    }[sort]
    rows = (await db.scalars(stmt.options(*POST_LOAD).order_by(*order).offset(offset).limit(limit + 1))).all()
    next_cursor = str(offset + limit) if len(rows) > limit else None
    return FeedOut(items=await posts_out(db, rows[:limit], user), next_cursor=next_cursor)


@router.get("/{post_id}", response_model=PostOut)
async def get_post(post_id: int, db: DB, user: OptionalUser):
    post = await db.scalar(select(Post).where(Post.id == post_id).options(*POST_LOAD))
    if not post or post.is_deleted:
        raise HTTPException(404, "Post not found")
    return (await posts_out(db, [post], user))[0]


@router.post("", response_model=PostOut, status_code=201)
