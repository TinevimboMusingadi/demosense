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


