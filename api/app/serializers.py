from collections.abc import Sequence

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.enums import PostType
from app.models import Comment, Community, Post, Survey, User, Vote
from app.schemas import CommentOut, CommunityOut, CountyOut, PostOut, UserBrief, UserOut

POST_LOAD = (
    selectinload(Post.author),
    selectinload(Post.community).selectinload(Community.parent),
    selectinload(Post.community).selectinload(Community.county),
    selectinload(Post.county),
)


def community_out(c: Community) -> CommunityOut:
    return CommunityOut(
        id=c.id,
        slug=c.slug,
        name=c.name,
        kind=c.kind,
        description=c.description,
        color=c.color,
        member_count=c.member_count,
        parent_slug=c.parent.slug if c.parent else None,
        county=CountyOut.model_validate(c.county) if c.county else None,
    )


def user_out(u: User, include_email: bool = False) -> UserOut:
    return UserOut(
        id=u.id,
        name=u.name,
        role=u.role,
        title=u.title,
        avatar_color=u.avatar_color,
        karma=u.karma,
        email=u.email if include_email else None,
        bio=u.bio,
        expertise=u.expertise or [],
        availability=u.availability,
        county=CountyOut.model_validate(u.county) if u.county else None,
        home_community_slug=u.home_community.slug if u.home_community else None,
        created_at=u.created_at,
    )


async def posts_out(db: AsyncSession, posts: Sequence[Post], viewer: User | None) -> list[PostOut]:
    ids = [p.id for p in posts]
    votes: dict[int, int] = {}
    if viewer and ids:
        rows = await db.execute(
            select(Vote.post_id, Vote.value).where(Vote.user_id == viewer.id, Vote.post_id.in_(ids))
        )
        votes = {pid: v for pid, v in rows.all()}
    survey_ids: dict[int, int] = {}
    survey_post_ids = [p.id for p in posts if p.type == PostType.SURVEY]
    if survey_post_ids:
        rows = await db.execute(select(Survey.post_id, Survey.id).where(Survey.post_id.in_(survey_post_ids)))
        survey_ids = {pid: sid for pid, sid in rows.all()}

    out = []
    for p in posts:
        show_author = not p.anonymous or (viewer is not None and viewer.id == p.author_id)
        out.append(
            PostOut(
                id=p.id,
                type=p.type,
                title=p.title,
                body=p.body,
                issue_tags=p.issue_tags or [],
                structured=p.structured or {},
                status=p.status,
                score=p.score,
                upvotes=p.upvotes,
                downvotes=p.downvotes,
                comment_count=p.comment_count,
                created_at=p.created_at,
                anonymous=p.anonymous,
                author=UserBrief.model_validate(p.author) if show_author else None,
                community=community_out(p.community),
                county=CountyOut.model_validate(p.county) if p.county else None,
                my_vote=votes.get(p.id, 0),
                survey_id=survey_ids.get(p.id),
            )
        )
    return out


async def comments_out(db: AsyncSession, comments: Sequence[Comment], viewer: User | None) -> list[CommentOut]:
    ids = [c.id for c in comments]
    votes: dict[int, int] = {}
    if viewer and ids:
        rows = await db.execute(
            select(Vote.comment_id, Vote.value).where(Vote.user_id == viewer.id, Vote.comment_id.in_(ids))
        )
        votes = {cid: v for cid, v in rows.all()}
    return [
        CommentOut(
            id=c.id,
            post_id=c.post_id,
            parent_id=c.parent_id,
            depth=c.depth,
            body="[deleted]" if c.is_deleted else c.body,
            score=c.score,
            created_at=c.created_at,
            is_deleted=c.is_deleted,
            author=None if c.is_deleted else UserBrief.model_validate(c.author),
            my_vote=votes.get(c.id, 0),
        )
        for c in comments
    ]
