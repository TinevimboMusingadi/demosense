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


