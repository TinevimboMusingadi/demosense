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


