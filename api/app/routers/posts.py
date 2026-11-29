from datetime import UTC, datetime, timedelta
from typing import Literal

from fastapi import APIRouter, HTTPException, Query, Request
from pydantic import ValidationError
from sqlalchemy import Select, any_, func, literal, select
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
        stmt = stmt.where(literal(tag) == any_(Post.issue_tags))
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
async def create_post(data: PostCreate, request: Request, db: DB, user: CurrentUser):
    community = await db.scalar(select(Community).where(Community.slug == data.community_slug))
    if not community:
        raise HTTPException(404, "Community not found")

    min_role = POST_TYPE_MIN_ROLE.get(data.type)
    if min_role and not has_role(user, min_role):
        is_officer_here = await can_manage_community(db, user, community)
        # Club officers may file club-level types in their own club even if their global role is MEMBER.
        if not (is_officer_here and min_role == Role.CLUB_OFFICER):
            raise HTTPException(403, f"{data.type.value.replace('_', ' ').title()} posts need {min_role.value} role")

    schema = STRUCTURED_SCHEMAS[data.type]
    structured: dict = {}
    if schema is not None:
        try:
            structured = schema.model_validate(data.structured).model_dump(mode="json")
        except ValidationError as e:
            raise HTTPException(422, e.errors(include_url=False, include_context=False)) from e

    county_id = community.county_id
    if data.county_fips:
        county_id = await db.scalar(select(County.id).where(County.fips == data.county_fips))
        if county_id is None:
            raise HTTPException(400, "Unknown county")
    elif county_id is None:
        county_id = user.county_id

    if data.type == PostType.CLUB_HEALTH:
        if community.kind != "CLUB":
            raise HTTPException(400, "Club health reports are filed in a club community")
        if not await can_manage_community(db, user, community):
            raise HTTPException(403, "Only officers of this club (or county/state leaders) can file its health report")

    survey_def = structured.pop("questions", None) if data.type == PostType.SURVEY else None
    now = datetime.now(UTC)
    post = Post(
        community_id=community.id,
        author_id=user.id,
        type=data.type.value,
        title=data.title.strip(),
        body=data.body,
        issue_tags=data.issue_tags,
        county_id=county_id,
        structured=structured,
        anonymous=data.anonymous and data.type == PostType.IMPACT_STORY,
        status=PostStatus.OPEN.value if data.type == PostType.RFI else None,
        upvotes=1,
        score=1,
        hot_rank=hot(1, now),
        created_at=now,
    )
    db.add(post)
    await db.flush()
    db.add(Vote(user_id=user.id, post_id=post.id, value=1))

    if survey_def is not None:
        closes = structured.get("closes_at")
        survey = Survey(post_id=post.id, closes_at=datetime.fromisoformat(closes) if closes else None)
        db.add(survey)
        await db.flush()
        for i, q in enumerate(survey_def):
            db.add(SurveyQuestion(survey_id=survey.id, position=i, kind=q["kind"], prompt=q["prompt"],
                                  options=q.get("options", [])))

    if data.type == PostType.CLUB_HEALTH:
        month = datetime.fromisoformat(structured["month"]).date().replace(day=1)
        existing = await db.scalar(
            select(ClubHealthReport).where(ClubHealthReport.community_id == community.id,
                                           ClubHealthReport.month == month)
        )
        fields = {k: structured[k] for k in structured if k != "month"}
        if existing:
            for k, v in fields.items():
                setattr(existing, k, v)
            existing.notes = data.body
        else:
            db.add(ClubHealthReport(community_id=community.id, month=month, notes=data.body,
                                    submitted_by=user.id, **fields))

    if data.type == PostType.CONDITION_REPORT and structured.get("severity") == "critical":
        db.add(Alert(
            kind="severity", severity="CRITICAL", title=f"Critical report: {post.title[:200]}",
            detail=f"Filed in d/{community.slug}", dedupe_key=f"severity:post:{post.id}",
            county_id=county_id, community_id=community.id, post_id=post.id,
            issue_tag=data.issue_tags[0] if data.issue_tags else None,
        ))

    await audit(db, request, user, "post.create", f"post:{post.id}", type=data.type.value)
    await db.commit()
    return await get_post(post.id, db, user)


@router.patch("/{post_id}", response_model=PostOut)
async def update_post(post_id: int, data: PostUpdate, request: Request, db: DB, user: CurrentUser):
    post = await db.scalar(select(Post).where(Post.id == post_id).options(*POST_LOAD))
    if not post or post.is_deleted:
        raise HTTPException(404, "Post not found")
    is_author = post.author_id == user.id
    if not (is_author or await can_manage_community(db, user, post.community)):
        raise HTTPException(403, "Not allowed")
    if data.body is not None:
        if not is_author:
            raise HTTPException(403, "Only the author can edit the text")
        post.body = data.body
    if data.status is not None:
        post.status = data.status
    await audit(db, request, user, "post.update", f"post:{post.id}", **data.model_dump(exclude_unset=True))
    await db.commit()
    return await get_post(post.id, db, user)


@router.delete("/{post_id}", status_code=204)
async def delete_post(post_id: int, request: Request, db: DB, user: CurrentUser):
    post = await db.scalar(select(Post).where(Post.id == post_id).options(*POST_LOAD))
    if not post or post.is_deleted:
        raise HTTPException(404, "Post not found")
    if post.author_id != user.id and not await can_manage_community(db, user, post.community):
        raise HTTPException(403, "Not allowed")
    post.is_deleted = True
    await audit(db, request, user, "post.delete", f"post:{post.id}")
    await db.commit()
